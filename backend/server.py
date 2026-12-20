import asyncio
import csv
import io
import logging
from zoneinfo import ZoneInfo
import os
import re
import time
import uuid
from contextlib import suppress
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

import bcrypt
import jwt
import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Header, HTTPException, Query, Request, Response, UploadFile
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from storage import APP_NAME, get_object, put_object  # noqa: E402
import sheet_import  # noqa: E402

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    "tools": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("reference_lc", ASCENDING)], name="reference_lc"),
        IndexModel([("tag_serial", ASCENDING)], name="tag_serial"),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
    ],
    "borrowers": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("name_lc", ASCENDING)], name="name_lc"),
    ],
    "movements": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("at", DESCENDING)], name="at_desc"),
        IndexModel([("tool_id", ASCENDING)], name="tool_id"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")

PARIS = ZoneInfo("Europe/Paris")
MAX_PHOTO = 8 * 1024 * 1024
PHOTO_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------- Auth ----------
LOGIN_FAILS: dict[str, list[float]] = {}


async def require_admin(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Accès administrateur requis")
    try:
        data = jwt.decode(authorization[7:], os.environ["JWT_SECRET"], algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expirée")
    settings = await db.settings.find_one({"id": "admin"}, {"_id": 0}) or {}
    iat_min = settings.get("token_min_iat")
    if data.get("sub") != "admin" or (iat_min and data.get("iat", 0) < iat_min):
        raise HTTPException(401, "Session expirée")
    return True


async def check_password(pw: str) -> bool:
    settings = await db.settings.find_one({"id": "admin"}, {"_id": 0})
    if settings and settings.get("password_hash"):
        return bcrypt.checkpw(pw.encode(), settings["password_hash"].encode())
    env_pw = os.environ.get("ADMIN_PASSWORD")
    if not env_pw:
        raise HTTPException(503, "Mot de passe administrateur non configuré")
    return pw == env_pw


class LoginIn(BaseModel):
    password: str


class ChangePwIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)


@api.post("/auth/login")
async def login(body: LoginIn, request: Request):
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0]
    fails = [t for t in LOGIN_FAILS.get(ip, []) if time.time() - t < 300]
    if len(fails) >= 8:
        raise HTTPException(429, "Trop de tentatives, réessayez dans quelques minutes")
    if not await check_password(body.password):
        fails.append(time.time())
        LOGIN_FAILS[ip] = fails
        raise HTTPException(401, "Mot de passe incorrect")
    LOGIN_FAILS.pop(ip, None)
    token = jwt.encode({"sub": "admin", "iat": int(time.time()), "exp": datetime.now(timezone.utc) + timedelta(days=30)},
                       os.environ["JWT_SECRET"], algorithm="HS256")
    return {"token": token}


@api.get("/auth/me")
async def me(_=Depends(require_admin)):
    return {"admin": True}


@api.post("/auth/change-password")
async def change_password(body: ChangePwIn, _=Depends(require_admin)):
    if not await check_password(body.current_password):
        raise HTTPException(400, "Mot de passe actuel incorrect")
    h = bcrypt.hashpw(body.new_password.encode(), bcrypt.gensalt()).decode()
    await db.settings.update_one({"id": "admin"}, {"$set": {"id": "admin", "password_hash": h,
                                                             "token_min_iat": int(time.time())}}, upsert=True)
    token = jwt.encode({"sub": "admin", "iat": int(time.time()) + 1, "exp": datetime.now(timezone.utc) + timedelta(days=30)},
                       os.environ["JWT_SECRET"], algorithm="HS256")
    return {"token": token}


# ---------- Models ----------
class ToolIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    reference: str = Field(default="", max_length=60)
    category: str = Field(default="", max_length=60)
    location: str = Field(default="", max_length=120)
    notes: str = Field(default="", max_length=1000)
    tag_serial: Optional[str] = Field(default=None, max_length=64)


class BorrowerIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: str = Field(default="", max_length=30)


class CheckoutIn(BaseModel):
    borrower_id: Optional[str] = None
    new_name: Optional[str] = Field(default=None, max_length=80)
    new_phone: Optional[str] = Field(default=None, max_length=30)
    note: str = Field(default="", max_length=500)


class TagIn(BaseModel):
    tag_serial: Optional[str] = Field(default=None, max_length=64)


TOOL_PUBLIC = ["id", "name", "reference", "category", "location", "status", "photo_version",
               "has_photo", "borrower_name", "out_at", "loan_note"]


def public_tool(t: dict) -> dict:
    return {k: t.get(k) for k in TOOL_PUBLIC}


def admin_tool(t: dict) -> dict:
    t = {k: v for k, v in t.items() if k not in ("_id", "reference_lc", "photo_path")}
    return t


async def reference_taken(ref: str, exclude_id: Optional[str] = None) -> bool:
    if not ref:
        return False
    q = {"reference_lc": ref.lower()}
    if exclude_id:
        q["id"] = {"$ne": exclude_id}
    return await db.tools.find_one(q) is not None


# ---------- Public routes ----------
@api.get("/public/lookup")
async def lookup(code: str = Query("", max_length=200), serial: str = Query("", max_length=64)):
    code = code.strip()
    tool = None
    if code:
        tool = await db.tools.find_one({"id": code}, {"_id": 0}) or \
            await db.tools.find_one({"reference_lc": code.lower()}, {"_id": 0})
    if not tool and serial:
        tool = await db.tools.find_one({"tag_serial": serial}, {"_id": 0})
    if not tool:
        raise HTTPException(404, "Outil non enregistré")
    return public_tool(tool)


@api.get("/public/tools/{tool_id}")
async def get_public_tool(tool_id: str):
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0})
    if not tool:
        raise HTTPException(404, "Outil non enregistré")
    return public_tool(tool)


@api.get("/public/borrowers")
async def public_borrowers():
    docs = await db.borrowers.find({}, {"_id": 0, "id": 1, "name": 1}).sort("name_lc", 1).to_list(2000)
    return docs


@api.get("/tools/{tool_id}/photo")
async def tool_photo(tool_id: str):
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0, "photo_path": 1, "photo_type": 1})
    if not tool or not tool.get("photo_path"):
        raise HTTPException(404, "Pas de photo")
    try:
        data, ctype = await run_in_threadpool(get_object, tool["photo_path"])
    except requests.HTTPError:
        raise HTTPException(502, "Photo indisponible")
    return Response(content=data, media_type=tool.get("photo_type") or ctype,
                    headers={"Cache-Control": "public, max-age=86400"})


async def add_movement(kind: str, tool: dict, borrower_name: str, borrower_phone: str, note: str, at: str):
    await db.movements.insert_one({
        "id": str(uuid.uuid4()), "type": kind, "tool_id": tool["id"], "tool_name": tool["name"],
        "tool_reference": tool.get("reference", ""), "has_photo": tool.get("has_photo", False),
        "photo_version": tool.get("photo_version"), "borrower_name": borrower_name,
        "borrower_phone": borrower_phone, "note": note, "at": at,
    })


@api.post("/public/tools/{tool_id}/checkout")
async def checkout(tool_id: str, body: CheckoutIn):
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0})
    if not tool:
        raise HTTPException(404, "Outil non enregistré")
    if tool.get("status") == "out":
        raise HTTPException(409, f"Outil déjà sorti par {tool.get('borrower_name')}")
    if body.borrower_id:
        b = await db.borrowers.find_one({"id": body.borrower_id}, {"_id": 0})
        if not b:
            raise HTTPException(404, "Emprunteur introuvable")
    else:
        name = (body.new_name or "").strip()
        phone = (body.new_phone or "").strip()
        if not name or not phone:
            raise HTTPException(400, "Nom et téléphone requis")
        if not re.fullmatch(r"[0-9+ ().-]{6,30}", phone):
            raise HTTPException(400, "Numéro de téléphone invalide")
        b = await db.borrowers.find_one({"name_lc": name.lower(), "phone": phone}, {"_id": 0})
        if not b:
            b = {"id": str(uuid.uuid4()), "name": name, "name_lc": name.lower(), "phone": phone, "created_at": now_iso()}
            await db.borrowers.insert_one(b.copy())
    at = now_iso()
    note = body.note.strip()
    res = await db.tools.update_one({"id": tool_id, "status": {"$ne": "out"}}, {"$set": {
        "status": "out", "borrower_id": b["id"], "borrower_name": b["name"], "borrower_phone": b.get("phone", ""),
        "out_at": at, "loan_note": note}})
    if res.modified_count == 0:
        raise HTTPException(409, "Outil déjà sorti")
    await add_movement("out", tool, b["name"], b.get("phone", ""), note, at)
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0})
    return public_tool(tool)


@api.post("/public/tools/{tool_id}/return")
async def return_tool(tool_id: str):
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0})
    if not tool:
        raise HTTPException(404, "Outil non enregistré")
    if tool.get("status") != "out":
        raise HTTPException(409, "Cet outil est déjà disponible")
    res = await db.tools.update_one({"id": tool_id, "status": "out"}, {"$set": {
        "status": "available", "borrower_id": None, "borrower_name": None, "borrower_phone": None,
        "out_at": None, "loan_note": ""}})
    if res.modified_count == 0:
        raise HTTPException(409, "Cet outil est déjà disponible")
    await add_movement("return", tool, tool.get("borrower_name") or "", tool.get("borrower_phone") or "", "", now_iso())
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0})
    return public_tool(tool)


# ---------- Admin: tools ----------
@api.get("/tools")
async def list_tools(q: str = "", status: str = "", no_photo: bool = False, no_tag: bool = False,
                     _=Depends(require_admin)):
    query: dict = {}
    if status in ("available", "out"):
        query["status"] = status
    if no_photo:
        query["has_photo"] = {"$ne": True}
    if no_tag:
        query["tag_written_at"] = None
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"name": rx}, {"reference": rx}, {"category": rx}, {"location": rx}, {"borrower_name": rx}]
    docs = await db.tools.find(query, {"_id": 0}).sort("created_at", -1).to_list(5000)
    return [admin_tool(d) for d in docs]


@api.get("/tools/{tool_id}")
async def get_tool(tool_id: str, _=Depends(require_admin)):
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0})
    if not tool:
        raise HTTPException(404, "Outil introuvable")
    return admin_tool(tool)


@api.post("/tools")
async def create_tool(body: ToolIn, _=Depends(require_admin)):
    ref = body.reference.strip()
    if await reference_taken(ref):
        raise HTTPException(409, "Cette référence existe déjà")
    if body.tag_serial:
        await db.tools.update_many({"tag_serial": body.tag_serial}, {"$set": {"tag_serial": None}})
    doc = {"id": uuid.uuid4().hex[:12].upper(), "name": body.name.strip(), "reference": ref, "reference_lc": ref.lower(),
           "category": body.category.strip(), "location": body.location.strip(), "notes": body.notes.strip(),
           "tag_serial": body.tag_serial, "tag_written_at": None, "status": "available", "has_photo": False,
           "photo_version": None, "borrower_id": None, "borrower_name": None, "borrower_phone": None,
           "out_at": None, "loan_note": "", "created_at": now_iso()}
    await db.tools.insert_one(doc.copy())
    return admin_tool(doc)


@api.put("/tools/{tool_id}")
async def update_tool(tool_id: str, body: ToolIn, _=Depends(require_admin)):
    ref = body.reference.strip()
    if await reference_taken(ref, tool_id):
        raise HTTPException(409, "Cette référence existe déjà")
    upd = {"name": body.name.strip(), "reference": ref, "reference_lc": ref.lower(), "category": body.category.strip(),
           "location": body.location.strip(), "notes": body.notes.strip()}
    res = await db.tools.update_one({"id": tool_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(404, "Outil introuvable")
    return admin_tool(await db.tools.find_one({"id": tool_id}, {"_id": 0}))


@api.delete("/tools/{tool_id}")
async def delete_tool(tool_id: str, _=Depends(require_admin)):
    if await db.tools.find_one({"id": tool_id, "status": "out"}):
        raise HTTPException(409, "Cet outil est sorti : enregistrez son retour avant de le supprimer")
    res = await db.tools.delete_one({"id": tool_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Outil introuvable")
    return {"ok": True}


@api.post("/tools/{tool_id}/tag-written")
async def tag_written(tool_id: str, body: TagIn, _=Depends(require_admin)):
    if body.tag_serial:
        await db.tools.update_many({"tag_serial": body.tag_serial, "id": {"$ne": tool_id}}, {"$set": {"tag_serial": None}})
    upd = {"tag_written_at": now_iso()}
    if body.tag_serial:
        upd["tag_serial"] = body.tag_serial
    res = await db.tools.update_one({"id": tool_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(404, "Outil introuvable")
    return admin_tool(await db.tools.find_one({"id": tool_id}, {"_id": 0}))


@api.post("/tools/{tool_id}/photo")
async def upload_photo(tool_id: str, file: UploadFile = File(...), _=Depends(require_admin)):
    tool = await db.tools.find_one({"id": tool_id}, {"_id": 0, "id": 1})
    if not tool:
        raise HTTPException(404, "Outil introuvable")
    ctype = file.content_type or ""
    if ctype not in PHOTO_TYPES:
        raise HTTPException(400, "Format de photo non supporté (JPG, PNG, WEBP)")
    data = await file.read()
    if len(data) > MAX_PHOTO:
        raise HTTPException(413, "Photo trop lourde")
    path = f"{APP_NAME}/tools/{tool_id}/{uuid.uuid4()}.{PHOTO_TYPES[ctype]}"
    try:
        result = await run_in_threadpool(put_object, path, data, ctype)
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 0
        msg = {402: "Stockage suspendu (crédit épuisé)", 439: "Quota de stockage atteint"}.get(code, "Échec de l'envoi de la photo")
        raise HTTPException(502, msg)
    except RuntimeError:
        raise HTTPException(503, "Stockage non configuré")
    version = uuid.uuid4().hex[:8]
    await db.tools.update_one({"id": tool_id}, {"$set": {"photo_path": result["path"], "photo_type": ctype,
                                                          "has_photo": True, "photo_version": version}})
    return admin_tool(await db.tools.find_one({"id": tool_id}, {"_id": 0}))


# ---------- Admin: borrowers ----------
@api.get("/borrowers")
async def list_borrowers(_=Depends(require_admin)):
    docs = await db.borrowers.find({}, {"_id": 0, "name_lc": 0}).sort("name_lc", 1).to_list(5000)
    counts = {}
    async for t in db.tools.find({"status": "out"}, {"_id": 0, "borrower_id": 1}):
        counts[t["borrower_id"]] = counts.get(t["borrower_id"], 0) + 1
    for d in docs:
        d["tools_out"] = counts.get(d["id"], 0)
    return docs


@api.post("/borrowers")
async def create_borrower(body: BorrowerIn, _=Depends(require_admin)):
    doc = {"id": str(uuid.uuid4()), "name": body.name.strip(), "name_lc": body.name.strip().lower(),
           "phone": body.phone.strip(), "created_at": now_iso()}
    await db.borrowers.insert_one(doc.copy())
    doc.pop("name_lc")
    return doc


@api.put("/borrowers/{bid}")
async def update_borrower(bid: str, body: BorrowerIn, _=Depends(require_admin)):
    name, phone = body.name.strip(), body.phone.strip()
    res = await db.borrowers.update_one({"id": bid}, {"$set": {"name": name, "name_lc": name.lower(), "phone": phone}})
    if res.matched_count == 0:
        raise HTTPException(404, "Emprunteur introuvable")
    await db.tools.update_many({"borrower_id": bid}, {"$set": {"borrower_name": name, "borrower_phone": phone}})
    return await db.borrowers.find_one({"id": bid}, {"_id": 0, "name_lc": 0})


@api.delete("/borrowers/{bid}")
async def delete_borrower(bid: str, _=Depends(require_admin)):
    if await db.tools.find_one({"borrower_id": bid, "status": "out"}):
        raise HTTPException(409, "Cet emprunteur a encore des outils sortis")
    res = await db.borrowers.delete_one({"id": bid})
    if res.deleted_count == 0:
        raise HTTPException(404, "Emprunteur introuvable")
    return {"ok": True}


# ---------- Admin: history & stats ----------
@api.get("/movements")
async def list_movements(limit: int = Query(200, ge=1, le=1000), tool_id: str = "", _=Depends(require_admin)):
    q = {"tool_id": tool_id} if tool_id else {}
    return await db.movements.find(q, {"_id": 0}).sort("at", -1).limit(limit).to_list(limit)


@api.get("/stats")
async def stats(_=Depends(require_admin)):
    total = await db.tools.count_documents({})
    out = await db.tools.count_documents({"status": "out"})
    borrowers = await db.borrowers.count_documents({})
    with_photo = await db.tools.count_documents({"has_photo": True})
    with_tag = await db.tools.count_documents({"tag_written_at": {"$ne": None}})
    recent = await db.movements.find({}, {"_id": 0}).sort("at", -1).limit(8).to_list(8)
    out_tools = await db.tools.find({"status": "out"}, {"_id": 0}).sort("out_at", 1).limit(8).to_list(8)
    return {"total": total, "out": out, "available": total - out, "borrowers": borrowers,
            "with_photo": with_photo, "with_tag": with_tag,
            "recent": recent, "out_tools": [admin_tool(t) for t in out_tools]}


def csv_safe(v):
    if isinstance(v, str) and v and v[0] in "=+-@" and not re.fullmatch(r"[0-9+ ().-]+", v):
        return "'" + v
    return v


def to_csv(header: list[str], rows: list[list]) -> Response:
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")
    w.writerow(header)
    for r in rows:
        w.writerow([csv_safe(v) for v in r])
    return Response(content="\ufeff" + buf.getvalue(), media_type="text/csv; charset=utf-8")


def fr_dt(iso: Optional[str]) -> str:
    return datetime.fromisoformat(iso).astimezone(PARIS).strftime("%d/%m/%Y %H:%M") if iso else ""


@api.get("/export/tools.csv")
async def export_tools(_=Depends(require_admin)):
    docs = await db.tools.find({}, {"_id": 0}).sort("name", 1).to_list(10000)
    rows = [[t["id"], t["name"], t.get("reference", ""), t.get("category", ""), t.get("location", ""),
             "Sorti" if t.get("status") == "out" else "Disponible", t.get("borrower_name") or "",
             t.get("borrower_phone") or "", fr_dt(t.get("out_at")), t.get("loan_note") or "", t.get("notes", "")]
            for t in docs]
    return to_csv(["ID", "Nom", "Référence", "Catégorie", "Emplacement", "Statut", "Emprunteur",
                   "Téléphone", "Sorti le", "Note de sortie", "Notes"], rows)


@api.get("/export/movements.csv")
async def export_movements(_=Depends(require_admin)):
    docs = await db.movements.find({}, {"_id": 0}).sort("at", -1).to_list(100000)
    rows = [[fr_dt(m["at"]), "Sortie" if m["type"] == "out" else "Retour", m["tool_name"],
             m.get("tool_reference", ""), m.get("borrower_name", ""), m.get("borrower_phone", ""), m.get("note", "")]
            for m in docs]
    return to_csv(["Date", "Mouvement", "Outil", "Référence", "Emprunteur", "Téléphone", "Note"], rows)


@api.post("/admin/import-sheet")
async def start_sheet_import(_=Depends(require_admin)):
    if sheet_import.STATUS.get("state") == "running":
        raise HTTPException(409, "Import déjà en cours")
    sheet_import.STATUS.clear()
    sheet_import.STATUS.update({"state": "running", "step": "Démarrage"})
    app.state.import_task = asyncio.create_task(sheet_import.run_import(
        db, os.environ["GOOGLESHEETS_CONNECTION_ID"], os.environ["INVENTORY_SHEET_ID"]))
    return {"ok": True}


@api.get("/admin/import-sheet")
async def sheet_import_status(_=Depends(require_admin)):
    total = await db.tools.count_documents({"import_batch": sheet_import.BATCH})
    photos = await db.tools.count_documents({"import_batch": sheet_import.BATCH, "has_photo": True})
    return {**{k: v for k, v in sheet_import.STATUS.items() if k != "started_at"},
            "imported_tools": total, "imported_with_photo": photos}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()

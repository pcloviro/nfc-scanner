import asyncio
import io
import logging
import os
import re
import tempfile
import time
import unicodedata
import uuid
import zipfile
from datetime import datetime, timezone

import httpx
from PIL import Image, ImageOps

from storage import APP_NAME, put_object

logger = logging.getLogger(__name__)
CONNECTORS_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
BATCH = "sheet-1WZkzPLx-2026-12"
CONSUMABLES = re.compile(r"^(agrafes|recharge|lames? de cutter|b[aâ]ton colle|disque|fil de nylon|chatterton|for[eê]ts?|embouts?|fraise|cloches|lame plongeante)", re.I)
STATUS: dict = {"state": "idle"}


class ConnectorError(Exception):
    pass


async def provider_token(connection_id: str) -> str:
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post(CONNECTORS_BASE.rstrip("/") + "/connectors/v2/access-token",
                              headers={"Authorization": f"Bearer {os.environ['EMERGENT_LLM_KEY']}"},
                              json={"connection_id": connection_id})
    body = r.json()
    if r.status_code != 200:
        msgs = {"connection_expired": "Connexion Google Sheets expirée : reconnectez-la dans le chat",
                "connection_not_found": "Connexion Google Sheets introuvable : connectez-la dans le chat"}
        raise ConnectorError(msgs.get(body.get("code"), body.get("message", "Accès Google refusé")))
    return body["access_token"]


def clean(s):
    return re.sub(r"\s+", " ", (s or "")).strip()


def prefix(name):
    w = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().upper()
    w = re.sub(r"[^A-Z ]", "", w).split()
    return w[0][:4] if w else "OUTI"


def plan_rows(rows: list[list]) -> dict[int, list[dict]]:
    """Sheet row index (0-based, header = 0) -> tool docs to create."""
    plan, counter, now = {}, 0, datetime.now(timezone.utc).isoformat()
    for idx, r in enumerate(rows[1:], start=1):
        _, nom, qty, details, brand, constat = map(clean, (list(r) + [""] * 6)[:6])
        if not nom:
            continue
        nom = nom[0].upper() + nom[1:]
        consumable = bool(CONSUMABLES.match(nom))
        units = int(qty) if qty.isdigit() and not consumable else 1
        name = " ".join(x for x in [nom, details if len(details) <= 20 else "", brand] if x)
        notes = "\n".join(x for x in [
            f"Quantité (inventaire) : {qty}" if qty else "", f"Détails : {details}" if details else "",
            f"Marque : {brand}" if brand else "", f"Constat Strike 2026 : {constat}" if constat else ""] if x)
        docs = []
        for i in range(1, units + 1):
            counter += 1
            ref = f"{prefix(nom)}-{counter:03d}"
            docs.append({
                "id": uuid.uuid4().hex[:12].upper(), "name": f"{name} #{i}" if units > 1 else name,
                "reference": ref, "reference_lc": ref.lower(),
                "category": "Consommable" if consumable else "Outillage", "location": "", "notes": notes,
                "tag_serial": None, "tag_written_at": None, "status": "available", "has_photo": False,
                "photo_version": None, "borrower_id": None, "borrower_name": None, "borrower_phone": None,
                "out_at": None, "loan_note": "", "created_at": now, "import_batch": BATCH})
        plan[idx] = docs
    return plan


def image_anchors(zf: zipfile.ZipFile) -> dict[int, str]:
    names = set(zf.namelist())
    if "xl/drawings/drawing1.xml" not in names:
        return {}
    d = zf.read("xl/drawings/drawing1.xml").decode()
    rels = {}
    for rel in re.findall(r"<Relationship [^>]+>", zf.read("xl/drawings/_rels/drawing1.xml.rels").decode()):
        rid, tgt = re.search(r'Id="(rId\d+)"', rel), re.search(r'Target="\.\./media/([^"]+)"', rel)
        if rid and tgt:
            rels[rid.group(1)] = "xl/media/" + tgt.group(1)
    out = {}
    for a in re.findall(r"<xdr:(?:oneCellAnchor|twoCellAnchor).*?</xdr:(?:oneCellAnchor|twoCellAnchor)>", d, re.S):
        row, rid = re.search(r"<xdr:from>.*?<xdr:row>(\d+)</xdr:row>", a, re.S), re.search(r'r:embed="(rId\d+)"', a)
        if row and rid and rid.group(1) in rels:
            out.setdefault(int(row.group(1)), rels[rid.group(1)])
    return out


def compress(data: bytes) -> bytes:
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    img.thumbnail((1280, 1280))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=82)
    return buf.getvalue()


async def run_import(db, connection_id: str, spreadsheet_id: str):
    STATUS.clear()
    STATUS.update({"state": "running", "step": "Lecture du fichier", "started_at": time.time(), "tools_created": 0, "photos": 0})
    tmp = None
    try:
        token = await provider_token(connection_id)
        h = {"Authorization": f"Bearer {token}"}
        async with httpx.AsyncClient(timeout=300, follow_redirects=True) as client:
            r = await client.get(f"https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet_id}/values/A1:F2000", headers=h)
            r.raise_for_status()
            rows = r.json().get("values", [])
            plan = plan_rows(rows)
            if not await db.tools.find_one({"import_batch": BATCH}):
                docs = [d for ds in plan.values() for d in ds]
                await db.tools.insert_many([d.copy() for d in docs])
                STATUS["tools_created"] = len(docs)
            STATUS["step"] = "Téléchargement des photos"
            tmp = tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False)
            async with client.stream("GET", f"https://docs.google.com/spreadsheets/d/{spreadsheet_id}/export?format=xlsx", headers=h) as resp:
                resp.raise_for_status()
                async for chunk in resp.aiter_bytes():
                    tmp.write(chunk)
            tmp.close()
        with zipfile.ZipFile(tmp.name) as zf:
            anchors = image_anchors(zf)
            STATUS.update({"step": "Envoi des photos", "photos_total": len(anchors)})
            for row, media in sorted(anchors.items()):
                refs = [d["reference"] for d in plan.get(row, [])]
                if not refs:
                    continue
                ids = [t["id"] async for t in db.tools.find(
                    {"reference": {"$in": refs}, "import_batch": BATCH, "has_photo": {"$ne": True}}, {"_id": 0, "id": 1})]
                if not ids:
                    continue
                data = await asyncio.to_thread(compress, zf.read(media))
                res = await asyncio.to_thread(put_object, f"{APP_NAME}/tools/import/{uuid.uuid4()}.jpg", data, "image/jpeg")
                await db.tools.update_many({"id": {"$in": ids}}, {"$set": {
                    "photo_path": res["path"], "photo_type": "image/jpeg", "has_photo": True,
                    "photo_version": uuid.uuid4().hex[:8]}})
                STATUS["photos"] += len(ids)
        STATUS.update({"state": "done", "step": "Terminé"})
    except Exception as e:  # report any failure to the admin screen
        logger.exception("sheet import failed")
        STATUS.update({"state": "error", "error": str(e) if isinstance(e, ConnectorError) else f"Échec de l'import ({type(e).__name__})"})
    finally:
        if tmp:
            try:
                os.unlink(tmp.name)
            except OSError:
                pass

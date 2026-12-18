import asyncio
import io
import json
import os
import re
import sys
import uuid
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from PIL import Image, ImageOps

sys.path.insert(0, "/app/backend")
load_dotenv("/app/backend/.env")
from storage import APP_NAME, put_object  # noqa: E402
from import_sheet import BATCH, CONSUMABLES, clean, prefix  # noqa: E402

XL = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/xl_x")


def anchors():
    d = (XL / "xl/drawings/drawing1.xml").read_text()
    rels_xml = (XL / "xl/drawings/_rels/drawing1.xml.rels").read_text()
    rels = {}
    for rel in re.findall(r"<Relationship [^>]+>", rels_xml):
        rid = re.search(r'Id="(rId\d+)"', rel)
        tgt = re.search(r'Target="\.\./media/([^"]+)"', rel)
        if rid and tgt:
            rels[rid.group(1)] = tgt.group(1)
    out = {}
    for a in re.findall(r"<xdr:(?:oneCellAnchor|twoCellAnchor).*?</xdr:(?:oneCellAnchor|twoCellAnchor)>", d, re.S):
        row = re.search(r"<xdr:from>.*?<xdr:row>(\d+)</xdr:row>", a, re.S)
        rid = re.search(r'r:embed="(rId\d+)"', a)
        if row and rid and rid.group(1) in rels:
            out.setdefault(int(row.group(1)), rels[rid.group(1)])
    return out


def refs_by_row():
    rows = json.loads(Path("/app/scripts/sheet_rows.json").read_text())
    result, counter = {}, 0
    for idx, r in enumerate(rows[1:], start=1):
        r = (r + [""] * 6)[:6]
        _, nom, qty, *_ = map(clean, r)
        if not nom:
            continue
        units = int(qty) if qty.isdigit() and not CONSUMABLES.match(nom) else 1
        refs = []
        for _ in range(units):
            counter += 1
            refs.append(f"{prefix(nom)}-{counter:03d}")
        result[idx] = refs
    return result


def compress(path: Path) -> bytes:
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    img.thumbnail((1280, 1280))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=82)
    return buf.getvalue()


async def main():
    db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    imgs, refs = anchors(), refs_by_row()
    done = skipped = 0
    for row, name in sorted(imgs.items()):
        tool_refs = refs.get(row)
        if not tool_refs:
            print("no tool for sheet row", row + 1); continue
        tools = await db.tools.find({"reference": {"$in": tool_refs}, "import_batch": BATCH, "has_photo": {"$ne": True}},
                                    {"_id": 0, "id": 1}).to_list(None)
        if not tools:
            skipped += 1; continue
        data = compress(XL / "xl/media" / name)
        path = f"{APP_NAME}/tools/import/{uuid.uuid4()}.jpg"
        res = await asyncio.to_thread(put_object, path, data, "image/jpeg")
        await db.tools.update_many({"id": {"$in": [t["id"] for t in tools]}}, {"$set": {
            "photo_path": res["path"], "photo_type": "image/jpeg", "has_photo": True, "photo_version": uuid.uuid4().hex[:8]}})
        done += len(tools)
    print(f"Photos set on {done} fiches; {skipped} rows already had photos")


asyncio.run(main())

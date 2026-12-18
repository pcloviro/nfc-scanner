import asyncio
import json
import os
import re
import sys
import unicodedata
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv("/app/backend/.env")
BATCH = "sheet-1WZkzPLx-2026-12"
CONSUMABLES = re.compile(r"^(agrafes|recharge|lames? de cutter|b[aâ]ton colle|disque|fil de nylon|chatterton|for[eê]ts?|embouts?|fraise|cloches|lame plongeante)", re.I)


def clean(s):
    return re.sub(r"\s+", " ", (s or "")).strip()


def prefix(name):
    w = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().upper()
    w = re.sub(r"[^A-Z ]", "", w).split()
    return (w[0][:4] if w else "OUTI")


async def main():
    db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    if await db.tools.find_one({"import_batch": BATCH}) and "--force" not in sys.argv:
        print("Already imported"); return
    rows = json.loads(Path(__file__).with_name("sheet_rows.json").read_text())[1:]
    docs, counter, now = [], 0, datetime.now(timezone.utc).isoformat()
    existing = {d["reference_lc"] async for d in db.tools.find({}, {"reference_lc": 1, "_id": 0})}
    for r in rows:
        r = (r + [""] * 6)[:6]
        _, nom, qty, details, brand, constat = map(clean, r)
        if not nom:
            continue
        nom = nom[0].upper() + nom[1:]
        consumable = bool(CONSUMABLES.match(nom))
        units = int(qty) if qty.isdigit() and not consumable else 1
        name = " ".join(x for x in [nom, details if len(details) <= 20 else "", brand] if x)
        notes = "\n".join(x for x in [
            f"Quantité (inventaire) : {qty}" if qty else "",
            f"Détails : {details}" if details else "",
            f"Marque : {brand}" if brand else "",
            f"Constat Strike 2026 : {constat}" if constat else "",
        ] if x)
        for i in range(1, units + 1):
            counter += 1
            ref = f"{prefix(nom)}-{counter:03d}"
            while ref.lower() in existing:
                counter += 1
                ref = f"{prefix(nom)}-{counter:03d}"
            existing.add(ref.lower())
            docs.append({
                "id": uuid.uuid4().hex[:12].upper(),
                "name": f"{name} #{i}" if units > 1 else name,
                "reference": ref, "reference_lc": ref.lower(),
                "category": "Consommable" if consumable else "Outillage",
                "location": "", "notes": notes, "tag_serial": None, "tag_written_at": None,
                "status": "available", "has_photo": False, "photo_version": None,
                "borrower_id": None, "borrower_name": None, "borrower_phone": None,
                "out_at": None, "loan_note": "", "created_at": now, "import_batch": BATCH,
            })
    await db.tools.insert_many(docs)
    cons = sum(d["category"] == "Consommable" for d in docs)
    print(f"Imported {len(docs)} fiches ({len(docs) - cons} outils, {cons} consommables)")


if __name__ == "__main__":
    asyncio.run(main())

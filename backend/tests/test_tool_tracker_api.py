# Regression tests for NFC tool-tracker API: auth, tools CRUD, photo storage, public lookup/checkout/return, borrowers, movements, stats
import io
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN_PW = os.environ.get("ADMIN_PASSWORD")
T = 60


def _png_bytes():
    # 1x1 PNG
    import base64
    return base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==")


def _jpeg_bytes():
    try:
        from PIL import Image
        buf = io.BytesIO()
        Image.new("RGB", (16, 16), (255, 120, 0)).save(buf, "JPEG")
        return buf.getvalue()
    except Exception:
        return b"\xff\xd8\xff\xe0" + b"0" * 200 + b"\xff\xd9"


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"password": ADMIN_PW}, timeout=T)
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code}")
    return r.json()["token"]


@pytest.fixture(scope="module")
def admin(token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {token}"})
    return s


@pytest.fixture(scope="module")
def created():
    return {"tools": [], "borrowers": []}


@pytest.fixture(scope="module", autouse=True)
def cleanup(created, admin):
    yield
    for tid in created["tools"]:
        requests.post(f"{BASE_URL}/api/public/tools/{tid}/return", timeout=T)
        admin.delete(f"{BASE_URL}/api/tools/{tid}", timeout=T)
    for bid in created["borrowers"]:
        admin.delete(f"{BASE_URL}/api/borrowers/{bid}", timeout=T)


# ---- Auth ----
class TestAuth:
    def test_login_ok(self, token):
        assert isinstance(token, str) and len(token) > 20

    def test_login_wrong(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json={"password": "TEST_wrong_pw"}, timeout=T)
        assert r.status_code == 401
        assert "detail" in r.json()

    @pytest.mark.parametrize("path", ["/api/tools", "/api/borrowers", "/api/movements", "/api/stats", "/api/auth/me"])
    def test_admin_routes_need_token(self, path):
        r = requests.get(f"{BASE_URL}{path}", timeout=T)
        assert r.status_code == 401

    def test_bad_token(self):
        r = requests.get(f"{BASE_URL}/api/tools", headers={"Authorization": "Bearer abc.def.ghi"}, timeout=T)
        assert r.status_code == 401

    def test_me(self, admin):
        r = admin.get(f"{BASE_URL}/api/auth/me", timeout=T)
        assert r.status_code == 200 and r.json()["admin"] is True


# ---- Full flow ----
class TestFlow:
    ref = f"TEST-{uuid.uuid4().hex[:6].upper()}"
    state: dict = {}

    def test_01_create_tool(self, admin, created):
        r = admin.post(f"{BASE_URL}/api/tools", json={"name": "TEST_Perceuse", "reference": self.ref,
                                                       "category": "Elec", "location": "Rack A"}, timeout=T)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["name"] == "TEST_Perceuse" and d["status"] == "available" and d["has_photo"] is False
        assert "_id" not in d and "reference_lc" not in d
        created["tools"].append(d["id"])
        TestFlow.state["id"] = d["id"]
        g = admin.get(f"{BASE_URL}/api/tools/{d['id']}", timeout=T)
        assert g.status_code == 200 and g.json()["reference"] == self.ref

    def test_02_duplicate_ref(self, admin):
        r = admin.post(f"{BASE_URL}/api/tools", json={"name": "TEST_dup", "reference": self.ref.lower()}, timeout=T)
        assert r.status_code == 409

    def test_03_upload_photo_jpeg(self, admin):
        tid = TestFlow.state["id"]
        data = _jpeg_bytes()
        r = admin.post(f"{BASE_URL}/api/tools/{tid}/photo", files={"file": ("p.jpg", data, "image/jpeg")}, timeout=T)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["has_photo"] is True and d.get("photo_version")
        assert "photo_path" not in d
        assert "key" not in r.text.lower() or "EMERGENT" not in r.text
        g = requests.get(f"{BASE_URL}/api/tools/{tid}/photo", timeout=T)
        assert g.status_code == 200
        assert g.headers["content-type"].startswith("image/jpeg")
        assert g.content == data

    def test_04_upload_png_and_bad_type(self, admin):
        tid = TestFlow.state["id"]
        png = _png_bytes()
        r = admin.post(f"{BASE_URL}/api/tools/{tid}/photo", files={"file": ("p.png", png, "image/png")}, timeout=T)
        assert r.status_code == 200
        g = requests.get(f"{BASE_URL}/api/tools/{tid}/photo", timeout=T)
        assert g.headers["content-type"].startswith("image/png") and g.content == png
        bad = admin.post(f"{BASE_URL}/api/tools/{tid}/photo", files={"file": ("a.pdf", b"%PDF-1.4", "application/pdf")}, timeout=T)
        assert bad.status_code == 400

    def test_05_upload_no_auth(self):
        tid = TestFlow.state["id"]
        r = requests.post(f"{BASE_URL}/api/tools/{tid}/photo", files={"file": ("p.png", _png_bytes(), "image/png")}, timeout=T)
        assert r.status_code == 401

    def test_06_upload_too_big(self, admin):
        tid = TestFlow.state["id"]
        r = admin.post(f"{BASE_URL}/api/tools/{tid}/photo",
                       files={"file": ("big.jpg", b"\xff" * (8 * 1024 * 1024 + 10), "image/jpeg")}, timeout=120)
        assert r.status_code == 413

    def test_07_lookup(self):
        tid = TestFlow.state["id"]
        for code in (tid, self.ref, self.ref.lower()):
            r = requests.get(f"{BASE_URL}/api/public/lookup", params={"code": code}, timeout=T)
            assert r.status_code == 200 and r.json()["id"] == tid
            assert "borrower_phone" not in r.json() and "notes" not in r.json()
        r = requests.get(f"{BASE_URL}/api/public/lookup", params={"code": "TEST_NOPE_XYZ"}, timeout=T)
        assert r.status_code == 404

    def test_08_tag_written_and_serial_lookup(self, admin):
        tid = TestFlow.state["id"]
        serial = "04:TE:ST:" + uuid.uuid4().hex[:6]
        r = admin.post(f"{BASE_URL}/api/tools/{tid}/tag-written", json={"tag_serial": serial}, timeout=T)
        assert r.status_code == 200 and r.json()["tag_serial"] == serial and r.json()["tag_written_at"]
        l = requests.get(f"{BASE_URL}/api/public/lookup", params={"serial": serial}, timeout=T)
        assert l.status_code == 200 and l.json()["id"] == tid

    def test_09_checkout_new_borrower(self, admin, created):
        tid = TestFlow.state["id"]
        before = admin.get(f"{BASE_URL}/api/stats", timeout=T).json()
        TestFlow.state["stats_before"] = before
        name = f"TEST_Marc {uuid.uuid4().hex[:4]}"
        r = requests.post(f"{BASE_URL}/api/public/tools/{tid}/checkout",
                          json={"new_name": name, "new_phone": "06 00 00 00 01", "note": "TEST note"}, timeout=T)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "out" and d["borrower_name"] == name and d["loan_note"] == "TEST note"
        assert "borrower_phone" not in d
        pub = requests.get(f"{BASE_URL}/api/public/borrowers", timeout=T).json()
        mine = [b for b in pub if b["name"] == name]
        assert len(mine) == 1 and set(mine[0].keys()) == {"id", "name"}
        created["borrowers"].append(mine[0]["id"])
        TestFlow.state["bid"] = mine[0]["id"]
        after = admin.get(f"{BASE_URL}/api/stats", timeout=T).json()
        assert after["out"] == before["out"] + 1
        assert after["borrowers"] == before["borrowers"] + 1
        assert after["available"] == after["total"] - after["out"]

    def test_10_second_checkout_409(self):
        tid = TestFlow.state["id"]
        r = requests.post(f"{BASE_URL}/api/public/tools/{tid}/checkout",
                          json={"borrower_id": TestFlow.state["bid"]}, timeout=T)
        assert r.status_code == 409

    def test_11_invalid_checkout_inputs(self, admin, created):
        r = admin.post(f"{BASE_URL}/api/tools", json={"name": "TEST_Scie"}, timeout=T)
        tid2 = r.json()["id"]
        created["tools"].append(tid2)
        TestFlow.state["id2"] = tid2
        assert requests.post(f"{BASE_URL}/api/public/tools/{tid2}/checkout", json={"new_name": "TEST_x"}, timeout=T).status_code == 400
        assert requests.post(f"{BASE_URL}/api/public/tools/{tid2}/checkout", json={"new_name": "TEST_x", "new_phone": "abc"}, timeout=T).status_code == 400
        assert requests.post(f"{BASE_URL}/api/public/tools/{tid2}/checkout", json={"borrower_id": "nope"}, timeout=T).status_code == 404
        assert requests.post(f"{BASE_URL}/api/public/tools/NOPE/checkout", json={"borrower_id": "x"}, timeout=T).status_code == 404

    def test_12_borrower_update_propagates(self, admin):
        bid, tid = TestFlow.state["bid"], TestFlow.state["id"]
        r = admin.put(f"{BASE_URL}/api/borrowers/{bid}", json={"name": "TEST_Marc Renamed", "phone": "0600000002"}, timeout=T)
        assert r.status_code == 200 and r.json()["name"] == "TEST_Marc Renamed"
        t = admin.get(f"{BASE_URL}/api/tools/{tid}", timeout=T).json()
        assert t["borrower_name"] == "TEST_Marc Renamed" and t["borrower_phone"] == "0600000002"
        lst = admin.get(f"{BASE_URL}/api/borrowers", timeout=T).json()
        me = [b for b in lst if b["id"] == bid][0]
        assert me["tools_out"] == 1 and me["phone"] == "0600000002"

    def test_13_delete_borrower_with_tool_out_409(self, admin):
        r = admin.delete(f"{BASE_URL}/api/borrowers/{TestFlow.state['bid']}", timeout=T)
        assert r.status_code == 409

    def test_14_tools_filters(self, admin):
        out = admin.get(f"{BASE_URL}/api/tools", params={"status": "out", "q": self.ref}, timeout=T).json()
        assert [t["id"] for t in out] == [TestFlow.state["id"]]
        av = admin.get(f"{BASE_URL}/api/tools", params={"status": "available", "q": self.ref}, timeout=T).json()
        assert av == []
        byb = admin.get(f"{BASE_URL}/api/tools", params={"q": "TEST_Marc Renamed"}, timeout=T).json()
        assert any(t["id"] == TestFlow.state["id"] for t in byb)

    def test_15_return_and_movements(self, admin):
        tid = TestFlow.state["id"]
        r = requests.post(f"{BASE_URL}/api/public/tools/{tid}/return", timeout=T)
        assert r.status_code == 200 and r.json()["status"] == "available" and r.json()["borrower_name"] is None
        assert requests.post(f"{BASE_URL}/api/public/tools/{tid}/return", timeout=T).status_code == 409
        mv = admin.get(f"{BASE_URL}/api/movements", params={"tool_id": tid}, timeout=T).json()
        kinds = [m["type"] for m in mv]
        assert kinds[:2] == ["return", "out"]
        assert mv[0]["borrower_name"] == "TEST_Marc Renamed"
        s = admin.get(f"{BASE_URL}/api/stats", timeout=T).json()
        assert s["out"] == TestFlow.state["stats_before"]["out"]

    def test_16_checkout_existing_borrower(self):
        tid = TestFlow.state["id"]
        r = requests.post(f"{BASE_URL}/api/public/tools/{tid}/checkout", json={"borrower_id": TestFlow.state["bid"]}, timeout=T)
        assert r.status_code == 200 and r.json()["borrower_name"] == "TEST_Marc Renamed"
        assert requests.post(f"{BASE_URL}/api/public/tools/{tid}/return", timeout=T).status_code == 200

    def test_17_update_and_delete_tool(self, admin):
        tid2 = TestFlow.state["id2"]
        r = admin.put(f"{BASE_URL}/api/tools/{tid2}", json={"name": "TEST_Scie2", "reference": self.ref}, timeout=T)
        assert r.status_code == 409
        r = admin.put(f"{BASE_URL}/api/tools/{tid2}", json={"name": "TEST_Scie2", "location": "B"}, timeout=T)
        assert r.status_code == 200 and r.json()["name"] == "TEST_Scie2"
        assert admin.delete(f"{BASE_URL}/api/tools/{tid2}", timeout=T).status_code == 200
        assert admin.get(f"{BASE_URL}/api/tools/{tid2}", timeout=T).status_code == 404
        assert requests.get(f"{BASE_URL}/api/tools/{tid2}/photo", timeout=T).status_code == 404

    def test_18_delete_borrower(self, admin, created):
        bid = TestFlow.state["bid"]
        assert admin.delete(f"{BASE_URL}/api/borrowers/{bid}", timeout=T).status_code == 200
        assert admin.delete(f"{BASE_URL}/api/borrowers/{bid}", timeout=T).status_code == 404
        created["borrowers"].remove(bid)

    def test_19_admin_borrower_crud(self, admin, created):
        r = admin.post(f"{BASE_URL}/api/borrowers", json={"name": "TEST_Julie", "phone": "0611"}, timeout=T)
        assert r.status_code == 200 and r.json()["name"] == "TEST_Julie"
        bid = r.json()["id"]
        lst = admin.get(f"{BASE_URL}/api/borrowers", timeout=T).json()
        assert any(b["id"] == bid and b["tools_out"] == 0 for b in lst)
        assert admin.delete(f"{BASE_URL}/api/borrowers/{bid}", timeout=T).status_code == 200

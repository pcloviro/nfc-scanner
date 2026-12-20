# Regression tests for admin Google Sheet import: status, auth, idempotent run, 409 while running
import os
import time

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN_PW = os.environ.get("ADMIN_PASSWORD")
T = 60


@pytest.fixture(scope="module")
def admin():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"password": ADMIN_PW}, timeout=T)
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code}")
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return s


def test_status_requires_auth():
    assert requests.get(f"{BASE_URL}/api/admin/import-sheet", timeout=T).status_code == 401
    assert requests.post(f"{BASE_URL}/api/admin/import-sheet", timeout=T).status_code == 401


def test_status_counts(admin):
    r = admin.get(f"{BASE_URL}/api/admin/import-sheet", timeout=T)
    assert r.status_code == 200
    d = r.json()
    assert "started_at" not in d
    assert d["imported_tools"] == 274
    assert d["imported_with_photo"] == 272


def test_import_idempotent_and_409(admin):
    before = len(admin.get(f"{BASE_URL}/api/tools", timeout=T).json())
    r = admin.post(f"{BASE_URL}/api/admin/import-sheet", timeout=T)
    assert r.status_code == 200 and r.json() == {"ok": True}
    time.sleep(0.5)
    st = admin.get(f"{BASE_URL}/api/admin/import-sheet", timeout=T).json()
    print("status after start:", st)
    if st["state"] == "running":
        r2 = admin.post(f"{BASE_URL}/api/admin/import-sheet", timeout=T)
        assert r2.status_code == 409, r2.text
        assert "cours" in r2.json().get("detail", "")
    deadline = time.time() + 240
    while time.time() < deadline:
        st = admin.get(f"{BASE_URL}/api/admin/import-sheet", timeout=T).json()
        if st["state"] != "running":
            break
        time.sleep(5)
    print("final status:", st)
    assert st["state"] == "done", st
    assert st["tools_created"] == 0
    assert st["photos"] == 0
    assert st["imported_tools"] == 274
    assert st["imported_with_photo"] == 272
    after = len(admin.get(f"{BASE_URL}/api/tools", timeout=T).json())
    assert after == before

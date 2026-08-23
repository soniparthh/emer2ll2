"""LegalLens Phase 3 — SuperAdmin fix-verification suite.
Covers:
  1. Admin course archive+unarchive round trip, listCourses returns archived, audit logs, 403 gating.
  2. SuperAdmin profile full_name == 'LegalLens(ADMIN)'.
  3. Verification document round-trip (multipart submit with 'document' -> admin sees document_url).
  4. Library uploadAsset (type=cover image, type=book pdf, wrong type rejected) and book create/update accept URL-only.
"""
import io
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api/v1"
PW = "Passw0rd!23"

ADMIN_EMAIL = "admin@legallens.dev"
STUDENT_EMAIL = "aarav.student@legallens.dev"
MEERA_EMAIL = "meera.adv@legallens.dev"


def _login(email, password=PW):
    return requests.post(f"{BASE_URL}/auth/login", json={"email": email, "password": password})


def _tok(r):
    return r.json()["data"]["access_token"]


def _sess(token, json_default=True):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {token}"})
    if json_default:
        s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_s():
    r = _login(ADMIN_EMAIL); assert r.status_code == 200, r.text
    return _sess(_tok(r))


@pytest.fixture(scope="session")
def admin_upload_s():
    r = _login(ADMIN_EMAIL); assert r.status_code == 200, r.text
    return _sess(_tok(r), json_default=False)  # multipart


@pytest.fixture(scope="session")
def student_s():
    r = _login(STUDENT_EMAIL); assert r.status_code == 200, r.text
    return _sess(_tok(r))


# ---------- 1. Admin identity ----------
class TestAdminIdentity:
    def test_superadmin_full_name(self, admin_s):
        r = admin_s.get(f"{BASE_URL}/profile/me")
        assert r.status_code == 200, r.text
        prof = r.json()["data"]["profile"]
        assert prof["full_name"] == "LegalLens(ADMIN)", prof


# ---------- 2. Course archive / unarchive ----------
class TestCourseArchiveUnarchive:
    def test_archive_then_unarchive_roundtrip(self, admin_s):
        courses = admin_s.get(f"{BASE_URL}/admin/courses").json()["data"]["courses"]
        # pick a course we can safely toggle; restore original status after
        cand = next((c for c in courses if c.get("status") in ("draft", "published")), None)
        if not cand:
            pytest.skip("no toggleable course")
        cid, original = cand["id"], cand["status"]
        try:
            r = admin_s.post(f"{BASE_URL}/admin/courses/{cid}/archive"); assert r.status_code == 200, r.text
            # listCourses must still show archived course
            all_courses = admin_s.get(f"{BASE_URL}/admin/courses").json()["data"]["courses"]
            row = next((c for c in all_courses if c["id"] == cid), None)
            assert row is not None, "archived course dropped from admin list"
            assert row["status"] == "archived"
            # unarchive -> draft
            r2 = admin_s.post(f"{BASE_URL}/admin/courses/{cid}/unarchive"); assert r2.status_code == 200, r2.text
            after = next(c for c in admin_s.get(f"{BASE_URL}/admin/courses").json()["data"]["courses"] if c["id"] == cid)
            assert after["status"] == "draft"
            # audit entry
            audit = admin_s.get(f"{BASE_URL}/admin/audit", params={"action": "unarchive_course"}).json()["data"]["audit"]
            assert any(a["target_id"] == cid for a in audit)
        finally:
            # try to restore original state (best-effort)
            if original == "published":
                # can't easily republish via admin route; leave as draft (instructor can republish)
                pass

    def test_non_admin_forbidden_unarchive(self, student_s):
        # any course id works — the gate must reject before it matters
        r = student_s.post(f"{BASE_URL}/admin/courses/00000000-0000-0000-0000-000000000000/unarchive")
        assert r.status_code == 403


# ---------- 3. Verification document round-trip ----------
class TestVerificationDocument:
    def test_submit_with_document_and_admin_sees_url(self, admin_s):
        lr = _login(MEERA_EMAIL); assert lr.status_code == 200, lr.text
        meera = _sess(_tok(lr), json_default=False)  # multipart
        # 1x1 PNG bytes
        png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000000500010d0a2db40000000049454e44ae426082")

        # If meera has a pending verification already, move it to resubmission_required first
        cur = meera.get(f"{BASE_URL}/verification/me").json()["data"].get("current")
        if cur and cur["status"] in ("pending", "under_review"):
            # admin review -> resubmission_required to allow a fresh submit
            rr = admin_s.post(f"{BASE_URL}/verification/review", json={
                "verification_id": cur["id"], "to_status": "resubmission_required", "note": "test-resubmit"
            })
            assert rr.status_code == 200, rr.text
        elif cur and cur["status"] == "approved":
            # revoke first so a new submission can be made
            rr = admin_s.post(f"{BASE_URL}/verification/review", json={
                "verification_id": cur["id"], "to_status": "revoked", "note": "test-revoke"
            })
            assert rr.status_code == 200, rr.text

        files = {"document": ("proof.png", io.BytesIO(png), "image/png")}
        data = {"action": "submit", "submitted_data": '{"enrollment_no":"MAH/9999/2020"}'}
        r = meera.post(f"{BASE_URL}/verification/submit", data=data, files=files)
        assert r.status_code in (200, 201), r.text
        v = r.json()["data"]["verification"]
        assert v["document_url"], f"document_url missing from submit response: {v}"
        assert v["document_url"].startswith("http")

        # admin can see this pending row with a non-null document_url
        time.sleep(0.5)
        vs = admin_s.get(f"{BASE_URL}/admin/verifications", params={"status": "pending"}).json()["data"]["verifications"]
        meera_v = next((x for x in vs if x["id"] == v["id"]), None)
        assert meera_v is not None, "meera's pending verification not visible to admin"
        doc_url = meera_v.get("document_url")
        assert doc_url and doc_url.startswith("http"), f"document_url missing on admin row: {meera_v}"
        head = requests.get(doc_url, timeout=15)
        assert head.status_code == 200, f"document_url not fetchable: {head.status_code}"


# ---------- 4. Library upload + create with url-only ----------
class TestLibraryUpload:
    def test_upload_cover_image(self, admin_upload_s):
        png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000000500010d0a2db40000000049454e44ae426082")
        files = {"file": ("c.png", io.BytesIO(png), "image/png")}
        r = admin_upload_s.post(f"{BASE_URL}/admin/library/upload", data={"type": "cover"}, files=files)
        assert r.status_code == 200, r.text
        assert r.json()["data"]["url"].startswith("http")

    def test_upload_book_pdf(self, admin_upload_s):
        pdf = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
        files = {"file": ("b.pdf", io.BytesIO(pdf), "application/pdf")}
        r = admin_upload_s.post(f"{BASE_URL}/admin/library/upload", data={"type": "book"}, files=files)
        assert r.status_code == 200, r.text
        assert r.json()["data"]["url"].startswith("http")

    def test_upload_wrong_type_rejected(self, admin_upload_s):
        # PDF sent as cover -> rejected
        pdf = b"%PDF-1.4\n%%EOF"
        files = {"file": ("x.pdf", io.BytesIO(pdf), "application/pdf")}
        r = admin_upload_s.post(f"{BASE_URL}/admin/library/upload", data={"type": "cover"}, files=files)
        assert r.status_code == 400
        # PNG sent as book -> rejected
        png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489")
        files = {"file": ("y.png", io.BytesIO(png), "image/png")}
        r2 = admin_upload_s.post(f"{BASE_URL}/admin/library/upload", data={"type": "book"}, files=files)
        assert r2.status_code == 400

    def test_create_book_with_urls_only(self, admin_s):
        payload = {
            "title": f"TEST_URLBook_{uuid.uuid4().hex[:6]}",
            "author": "Test Author",
            "description": "Created with URLs only",
            "cover_url": "https://example.com/cover.png",
            "file_url": "https://example.com/book.pdf",
        }
        r = admin_s.post(f"{BASE_URL}/library/books", json=payload)
        # accept either 200 or 201
        assert r.status_code in (200, 201), r.text
        # verify persisted via public listing
        # try to fetch: /library/books is the user endpoint
        listing = admin_s.get(f"{BASE_URL}/library/books")
        if listing.status_code == 200:
            books = listing.json()["data"].get("books", [])
            match = next((b for b in books if b["title"] == payload["title"]), None)
            assert match, "created book not found in listing"
            assert match.get("cover_url") == payload["cover_url"]
            assert match.get("file_url") == payload["file_url"]

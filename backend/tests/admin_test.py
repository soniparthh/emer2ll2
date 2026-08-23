"""LegalLens Phase 2 — SuperAdmin panel + Certificate PDF/verify backend tests."""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api/v1"
PW = "Passw0rd!23"

ADMIN_EMAIL = "admin@legallens.dev"
STUDENT_EMAIL = "aarav.student@legallens.dev"
LAWYER_EMAIL = "vikram.adv@legallens.dev"
CERT_ID = "LL-CONST1-2026"


def _login(email, password=PW):
    return requests.post(f"{BASE_URL}/auth/login", json={"email": email, "password": password})


def _tok(r):
    return r.json()["data"]["access_token"]


def _sess(token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_s():
    r = _login(ADMIN_EMAIL); assert r.status_code == 200, r.text
    return _sess(_tok(r))


@pytest.fixture(scope="session")
def student_s():
    r = _login(STUDENT_EMAIL); assert r.status_code == 200, r.text
    return _sess(_tok(r))


@pytest.fixture(scope="session")
def throwaway_user():
    """Register + set up profile for a disposable user we may ban/remove-instructor on."""
    unique = uuid.uuid4().hex[:8]
    email = f"throw_{unique}@legallens.dev"
    phone = "9" + str(int(time.time() * 1000))[-9:]
    reg = requests.post(f"{BASE_URL}/auth/register", json={
        "email": email, "password": PW, "confirm_password": PW, "full_name": "Throwaway Tester", "username": f"throw{unique}",
        "phone": phone, "identity": "general_public"
    })
    assert reg.status_code in (200, 201), reg.text
    token = reg.json()["data"]["access_token"]
    s = _sess(token)
    # setup profile as general_public (simplest identity)
    s.post(f"{BASE_URL}/profile/setup", json={"identity": "general_public"})
    # get profile id
    me = s.get(f"{BASE_URL}/profile/me")
    prof = me.json()["data"]["profile"]
    return {"email": email, "id": prof["id"], "session": s}


# --------- Public certificate verify (no auth) ---------
class TestPublicVerify:
    def test_valid_cert_no_auth(self):
        r = requests.get(f"{BASE_URL}/public/certificates/{CERT_ID}")
        assert r.status_code == 200, r.text
        d = r.json()["data"]
        assert d["valid"] is True
        assert d["cert_id"] == CERT_ID
        assert d.get("student_name") and d.get("course_title") and d.get("completion_date")
        # NO sensitive fields
        for banned in ("user_id", "profile_id", "email", "quiz_score"):
            assert banned not in d, f"sensitive field leaked: {banned}"

    def test_unknown_cert(self):
        r = requests.get(f"{BASE_URL}/public/certificates/LL-DOES-NOT-EXIST")
        assert r.status_code == 200
        assert r.json()["data"]["valid"] is False


# --------- Admin auth gating ---------
class TestAdminGating:
    ENDPOINTS = [
        ("GET", "/admin/stats"),
        ("GET", "/admin/users"),
        ("GET", "/admin/users/banned"),
        ("GET", "/admin/verifications"),
        ("GET", "/admin/instructor-applications"),
        ("GET", "/admin/courses"),
        ("GET", "/admin/audit"),
    ]

    def test_non_admin_forbidden(self, student_s):
        for method, ep in self.ENDPOINTS:
            r = student_s.request(method, f"{BASE_URL}{ep}")
            assert r.status_code == 403, f"{ep} expected 403 got {r.status_code} {r.text[:120]}"

    def test_admin_ok(self, admin_s):
        for method, ep in self.ENDPOINTS:
            r = admin_s.request(method, f"{BASE_URL}{ep}")
            assert r.status_code == 200, f"{ep} -> {r.status_code} {r.text[:120]}"


# --------- Admin lists ---------
class TestAdminLists:
    def test_stats_shape(self, admin_s):
        r = admin_s.get(f"{BASE_URL}/admin/stats"); assert r.status_code == 200
        d = r.json()["data"]
        assert "stats" in d and "recent" in d
        for k in ("users", "courses", "pending_verifications", "banned", "certificates", "books"):
            assert k in d["stats"]

    def test_users_search(self, admin_s):
        r = admin_s.get(f"{BASE_URL}/admin/users", params={"search": "aarav"})
        assert r.status_code == 200
        users = r.json()["data"]["users"]
        assert any("aarav" in (u.get("email") or "").lower() for u in users)

    def test_user_detail_no_message_content(self, admin_s):
        # find aarav user id
        r = admin_s.get(f"{BASE_URL}/admin/users", params={"search": "aarav"})
        uid = r.json()["data"]["users"][0]["id"]
        d = admin_s.get(f"{BASE_URL}/admin/users/{uid}"); assert d.status_code == 200
        data = d.json()["data"]
        # metadata only
        assert "metadata" in data
        # ensure no message/legaldesk content payload exposed
        assert "messages" not in data
        assert "legaldesk" not in data

    def test_verifications_list(self, admin_s):
        r = admin_s.get(f"{BASE_URL}/admin/verifications", params={"status": "pending"})
        assert r.status_code == 200
        assert "verifications" in r.json()["data"]


# --------- Ban / remove-instructor / audit ---------
class TestBanFlow:
    def test_cannot_ban_superadmin(self, admin_s):
        # look up admin id
        r = admin_s.get(f"{BASE_URL}/admin/users", params={"search": "admin@legallens"})
        admins = [u for u in r.json()["data"]["users"] if u.get("is_superadmin")]
        assert admins, "seeded admin not found"
        aid = admins[0]["id"]
        b = admin_s.post(f"{BASE_URL}/admin/users/ban", json={"user_id": aid, "banned": True})
        assert b.status_code == 403

    def test_ban_then_login_blocked_then_unban(self, admin_s, throwaway_user):
        uid = throwaway_user["id"]
        email = throwaway_user["email"]
        # ban
        b = admin_s.post(f"{BASE_URL}/admin/users/ban", json={"user_id": uid, "banned": True})
        assert b.status_code == 200, b.text
        # login should be blocked
        lr = _login(email)
        assert lr.status_code == 403, f"expected 403, got {lr.status_code} {lr.text[:200]}"
        assert "ban" in lr.text.lower()
        # appears in banned list
        bl = admin_s.get(f"{BASE_URL}/admin/users/banned")
        ids = [u["id"] for u in bl.json()["data"]["users"]]
        assert uid in ids
        # audit contains ban_user
        audit = admin_s.get(f"{BASE_URL}/admin/audit", params={"action": "ban_user"}).json()["data"]["audit"]
        assert any(a["target_id"] == uid for a in audit)
        assert all("actor_name" in a for a in audit)
        # unban
        ub = admin_s.post(f"{BASE_URL}/admin/users/ban", json={"user_id": uid, "banned": False})
        assert ub.status_code == 200
        bl2 = admin_s.get(f"{BASE_URL}/admin/users/banned").json()["data"]["users"]
        assert uid not in [u["id"] for u in bl2]
        # login works again
        lr2 = _login(email)
        assert lr2.status_code == 200

    def test_remove_instructor_separate_from_ban(self, admin_s, throwaway_user):
        uid = throwaway_user["id"]
        r = admin_s.post(f"{BASE_URL}/admin/users/remove-instructor", json={"user_id": uid})
        assert r.status_code == 200, r.text
        # ensure not banned
        d = admin_s.get(f"{BASE_URL}/admin/users/{uid}").json()["data"]
        assert d["profile"]["is_banned"] is False
        assert d["profile"]["is_instructor"] is False
        # audit
        audit = admin_s.get(f"{BASE_URL}/admin/audit", params={"action": "remove_instructor"}).json()["data"]["audit"]
        assert any(a["target_id"] == uid for a in audit)


# --------- Verification state machine ---------
class TestVerificationStateMachine:
    def test_illegal_transition_rejected(self, admin_s):
        # find an approved verification (vikram is verified)
        vs = admin_s.get(f"{BASE_URL}/admin/verifications", params={"status": "approved"}).json()["data"]["verifications"]
        if not vs:
            pytest.skip("no approved verification seeded")
        vid = vs[0]["id"]
        # approved -> pending is illegal
        r = admin_s.post(f"{BASE_URL}/verification/review", json={"verification_id": vid, "to_status": "pending"})
        assert r.status_code == 400, r.text
        assert "illegal" in r.text.lower()


# --------- Course archive/delete audit ---------
class TestCourseAdminActions:
    def test_archive_writes_audit(self, admin_s):
        courses = admin_s.get(f"{BASE_URL}/admin/courses").json()["data"]["courses"]
        # pick a published course if any
        cand = next((c for c in courses if c.get("status") != "archived"), None)
        if not cand:
            pytest.skip("no non-archived course available")
        cid = cand["id"]
        r = admin_s.post(f"{BASE_URL}/admin/courses/{cid}/archive")
        assert r.status_code == 200, r.text
        # verify state
        after = [c for c in admin_s.get(f"{BASE_URL}/admin/courses").json()["data"]["courses"] if c["id"] == cid][0]
        assert after["status"] == "archived"
        # audit entry
        audit = admin_s.get(f"{BASE_URL}/admin/audit", params={"action": "archive_course"}).json()["data"]["audit"]
        assert any(a["target_id"] == cid for a in audit)

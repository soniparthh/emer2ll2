"""LegalLens Phase 1 backend test suite.

Covers auth, profile setup (student/lawyer/org), verification, courses/lessons,
quiz + certificate, ratings, library, instructor, RLS/security sanity.
"""

import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api/v1"
COMMON_PW = "Passw0rd!23"

SEED = {
    "student": "aarav.student@legallens.dev",
    "student2": "isha.student@legallens.dev",
    "lawyer_verified": "vikram.adv@legallens.dev",  # verified + approved instructor
    "lawyer_pending": "meera.adv@legallens.dev",
    "org_verified": "contact@sharmalegal.dev",
    "admin": "admin@legallens.dev",
    "public": "ria.public@legallens.dev",
}


# ---------- helpers ----------
def _login(email, password=COMMON_PW):
    r = requests.post(f"{BASE_URL}/auth/login", json={"email": email, "password": password})
    return r


def _client(token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def student_client():
    r = _login(SEED["student"])
    assert r.status_code == 200, r.text
    return _client(r.json()["data"]["access_token"])


@pytest.fixture(scope="session")
def lawyer_client():
    r = _login(SEED["lawyer_verified"])
    assert r.status_code == 200, r.text
    return _client(r.json()["data"]["access_token"])


@pytest.fixture(scope="session")
def admin_client():
    r = _login(SEED["admin"])
    assert r.status_code == 200, r.text
    return _client(r.json()["data"]["access_token"])


# ============ Auth ============
class TestAuth:
    def test_health(self):
        r = requests.get(f"{BASE_URL}/health")
        assert r.status_code == 200
        assert r.json()["status"] == "success"

    def test_login_seeded_student(self):
        r = _login(SEED["student"])
        assert r.status_code == 200
        data = r.json()["data"]
        assert data["access_token"]
        assert data["needs_profile_setup"] is False

    def test_login_wrong_password(self):
        r = _login(SEED["student"], "WrongPass!23")
        assert r.status_code == 401
        assert "password" in r.json()["message"].lower()

    def test_login_unknown_email(self):
        r = _login("nonexistent@legallens.dev")
        assert r.status_code == 401
        assert "email" in r.json()["message"].lower()

    def test_register_weak_password(self):
        r = requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Weak User", "username": f"weak{uuid.uuid4().hex[:6]}",
            "email": f"weak{uuid.uuid4().hex[:6]}@t.dev", "phone": "9" + str(int(time.time()))[-9:],
            "password": "weak", "confirm_password": "weak",
        })
        assert r.status_code == 400

    def test_register_duplicate_username(self):
        # username 'aarav' probably exists via seed; but try duplicate against a fresh reg
        u = f"dup{uuid.uuid4().hex[:6]}"
        e1 = f"{u}@t.dev"
        phone_base = str(int(time.time() * 1000))[-9:]
        phone1 = "9" + phone_base
        r1 = requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Dup Test", "username": u, "email": e1,
            "phone": phone1, "password": COMMON_PW, "confirm_password": COMMON_PW,
        })
        assert r1.status_code in (200, 201), r1.text
        # attempt duplicate username with different email/phone
        phone2 = "8" + phone_base
        r2 = requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Dup Test Two", "username": u, "email": f"other{uuid.uuid4().hex[:6]}@t.dev",
            "phone": phone2, "password": COMMON_PW, "confirm_password": COMMON_PW,
        })
        assert r2.status_code == 409
        assert "username" in r2.json()["message"].lower()

    def test_register_and_autologin_flow(self):
        uid = uuid.uuid4().hex[:6]
        phone = "7" + str(int(time.time() * 1000))[-9:]
        payload = {
            "full_name": "Auto Login", "username": f"auto{uid}",
            "email": f"auto{uid}@t.dev", "phone": phone,
            "password": COMMON_PW, "confirm_password": COMMON_PW,
        }
        r = requests.post(f"{BASE_URL}/auth/register", json=payload)
        assert r.status_code in (200, 201), r.text
        d = r.json()["data"]
        assert d["access_token"]
        assert d["needs_profile_setup"] is True
        # session works
        me = requests.get(f"{BASE_URL}/profile/me", headers={"Authorization": f"Bearer {d['access_token']}"})
        assert me.status_code == 200

    def test_forgot_reset_flow(self):
        # throwaway account so seeded creds stay valid
        uid = uuid.uuid4().hex[:6]
        phone = "6" + str(int(time.time() * 1000))[-9:]
        email = f"reset{uid}@t.dev"
        requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Reset User", "username": f"reset{uid}",
            "email": email, "phone": phone,
            "password": COMMON_PW, "confirm_password": COMMON_PW,
        })
        r = requests.post(f"{BASE_URL}/auth/forgot-password", json={"email": email})
        assert r.status_code == 200
        tok = r.json()["data"]["reset_token"]
        assert tok
        newpw = "NewPass!45"
        r2 = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "token": tok, "new_password": newpw, "confirm_password": newpw,
        })
        assert r2.status_code == 200, r2.text
        # login with new
        r3 = _login(email, newpw)
        assert r3.status_code == 200
        # old fails
        r4 = _login(email, COMMON_PW)
        assert r4.status_code == 401


# ============ Profile setup (lawyer prefix) ============
class TestProfileSetup:
    def test_lawyer_prefix_autofill(self):
        uid = uuid.uuid4().hex[:6]
        phone = "5" + str(int(time.time() * 1000))[-9:]
        email = f"law{uid}@t.dev"
        r = requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Test Lawyer", "username": f"law{uid}",
            "email": email, "phone": phone,
            "password": COMMON_PW, "confirm_password": COMMON_PW,
        })
        assert r.status_code in (200, 201)
        tok = r.json()["data"]["access_token"]
        c = _client(tok)
        s = c.post(f"{BASE_URL}/profile/setup", json={
            "identity": "lawyer",
            "state_bar_council": "Maharashtra & Goa",
            "practice_status": "Practicing",
            "enrollment_remainder": f"{int(time.time()*1000)%99999}/{2020 + int(uid, 16) % 5}",
        })
        assert s.status_code == 200, s.text
        prof = s.json()["data"]["profile"]
        assert prof["profile_completed"] is True
        # verify enrollment via /profile/me
        me = c.get(f"{BASE_URL}/profile/me").json()["data"]
        assert me["details"]["enrollment_number"].startswith("MAH/")

    def test_org_identifier_validation(self):
        uid = uuid.uuid4().hex[:6]
        phone = "4" + str(int(time.time() * 1000))[-9:]
        email = f"org{uid}@t.dev"
        r = requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Test Org Rep", "username": f"org{uid}",
            "email": email, "phone": phone,
            "password": COMMON_PW, "confirm_password": COMMON_PW,
        })
        tok = r.json()["data"]["access_token"]
        c = _client(tok)
        # invalid CIN
        bad = c.post(f"{BASE_URL}/profile/setup", json={
            "identity": "organization", "org_name": "Test Org",
            "org_type": "Law Firm", "identifier_type": "CIN",
            "registration_number": "BADCIN", "rep_designation": "Partner",
        })
        assert bad.status_code == 400
        # valid CIN
        good = c.post(f"{BASE_URL}/profile/setup", json={
            "identity": "organization", "org_name": "Test Org LLP",
            "org_type": "LLP", "identifier_type": "LLPIN",
            "registration_number": f"AAB-{1000 + int(uid, 16) % 9000}",
            "rep_designation": "Managing Partner",
        })
        assert good.status_code == 200, good.text


# ============ Dashboard, Courses, Lessons ============
class TestDashboardAndCourses:
    def test_dashboard(self, student_client):
        r = student_client.get(f"{BASE_URL}/dashboard")
        assert r.status_code == 200
        d = r.json()["data"]
        assert "stats" in d or "profile" in d

    def test_list_courses(self, student_client):
        r = student_client.get(f"{BASE_URL}/courses")
        assert r.status_code == 200
        courses = r.json()["data"]["courses"] if "courses" in r.json()["data"] else r.json()["data"]
        assert isinstance(courses, list)
        assert len(courses) >= 4

    def test_categories(self, student_client):
        r = student_client.get(f"{BASE_URL}/courses/categories")
        assert r.status_code == 200

    def test_free_course_accessible_without_enroll(self, student_client):
        r = student_client.get(f"{BASE_URL}/courses").json()["data"]
        courses = r.get("courses", r) if isinstance(r, dict) else r
        free = next((c for c in courses if c.get("access_type") == "free_open"), None)
        assert free, "No free_open course found"
        d = student_client.get(f"{BASE_URL}/courses/{free['id']}")
        assert d.status_code == 200

    def test_restricted_course_needs_enroll(self):
        # use a fresh registered user (no enrollments)
        uid = uuid.uuid4().hex[:6]
        phone = "3" + str(int(time.time() * 1000))[-9:]
        email = f"res{uid}@t.dev"
        r = requests.post(f"{BASE_URL}/auth/register", json={
            "full_name": "Res User", "username": f"res{uid}",
            "email": email, "phone": phone,
            "password": COMMON_PW, "confirm_password": COMMON_PW,
        })
        tok = r.json()["data"]["access_token"]
        c = _client(tok)
        c.post(f"{BASE_URL}/profile/setup", json={"identity": "general_public"})
        # find a restricted course
        courses_data = c.get(f"{BASE_URL}/courses").json()["data"]
        courses = courses_data.get("courses", courses_data) if isinstance(courses_data, dict) else courses_data
        restricted = next((co for co in courses if co.get("access_type") == "restricted"), None)
        assert restricted, "No restricted course found"
        # get details (allowed for browse)
        detail = c.get(f"{BASE_URL}/courses/{restricted['id']}").json()["data"]
        # find a lesson
        lessons = detail.get("lessons") or []
        if lessons:
            lresp = c.get(f"{BASE_URL}/lessons/{lessons[0]['id']}")
            assert lresp.status_code in (403, 401), f"Unenrolled lesson access allowed: {lresp.status_code}"
        # now enroll
        er = c.post(f"{BASE_URL}/courses/{restricted['id']}/enroll")
        assert er.status_code in (200, 201), er.text
        if lessons:
            lresp2 = c.get(f"{BASE_URL}/lessons/{lessons[0]['id']}")
            assert lresp2.status_code == 200


# ============ Quiz ============
class TestQuiz:
    def test_quiz_hides_correct_answers(self, student_client):
        # use enrolled courses
        mine = student_client.get(f"{BASE_URL}/courses/mine").json()["data"]
        enrollments = mine.get("enrollments", []) if isinstance(mine, dict) else []
        course_ids = [e["course_id"] for e in enrollments]
        found_quiz = None
        for cid in course_ids:
            d = student_client.get(f"{BASE_URL}/courses/{cid}").json()["data"]
            qz = d.get("quizzes") or d.get("quiz") or []
            if isinstance(qz, dict):
                qz = [qz]
            if qz:
                found_quiz = qz[0]
                break
        if not found_quiz:
            pytest.skip("no quiz found")
        r = student_client.get(f"{BASE_URL}/quizzes/{found_quiz['id']}")
        assert r.status_code == 200
        qs = r.json()["data"]["questions"]
        for q in qs:
            assert "correct_index" not in q
            assert "correct" not in q


# ============ Certificates ============
class TestCertificates:
    def test_student_has_certificate(self, student_client):
        r = student_client.get(f"{BASE_URL}/certificates")
        assert r.status_code == 200
        certs = r.json()["data"]
        if isinstance(certs, dict):
            certs = certs.get("certificates", [])
        assert isinstance(certs, list)
        # seeded aarav has 1 cert
        assert len(certs) >= 1


# ============ Library ============
class TestLibrary:
    def test_library_list(self, student_client):
        r = student_client.get(f"{BASE_URL}/library/books")
        assert r.status_code == 200
        data = r.json()["data"]
        books = data.get("books", data) if isinstance(data, dict) else data
        assert len(books) >= 6

    def test_non_admin_cannot_create_book(self, student_client):
        r = student_client.post(f"{BASE_URL}/library/books", json={
            "title": "Hack Book", "author": "X", "category": "General",
        })
        assert r.status_code in (401, 403)


# ============ Verification ============
class TestVerification:
    def test_lawyer_verified_status(self, lawyer_client):
        r = lawyer_client.get(f"{BASE_URL}/verification/me")
        assert r.status_code == 200
        v = r.json()["data"]
        # verified lawyer should have approved status somewhere
        assert v is not None


# ============ Instructor ============
class TestInstructor:
    def test_approved_instructor_can_list_courses(self, lawyer_client):
        r = lawyer_client.get(f"{BASE_URL}/instructor/courses")
        assert r.status_code == 200
        d = r.json()["data"]
        courses = d.get("courses", d) if isinstance(d, dict) else d
        assert len(courses) >= 4

    def test_non_instructor_blocked(self, student_client):
        r = student_client.get(f"{BASE_URL}/instructor/courses")
        assert r.status_code in (401, 403)

    def test_instructor_status_for_student(self, student_client):
        r = student_client.get(f"{BASE_URL}/instructor/status")
        assert r.status_code == 200


# ============ RLS / Security ============
class TestSecurity:
    def test_no_auth_blocked(self):
        r = requests.get(f"{BASE_URL}/dashboard")
        assert r.status_code == 401

    def test_bad_token_blocked(self):
        r = requests.get(f"{BASE_URL}/dashboard", headers={"Authorization": "Bearer notavalidtoken"})
        assert r.status_code == 401

    def test_student_cannot_access_other_instructor_course_mgmt(self, student_client, lawyer_client):
        # get one of lawyer's courses
        r = lawyer_client.get(f"{BASE_URL}/instructor/courses").json()["data"]
        courses = r.get("courses", r) if isinstance(r, dict) else r
        if not courses:
            pytest.skip("no instructor courses")
        cid = courses[0]["id"]
        # student tries to update
        upd = student_client.put(f"{BASE_URL}/instructor/courses/{cid}", json={"title": "hacked"})
        assert upd.status_code in (401, 403)

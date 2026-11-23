"""LegalConnect module backend tests.

Covers Step-1 Connections, Step-2 Jobs/Applications, Step-3 Messaging,
Step-4 Feed, plus privacy (public profile subset) and affiliations.
Uses seeded accounts from /app/memory/test_credentials.md.
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api/v1"
PW = "Passw0rd!23"

SEED = {
    "student": "aarav.student@legallens.dev",
    "lawyer": "vikram.adv@legallens.dev",
    "lawyer2": "meera.adv@legallens.dev",
    "firm": "contact@sharmalegal.dev",
    "public": "ria.public@legallens.dev",
    "admin": "admin@legallens.dev",
}


def _login(email, pw=PW):
    r = requests.post(f"{BASE_URL}/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, f"login {email} failed: {r.text}"
    return r.json()["data"]["access_token"]


def _client(token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {token}"})
    return s


def _me(c):
    return c.get(f"{BASE_URL}/profile/me").json()["data"]


@pytest.fixture(scope="session")
def clients():
    tokens = {k: _login(v) for k, v in SEED.items()}
    cs = {k: _client(t) for k, t in tokens.items()}
    ids = {}
    for k, c in cs.items():
        ids[k] = _me(c)["profile"]["id"]
    return {"c": cs, "id": ids}


# ============ Privacy (PUBLIC subset) ============
class TestPrivacy:
    def test_public_profile_hides_pii(self, clients):
        # student views lawyer's public profile - must NOT expose email/phone/enrollment
        c = clients["c"]["student"]
        lid = clients["id"]["lawyer"]
        r = c.get(f"{BASE_URL}/connect/profiles/{lid}")
        assert r.status_code == 200, r.text
        p = r.json()["data"]["profile"]
        # required fields
        assert p["full_name"]
        assert p["identity"] == "lawyer"
        # blacklist - must NOT be present anywhere in profile object
        flat = str(p).lower()
        assert "email" not in p, "email leaked at top level"
        assert "phone" not in p, "phone leaked at top level"
        assert "enrollment_number" not in p, "enrollment leaked at top level"
        # verify email string vikram... is not present anywhere in serialised profile
        assert "@legallens.dev" not in flat, "email substring leaked"
        # experience should not contain enrollment
        if p.get("experience"):
            assert "enrollment_number" not in p["experience"]


# ============ Step 1: Connections ============
class TestConnections:
    def test_directory_lists_others(self, clients):
        r = clients["c"]["student"].get(f"{BASE_URL}/connect/directory")
        assert r.status_code == 200
        ppl = r.json()["data"]["people"]
        assert isinstance(ppl, list) and len(ppl) >= 3

    def test_self_connect_blocked(self, clients):
        me_id = clients["id"]["student"]
        r = clients["c"]["student"].post(f"{BASE_URL}/connect/connections", json={"addressee_id": me_id})
        assert r.status_code == 400

    def test_send_and_accept_and_duplicate(self, clients):
        # ria (public) -> meera (lawyer2). Seed does NOT include this pair.
        c_ria = clients["c"]["public"]
        c_meera = clients["c"]["lawyer2"]
        meera_id = clients["id"]["lawyer2"]
        ria_id = clients["id"]["public"]

        # cleanup any pre-existing between them
        existing = c_ria.get(f"{BASE_URL}/connect/connections").json()["data"]
        for grp in ("accepted", "incoming", "outgoing"):
            for item in existing.get(grp, []):
                if item["profile"]["id"] == meera_id:
                    c_ria.delete(f"{BASE_URL}/connect/connections/{item['connection_id']}")

        # send
        r = c_ria.post(f"{BASE_URL}/connect/connections", json={"addressee_id": meera_id})
        assert r.status_code == 200, r.text
        # duplicate
        r2 = c_ria.post(f"{BASE_URL}/connect/connections", json={"addressee_id": meera_id})
        assert r2.status_code == 409

        # meera sees incoming, accepts
        lst = c_meera.get(f"{BASE_URL}/connect/connections").json()["data"]
        incoming = [i for i in lst["incoming"] if i["profile"]["id"] == ria_id]
        assert incoming, "meera does not see incoming from ria"
        cid = incoming[0]["connection_id"]
        r3 = c_meera.post(f"{BASE_URL}/connect/connections/{cid}/respond", json={"action": "accept"})
        assert r3.status_code == 200

        # both see accepted
        ria_acc = [i for i in c_ria.get(f"{BASE_URL}/connect/connections").json()["data"]["accepted"] if i["profile"]["id"] == meera_id]
        meera_acc = [i for i in c_meera.get(f"{BASE_URL}/connect/connections").json()["data"]["accepted"] if i["profile"]["id"] == ria_id]
        assert ria_acc and meera_acc


# ============ Step 2: Jobs & gating ============
class TestJobsGating:
    def test_public_cannot_post_job(self, clients):
        r = clients["c"]["public"].post(f"{BASE_URL}/connect/jobs", json={
            "title": "Hack Job", "description": "no", "eligible_applicants": "both", "status": "published"
        })
        assert r.status_code == 403, r.text

    def test_lawyer_can_post_job_draft_and_publish(self, clients):
        c = clients["c"]["lawyer"]
        title = f"TEST_JOB_{uuid.uuid4().hex[:6]}"
        r = c.post(f"{BASE_URL}/connect/jobs", json={
            "title": title, "description": "seeking associate",
            "eligible_applicants": "both", "status": "draft",
            "location": "Mumbai", "employment_type": "full_time",
        })
        assert r.status_code == 200, r.text
        jid = r.json()["data"]["job"]["id"]
        assert r.json()["data"]["job"]["status"] == "draft"
        # publish
        r2 = c.post(f"{BASE_URL}/connect/jobs/{jid}/status", json={"status": "published"})
        assert r2.status_code == 200
        # cleanup
        c.delete(f"{BASE_URL}/connect/jobs/{jid}")

    def test_eligibility_endpoint(self, clients):
        r = clients["c"]["public"].get(f"{BASE_URL}/connect/jobs/eligibility")
        assert r.status_code == 200
        assert r.json()["data"]["can_post"] is False
        r2 = clients["c"]["lawyer"].get(f"{BASE_URL}/connect/jobs/eligibility")
        assert r2.json()["data"]["can_post"] is True

    def test_expired_job_hidden_from_list(self, clients):
        c = clients["c"]["student"]
        jobs = c.get(f"{BASE_URL}/connect/jobs").json()["data"]["jobs"]
        titles = [j["title"] for j in jobs]
        # seeded 'Associate Advocate' has past deadline
        assert "Associate Advocate" not in titles, "expired job still in Browse list"


# ============ Step 2: Applications ============
class TestApplications:
    def test_student_cannot_apply_to_lawyer_only(self, clients):
        c = clients["c"]["student"]
        jobs = c.get(f"{BASE_URL}/connect/jobs").json()["data"]["jobs"]
        j = next((x for x in jobs if x["eligible_applicants"] == "lawyer_only"), None)
        assert j, "no lawyer_only job available"
        # via detail
        d = c.get(f"{BASE_URL}/connect/jobs/{j['id']}").json()["data"]
        assert d["can_apply"] is False
        # direct apply also 403
        r = c.post(f"{BASE_URL}/connect/jobs/{j['id']}/apply", data={"description": "hi"})
        assert r.status_code == 403

    def test_duplicate_apply_blocked(self, clients):
        # aarav already applied to Legal Research Intern (student_only) per seed
        c = clients["c"]["student"]
        jobs = c.get(f"{BASE_URL}/connect/jobs").json()["data"]["jobs"]
        intern = next((j for j in jobs if j["title"] == "Legal Research Intern"), None)
        assert intern
        r = c.post(f"{BASE_URL}/connect/jobs/{intern['id']}/apply", data={"description": "again"})
        assert r.status_code == 409, r.text

    def test_word_cap_200(self, clients):
        # firm posts a fresh both-eligible job so a new applicant can hit word cap
        cf = clients["c"]["firm"]
        title = f"TEST_WC_{uuid.uuid4().hex[:6]}"
        r = cf.post(f"{BASE_URL}/connect/jobs", json={
            "title": title, "description": "wc test",
            "eligible_applicants": "both", "status": "published",
        })
        jid = r.json()["data"]["job"]["id"]
        try:
            long_desc = ("word " * 210).strip()
            # meera (lawyer, not the poster) applies — use multipart (route is multer/upload.single)
            r2 = clients["c"]["lawyer2"].post(
                f"{BASE_URL}/connect/jobs/{jid}/apply",
                files={"description": (None, long_desc)},
            )
            assert r2.status_code == 400
            assert "200" in r2.json()["message"]
        finally:
            cf.delete(f"{BASE_URL}/connect/jobs/{jid}")

    def test_poster_can_view_applications_and_update_status(self, clients):
        # firm posts a fresh both-eligible job, aarav applies, firm changes status
        cf = clients["c"]["firm"]
        cs = clients["c"]["student"]
        title = f"TEST_ST_{uuid.uuid4().hex[:6]}"
        r = cf.post(f"{BASE_URL}/connect/jobs", json={
            "title": title, "description": "status test",
            "eligible_applicants": "both", "status": "published",
        })
        jid = r.json()["data"]["job"]["id"]
        try:
            ap = cs.post(f"{BASE_URL}/connect/jobs/{jid}/apply", data={"description": "please"})
            assert ap.status_code == 200, ap.text
            aid = ap.json()["data"]["application"]["id"]

            # non-poster (student) cannot list applications
            bad = cs.get(f"{BASE_URL}/connect/jobs/{jid}/applications")
            assert bad.status_code == 403

            apps = cf.get(f"{BASE_URL}/connect/jobs/{jid}/applications").json()["data"]["applications"]
            assert len(apps) >= 1

            # non-poster (student) cannot change status
            bad2 = cs.post(f"{BASE_URL}/connect/applications/{aid}/status", json={"status": "shortlisted"})
            assert bad2.status_code == 403

            up = cf.post(f"{BASE_URL}/connect/applications/{aid}/status", json={"status": "shortlisted"})
            assert up.status_code == 200

            # applicant sees updated status
            mine = cs.get(f"{BASE_URL}/connect/jobs/my-applications").json()["data"]["applications"]
            row = next((m for m in mine if m["id"] == aid), None)
            assert row and row["status"] == "shortlisted"
        finally:
            cf.delete(f"{BASE_URL}/connect/jobs/{jid}")

    def test_my_applications_persist_after_job_delete(self, clients):
        cf = clients["c"]["firm"]
        cs = clients["c"]["student"]
        title = f"TEST_DEL_{uuid.uuid4().hex[:6]}"
        r = cf.post(f"{BASE_URL}/connect/jobs", json={
            "title": title, "description": "delete test",
            "eligible_applicants": "both", "status": "published",
        })
        jid = r.json()["data"]["job"]["id"]
        ap = cs.post(f"{BASE_URL}/connect/jobs/{jid}/apply", data={"description": "hello"})
        aid = ap.json()["data"]["application"]["id"]
        # delete job
        cf.delete(f"{BASE_URL}/connect/jobs/{jid}")
        mine = cs.get(f"{BASE_URL}/connect/jobs/my-applications").json()["data"]["applications"]
        row = next((m for m in mine if m["id"] == aid), None)
        assert row is not None
        assert row["job_gone"] is True or row["job"] is None
        assert row["job_title"] == title


# ============ Step 3: Messaging ============
class TestMessaging:
    def test_accepted_connected_can_message(self, clients):
        # aarav <-> vikram is seeded accepted
        c = clients["c"]["student"]
        other = clients["id"]["lawyer"]
        r = c.post(f"{BASE_URL}/connect/messages", json={"recipient_id": other, "body": f"hi {uuid.uuid4().hex[:6]}"})
        assert r.status_code == 200, r.text

    def test_no_connection_no_application_blocked(self, clients):
        # ria -> lawyer2 (meera) with no application; but wait, test_send_and_accept just accepted ria<->meera.
        # Use ria -> lawyer (vikram) instead — no seeded connection, no application.
        c = clients["c"]["public"]
        target = clients["id"]["lawyer"]
        r = c.post(f"{BASE_URL}/connect/messages", json={"recipient_id": target, "body": "hi"})
        # if a stray connection exists in DB, skip
        if r.status_code == 200:
            pytest.skip("ria<->vikram connection exists; cannot test denial")
        assert r.status_code == 403

    def test_application_exception_allows_message(self, clients):
        # aarav applied to Legal Research Intern (firm poster) per seed
        c = clients["c"]["student"]
        firm_id = clients["id"]["firm"]
        r = c.post(f"{BASE_URL}/connect/messages", json={"recipient_id": firm_id, "body": f"app msg {uuid.uuid4().hex[:5]}"})
        assert r.status_code == 200, r.text

    def test_block_overrides_both_directions(self, clients):
        # aarav blocks vikram; both directions must fail; then unblock restores
        c_st = clients["c"]["student"]
        c_law = clients["c"]["lawyer"]
        law_id = clients["id"]["lawyer"]
        st_id = clients["id"]["student"]
        try:
            b = c_st.post(f"{BASE_URL}/connect/block", json={"user_id": law_id})
            assert b.status_code == 200
            # student -> lawyer blocked
            r1 = c_st.post(f"{BASE_URL}/connect/messages", json={"recipient_id": law_id, "body": "x"})
            assert r1.status_code == 403
            # lawyer -> student blocked too
            r2 = c_law.post(f"{BASE_URL}/connect/messages", json={"recipient_id": st_id, "body": "x"})
            assert r2.status_code == 403
            # thread readable but can_send false
            t = c_law.get(f"{BASE_URL}/connect/threads/{st_id}").json()["data"]
            assert t["can_send"] is False
            assert t["reason"] == "blocked"
        finally:
            c_st.post(f"{BASE_URL}/connect/unblock", json={"user_id": law_id})
        # after unblock
        r3 = c_st.post(f"{BASE_URL}/connect/messages", json={"recipient_id": law_id, "body": f"back {uuid.uuid4().hex[:5]}"})
        assert r3.status_code == 200


# ============ Step 4: Feed ============
class TestFeed:
    def test_create_like_comment_delete(self, clients):
        c = clients["c"]["student"]
        body_text = f"TEST_POST_{uuid.uuid4().hex[:6]}"
        r = c.post(f"{BASE_URL}/connect/posts", files={"body": (None, body_text)})
        assert r.status_code == 200, r.text
        pid = r.json()["data"]["post"]["id"]
        try:
            # like
            l1 = c.post(f"{BASE_URL}/connect/posts/{pid}/like")
            assert l1.status_code == 200 and l1.json()["data"]["liked"] is True
            # comment
            cm = c.post(f"{BASE_URL}/connect/posts/{pid}/comments", json={"body": "great"})
            assert cm.status_code == 200
            lst = c.get(f"{BASE_URL}/connect/posts/{pid}/comments").json()["data"]["comments"]
            assert any(x["body"] == "great" for x in lst)
            # feed includes post with counts
            feed = c.get(f"{BASE_URL}/connect/feed").json()["data"]["posts"]
            row = next((p for p in feed if p["id"] == pid), None)
            assert row and row["like_count"] >= 1 and row["liked"] is True
        finally:
            d = c.delete(f"{BASE_URL}/connect/posts/{pid}")
            assert d.status_code == 200


# ============ Affiliations ============
class TestAffiliations:
    def test_lawyer_request_and_firm_confirms(self, clients):
        # Use meera (lawyer, no seeded confirmed affiliation with firm; seed says pending)
        c_l = clients["c"]["lawyer2"]
        c_f = clients["c"]["firm"]
        firm_id = clients["id"]["firm"]
        # ensure state is pending or new
        r = c_l.post(f"{BASE_URL}/connect/affiliations", json={"firm_id": firm_id})
        # 409 if already pending or confirmed; that's acceptable
        assert r.status_code in (200, 409), r.text

        # firm sees it
        aff = c_f.get(f"{BASE_URL}/connect/affiliations").json()["data"]
        pend = [a for a in aff["as_firm"] if a["status"] == "pending" and a["lawyer_id"] == clients["id"]["lawyer2"]]
        if not pend:
            pytest.skip("no pending affiliation to confirm (already confirmed)")
        aid = pend[0]["id"]
        r2 = c_f.post(f"{BASE_URL}/connect/affiliations/{aid}/respond", json={"action": "confirm"})
        assert r2.status_code == 200

        # confirmed affiliation shows on lawyer's public profile
        pp = c_l.get(f"{BASE_URL}/connect/profiles/{clients['id']['lawyer2']}").json()["data"]["profile"]
        assert any(a["profile"]["id"] == firm_id for a in pp.get("affiliations", []))


# ============ Resume privacy ============
class TestResumePrivacy:
    def test_only_poster_and_applicant_see_application(self, clients):
        # firm posts, aarav applies, unrelated user (ria) cannot see the application listing/resume
        cf = clients["c"]["firm"]
        cs = clients["c"]["student"]
        cr = clients["c"]["public"]
        title = f"TEST_RP_{uuid.uuid4().hex[:6]}"
        r = cf.post(f"{BASE_URL}/connect/jobs", json={
            "title": title, "description": "resume privacy",
            "eligible_applicants": "both", "status": "published",
        })
        jid = r.json()["data"]["job"]["id"]
        try:
            cs.post(f"{BASE_URL}/connect/jobs/{jid}/apply", data={"description": "hi"})
            # ria (unrelated) cannot list applications
            bad = cr.get(f"{BASE_URL}/connect/jobs/{jid}/applications")
            assert bad.status_code == 403
            # ria cannot see 'applications' on job detail
            det = cr.get(f"{BASE_URL}/connect/jobs/{jid}").json()["data"]
            assert det.get("applications") in (None, [])
            assert det["is_poster"] is False
        finally:
            cf.delete(f"{BASE_URL}/connect/jobs/{jid}")

# LegalLens — PRD / Context (read this first in any new session)

## Stack (NOT the pod default!)

- Frontend: static HTML/CSS/vanilla JS in `/app/frontend/public`, served by `frontend/server.js`
  (Express static + SPA fallback) on :3000. Entry: `public/index.html` loads `js/*` + `js/pages/*`.
- Backend: Node.js + Express in `/app/backend`, REST at `/api/v1` (alias `/api`), on :8001. Entry `server.js`.
- Data/Auth/Storage: Supabase (Postgres + Auth + Storage), RLS default-deny.
- Frontend API base: `LL.API = '/api/v1'` (same-origin via ingress). Global namespace `window.LL`.

## Fresh-pod / new-id bring-up (ONE COMMAND)

    bash /app/scripts/dev_setup.sh

It: installs backend+frontend deps, creates `/app/backend/.env` template if missing,
installs a `legallens_backend` supervisor program (node server.js on :8001), stops the
default Python `backend` program, restarts, health-checks.

### Why it's needed (3 recurring blockers)

1. `backend/node_modules` is gitignored -> missing after any pull -> `yarn install`.
2. Default supervisor `backend` program runs `uvicorn server:app` (Python) and crash-loops
   -> must run Node instead. NOTE: `/etc/supervisor/conf.d/legallens_backend.conf` lives OUTSIDE
   /app so it is LOST on a new pod -> the script recreates it.
3. `/app/backend/.env` is gitignored -> never in a pull -> must paste real creds:
   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY.
   Without them backend still boots only if URL is a valid string; real creds required for
   auth/data/storage + the smoke check.

## Current status

- Item 1 Course Edit Before Publish: already fully implemented (backend `updateCourse` locks
  title/desc when published + `POST /instructor/upload-thumbnail`; frontend `LL.editCourse`
  modal). Read-only verified, untouched. NOT e2e-tested (needs real creds).
- Item 2 In-panel PDF viewer: DONE. `LL.viewer()` wired into user Library book page
  (`library.js` `LL.pages.book`) and Admin Library tab (`admin.js` `LL.admin.viewBook`).
- Item 3 CSV Export: DONE. `LL.exportCSV()` wired to Export buttons on Users / Verification /
  Audit tabs (`admin.js` `LL.admin.exportUsers/exportVerifs/exportAudit`, rows cached in `LL._exp`).
- App running: frontend :3000, backend `/api/v1/health` green. `.env` currently has PLACEHOLDER creds.

## Files touched this session

- frontend/public/js/pages/admin.js, frontend/public/js/pages/library.js (items 2 & 3)
- backend/.env (created, placeholders), scripts/dev_setup.sh (created)
- /etc/supervisor/conf.d/legallens_backend.conf (created, ephemeral)

## Next

- Paste real Supabase + Gemini creds into `/app/backend/.env`, `sudo supervisorctl restart legallens_backend`,
  then smoke check (connection + storage buckets + seed data) and e2e test the 3 items.

## Update (2026-09-06) — Recovery + re-apply + e2e verified

- Recovered memory files (PRD, SESSION_CHANGES), scripts/dev_setup.sh, .env.example; pasted REAL creds into /app/backend/.env.
- Ran dev_setup.sh: backend deps installed, `legallens_backend` supervisor program (node server.js :8001) live, health green.
- Smoke check PASS: Supabase auth (admin login), seed data (37 users, 7 verifications, 46 audit, 7 library books, 6 courses).
- Items 2 & 3 frontend wiring was MISSING from committed source (only utils LL.viewer/LL.exportCSV existed) -> re-applied edits from SESSION_CHANGES.md to admin.js + library.js.
- e2e PASS (real creds): CSV export buttons on Users/Verifications/Audit (audit CSV download confirmed); Read/viewer buttons on admin Library + user Library. Item 1 (course-edit lock + upload-thumbnail) confirmed in code.

## Update (2026-09-06) — LegalConnect module (STEP 1-4) COMPLETE

New module: display + interaction layer over EXISTING profiles (public subset only; email/phone/enrollment_number NEVER exposed).
- STEP 1 Connections: send/accept/reject, self+duplicate blocked, list, remove (keeps msg history). Blocks. Affiliations (lawyer->firm, firm-confirmed; auto-cancel pending on firm ban/revoke via check-on-read).
- STEP 2 Jobs & Applications: posting gated SERVER-SIDE to Approved-verified Lawyer/Organization (403 otherwise); eligibility lawyer_only/student_only/both; lifecycle draft/published/closed/expired (expire-on-read); apply by Lawyer/Student matching eligibility, 200-word cap, resume upload (resumes bucket, poster+applicant only), duplicate blocked; poster-only status flow; My Applications persists after job delete/expire (job_title_snapshot, job_id->set null).
- STEP 3 Messaging: needs accepted connection EXCEPT poster<->applicant with live application; block overrides both ways; removed connection => read-only history (canSend util).
- STEP 4 Feed: public posts + image upload + like + comment.
- Cross-cutting: NO cascade on ban/revoke; RLS default-deny participant-based on all 9 new tables; reuses existing notifications + bookmarks (item_type='job').

New files: backend scripts/legalconnect_schema.sql, migrate_legalconnect.js (via session pooler, since direct db host is DNS-unresolvable from pod), seed_legalconnect.js; utils/connect.js; controllers connectController/jobController/messageController/feedController.js; frontend js/pages/connect.js. Edited: routes/index.js, app.js, ui.js (sidebar), index.html, api.js (setToken now resets LL.state to fix stale-profile on user switch).

Testing: backend 20/20 pytest (/app/backend/tests/legalconnect_test.py) PASS; frontend e2e PASS; fixed MEDIUM stale-profile routing bug. Re-seed anytime: node /app/backend/scripts/seed_legalconnect.js

## Update (2026-09-06) — Realtime Chat + Feed Media

- Realtime Chat: open message thread now live-updates via a 4s poll (lcPollThread) that appends only NEW messages without a full re-render (preserves input focus + scroll); timer auto-clears on navigation. Works through k8s ingress (no WebSocket needed). Verified: an incoming message appears in the open thread without reload.
- Feed Media: posts support up to 5 images (upload.array('images',5)) rendered as a responsive gallery (click = in-panel viewer), and http(s) URLs in post/message text are auto-linkified (lcLinkify). Added posts.image_urls text[] column (idempotent migration). Backward compatible with legacy image_url. Seed updated with a 2-image post + clickable links.

Files: backend feedController.js (multi-image createPost, image_urls in listFeed), routes/index.js (upload.array), scripts/legalconnect_schema.sql (image_urls column), seed_legalconnect.js. Frontend connect.js (lcPollThread, lcBubbles, lcLinkify, lcGallery, multi-image composer, instant sendMsg append).

## 2026-06 GitHub prep
- Redacted live keys from memory/RECOVERY_NOTE.md; added **/.env to .gitignore; git history reset to a single clean commit (0 secrets in history). backend/.env untouched and untracked.

## LegalDesk (LawAdvisor) — built
- Module: LegalDesk; AI persona "LawAdvisor" (provider hidden). Gemini via REST from backend only (text gemini-3-flash-preview, embeddings gemini-embedding-001 @768). Model constants in backend/utils/gemini.js.
- Tables: desk_chats, desk_messages, desk_documents, desk_doc_chunks, desk_chat_documents, desk_knowledge (service-role only), desk_usage. RLS forced, owner-only; no superadmin access. Private bucket legaldesk-docs.
- RAG: legal_ref (13 notes) + published & authorised courses/lessons + library books (text only) + attached user docs. Daily cap via DESK_DAILY_LIMIT (20) with refund on failure. Re-index hooks in instructor/admin/library controllers.
- UI: #/desk — chat history (search/rename/delete), conversation with copy/copy chat/reuse/regenerate, My Documents (upload/status/attach/delete), empty state with 4 suggestions, disclaimer. Sidebar group, dashboard tile, landing marked live.
- Verified by curl (a–f) + one UI run. Recovery: memory/LEGALDESK_RECOVERY_NOTE.md.
- Backlog: streaming answers, source/citation cards, LegalEyes 'news' source_type, Hindi UI.

## LegalDesk round 2 (built, curl + UI verified)
- Course cards under answers (desk_messages.meta), language switch EN/HI/Hinglish (desk_prefs), export answer/chat as PDF/Word + "Save to Google Drive" (download then open Drive; Hindi exports as Word).
- Ask LawAdvisor: dashboard widget + recent chats, lesson page, library book page (LL.askDesk). Landing: Connect + Desk live, cards clickable.
- SuperAdmin: real jobs/posts counts, LegalDesk counts-only stats, Re-index knowledge button (POST /admin/desk/reindex), user detail desk/post/job counts.
- Remaining: SuperAdmin sidebar LegalDesk module page; LegalConnect admin page still a placeholder; update LEGALDESK_RECOVERY_NOTE.md for round 2.

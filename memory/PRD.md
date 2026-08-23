# LegalLens — Product Requirements & Progress

## Original Problem Statement
Build LegalLens (unified legal-tech ecosystem) Phase 1 per master spec. Stack: vanilla HTML/CSS/JS frontend, Node/Express REST backend (JSON), Supabase (Postgres + Auth + Storage) with RLS default-deny on every table. Scope for this phase ONLY:
1. Landing page (hero, module cards, about, FAQ, CTA, footer)
2. Full auth (register/login/logout/forgot/reset) per exact field + password rules
3. First-time profile setup with dynamic role fields for 4 identities (General Public, Law Student, Lawyer, Organization), Bar Council prefix auto-fill for Lawyers, CIN/LLPIN/GSTIN switch for Orgs
4. Shared role-aware dashboard + settings
5. Professional verification workflow (Draft→Pending→Under Review→Approved/Rejected/Resubmission; Revoked admin-only). Unverified users keep full access except the badge.
6. Full LegalLearn: categories, browsing, detail, enrollment (Free/Open vs Restricted), lessons (video/notes/resources), progress, quizzes, auto certificates, ratings, Library (read-side + SuperAdmin upload placeholder), Instructor Studio (application + course/lesson/quiz management).
Seed realistic data across every role/entity. NOT in scope: LegalConnect, LegalEyes, LegalDesk, SuperAdmin dashboard, AI/Gemini.

## Architecture
- Backend: Node/Express, `/app/backend`, port 8001, routes under `/api/v1` (+ `/api` alias). supabase-js: service_role client (admin/seed/superadmin), anon client (sign-in), per-JWT client available. Verifies Supabase JWT in middleware; enforces role/profile/ownership server-side.
- Frontend: vanilla JS SPA (hash router), `/app/frontend/public`, static Node server on 3000. Calls relative `/api/v1`.
- DB: Supabase Postgres, RLS enabled + FORCE + default-deny on all 22 tables; helper fns is_superadmin(), owns_course(). Storage buckets: avatars, verification-docs, resumes, course-content, library-books.
- Design: premium green/black/gold "Lady Justice" theme (user-specified). Cormorant Garamond + Manrope. Module accent colors.

## Role/Permission Model
Identity (locked, chosen at profile setup) → dynamic profile fields only. Permission layers stack: Instructor (apply, admin-approved), Verified (superadmin-gated badge), SuperAdmin (DB flag). Unverified lawyers/orgs keep full access minus badge. Verification/instructor state transitions beyond draft/pending are server-controlled + audited; frontend can never set Approved.

## Implemented (2026-08-22)
- ✅ Landing, auth (register/login/logout/forgot[demo-link]/reset), password policy + strength meter
- ✅ Profile setup (4 identities, Bar Council prefix auto-fill, CIN/LLPIN/GSTIN dynamic validation), multi-select chips
- ✅ Dashboard (role-aware stats + continue learning), Settings (edit, avatar upload, delete account), Notifications
- ✅ Verification workflow (submit/draft/resubmit, state-machine display, history, admin review endpoint)
- ✅ LegalLearn: categories, browse+filter+search, detail, enroll (free_open vs restricted), lesson viewer (YouTube/mp4/notes/resources), progress, quizzes (grading, retake), auto certificate, ratings/reviews
- ✅ Library (browse/detail + SuperAdmin add-book), Instructor Studio (application w/ prefill + 200-word + resume, course/lesson/quiz CRUD, publish)
- ✅ Back-navigation arrow on in-app pages
- ✅ Seed: 8 users (all identities incl superadmin, verified/pending, approved instructor), 5 courses w/ lessons+quizzes, 6 library books, enrollments/cert/ratings/notifications
- ✅ Backend verified via curl; RLS default-deny confirmed (anon reads 0 rows)

## Backlog / Next
- P1: SuperAdmin dashboard (verification & instructor review UI, library uploads)
- P1: Real email (SMTP) for password reset instead of demo link
- P2: LegalConnect, LegalEyes, LegalDesk modules
- P2: Certificate PDF export + public verify page

## Update (2026-08-22) — Certificates + SuperAdmin
- ✅ Certificate PDF download (jsPDF, client-side) + public verify-by-ID page (`#/verify/:id`, backend `GET /api/v1/public/certificates/:certId`, no auth, safe fields only)
- ✅ Password reset kept fully in-software (signed token + in-app reset link; NO external email provider, per user)
- ✅ SuperAdmin panel: dedicated admin shell + login redirect (superadmin -> #/admin). Pages: Dashboard (stat cards + recent activity), Users (search/filter table -> user profile w/ ban + separate remove-instructor + content archive/delete), Verification Requests (queue + Approve/Reject/Resubmission + Revoke w/ confirm), Instructor Applications (queue + Approve/Reject/Resubmission, résumé view), Banned Profiles (unban), LegalLearn (courses archive/delete + Library add/edit/delete), LegalEyes & LegalConnect (graceful placeholders — later phase), Audit Log (filterable).
- ✅ Server-side: all `/api/v1/admin/*` guarded by requireSuperadmin; every admin action writes admin_audit; ban/remove-instructor are separate; banned users blocked at auth layer (login + requireAuth); state machine rejects illegal transitions; message/LegalDesk content never exposed (metadata only).

## Update (2026-08-22) — Bulk Moderation + Direct Uploads
- ✅ Bulk moderation: row checkboxes + sticky bulk-action bar on Users (Ban/Unban selected) and LegalLearn Courses (Archive/Delete selected). Endpoints POST /admin/users/bulk-ban, POST /admin/courses/bulk. SuperAdmins auto-excluded from bulk bans; each bulk action audited.
- ✅ Direct file uploads: SuperAdmin Add/Edit Book forms now upload cover image (JPG/PNG/WEBP) + book PDF directly to Supabase Storage (bucket library-books) via POST /admin/library/upload (type=cover|book, validated), returning public URLs — no more pasting URLs. Verified: cover+pdf upload OK, wrong-type rejected.

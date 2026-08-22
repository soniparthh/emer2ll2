# LegalLens — Test Credentials

All seeded accounts share the same password.

**Password (all accounts):** `Passw0rd!23`

| Role / Identity | Email | Notes |
|---|---|---|
| SuperAdmin (general_public) | admin@legallens.dev | is_superadmin = true; can review verifications/instructor apps, add library books |
| General Public | ria.public@legallens.dev | basic access |
| Law Student | aarav.student@legallens.dev | enrolled in 2 courses, 1 certificate (LL-CONST1-2026) |
| Law Student | isha.student@legallens.dev | enrolled in 1 course |
| Lawyer (Verified + Approved Instructor) | vikram.adv@legallens.dev | owns all 5 seeded courses; verified badge; enrollment MAH/1234/2009 |
| Lawyer (Verification Pending) | meera.adv@legallens.dev | verification status = pending |
| Organization (Verified) | contact@sharmalegal.dev | LLPIN AAB-1234, verified |
| Organization | hello@novalegal.dev | CIN U74140DL2023PTC123456, not verified |

## Notes
- Backend: Node/Express on :8001, all routes under `/api/v1` (also aliased at `/api`).
- Frontend: vanilla HTML/CSS/JS SPA (hash routing) served on :3000. Relative `/api/v1` calls route to backend via ingress.
- DB/Auth/Storage: Supabase (project rbreaosryjxieocrvqrx). RLS enabled default-deny on every table.
- New self-registration works: register -> auto-logged-in -> forced to `#/profile-setup` -> dashboard.
- Forgot password is demo-mode (no SMTP): the reset link is returned in the API response and shown in the UI.
- Seed/migrate scripts: `node scripts/migrate.js` (schema+RLS+buckets), `node scripts/seed.js` (sample data).

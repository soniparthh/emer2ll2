# LegalLens — Test Credentials

All accounts use the same password: **Passw0rd!23**

| Role | Email |
|------|-------|
| SuperAdmin | admin@legallens.dev |
| Law Student (has certificate) | aarav.student@legallens.dev |
| Approved Instructor + Verified Lawyer | vikram.adv@legallens.dev |
| Lawyer (currently APPROVED in live DB) | meera.adv@legallens.dev |
| Verified Organization / Law Firm | contact@sharmalegal.dev |
| General Public | ria.public@legallens.dev |

Login at `#/login` → SuperAdmin redirects to `#/admin`.

## LegalConnect seed (module data)
- Connections: aarav↔vikram (accepted), ria↔aarav (accepted), firm↔vikram (accepted), isha→vikram (pending)
- Affiliations: vikram→firm (confirmed), meera→firm (pending)
- Jobs: firm "Junior Associate" (lawyer_only, published), firm "Legal Research Intern" (student_only, published),
  vikram "Litigation Research Assistant" (both, published), vikram "Associate Advocate" (lawyer_only, deadline PAST → auto-expires),
  firm "Company Secretary" (draft)
- Applications: aarav→Intern (applied), aarav→Litigation RA (under_review), meera→Junior Associate (shortlisted), isha→Litigation RA (rejected)
- Messages: vikram↔aarav thread (connection), aarav→firm (application-based)
- Feed: 3 posts (vikram/firm/aarav), likes + a comment on vikram's post

Re-seed module data (safe; only touches new tables): `node /app/backend/scripts/seed_legalconnect.js`

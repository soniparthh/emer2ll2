# LegalLens — Changes Made This Session (after your GitHub upload)

If you can't push to GitHub, a new pod won't have these. Re-apply from this file.

## A. Environment / run setup (not app source)

1. `cd /app/backend && yarn install` (+ `cd /app/frontend && yarn install`)
2. Create `/app/backend/.env` (gitignored) from `/app/backend/.env.example` with REAL creds.
3. Create `/etc/supervisor/conf.d/legallens_backend.conf` (default supervisor runs Python uvicorn,
   wrong for this Node app). Then: `sudo supervisorctl stop backend; sudo supervisorctl reread;
sudo supervisorctl update; sudo supervisorctl restart legallens_backend frontend`.
   > > > All of the above is automated by: bash /app/scripts/dev_setup.sh

## B. App code changes (the actual pending work)

### Item 1 — Course Edit Before Publish

NO CHANGES. Already fully implemented in the "Auto-generated changes" commit.
(Backend `updateCourse` locks title/desc when published + `POST /instructor/upload-thumbnail`;
frontend `LL.editCourse` modal.) Left untouched.

### Item 2 — In-panel PDF viewer (wired existing LL.viewer(), utility itself untouched)

FILE: frontend/public/js/pages/library.js (user Library book page, in LL.pages.book)

- OLD:
  ${b.file_url ? `<a class="btn btn-gold" href="${LL.esc(b.file_url)}" target="\_blank"><i data-lucide="book-open"></i>Read / Download</a>`:`<button class="btn btn-ghost" disabled>Reader unavailable</button>`}
- NEW:
  ${b.file_url ? `<button class="btn btn-gold" onclick="LL.viewer('${LL.esc(b.file_url)}','${LL.esc(b.title)}','pdf')" data-testid="book-read-viewer"><i data-lucide="book-open"></i>Read</button><a class="btn btn-ghost" href="${LL.esc(b.file_url)}" target="\_blank"><i data-lucide="download"></i>Download</a>`:`<button class="btn btn-ghost" disabled>Reader unavailable</button>`}

FILE: frontend/public/js/pages/admin.js (Admin Library tab book card, in adminLegalLearn)

- OLD:
  <div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-ghost btn-sm" onclick="LL.admin.editBook(${i})">Edit</button>
- NEW:
  <div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-ghost btn-sm" onclick="LL.admin.viewBook(${i})" data-testid="admin-book-read"><i data-lucide="book-open"></i>Read</button><button class="btn btn-ghost btn-sm" onclick="LL.admin.editBook(${i})">Edit</button>

### Item 3 — CSV Export (wired existing LL.exportCSV(), utility itself untouched)

FILE: frontend/public/js/pages/admin.js

1. Near top, after `LL.pages = LL.pages || {};` add:
   LL.\_exp = LL.\_exp || {};
2. adminUsers load(): after `...).users; } catch (e) {}` add: LL.\_exp.users = users;
   In the Users filter row, before its closing </div>, add:
   <button class="btn btn-ghost" onclick="LL.admin.exportUsers()" data-testid="export-users-csv"><i data-lucide="download"></i>Export CSV</button>
3. adminVerifications load(): after `...).verifications; } catch (e) {}` add: LL.\_exp.verifs = list;
   Wrap filterBar + add export button:
   <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
     ${filterBar(['pending','under_review','approved','rejected','resubmission_required'], st, load)}
     <button class="btn btn-ghost" onclick="LL.admin.exportVerifs()" data-testid="export-verifications-csv"><i data-lucide="download"></i>Export CSV</button>
   </div>
4. adminAudit load(): after `...).audit; } catch (e) {}` add: LL.\_exp.audit = rows;
   Wrap the audit-filter <select> row in a flex div and add:
   <button class="btn btn-ghost" onclick="LL.admin.exportAudit()" data-testid="export-audit-csv"><i data-lucide="download"></i>Export CSV</button>
5. Inside `LL.admin = {` add these methods:
   viewBook(i){ const b=(LL.state.\_books||[])[i]; if(!b)return; if(!b.file_url){LL.toast('No PDF available for this book','err');return;} LL.viewer(b.file_url,b.title,'pdf'); },
   exportUsers(){ const rows=(LL.\_exp.users||[]).map(u=>({Name:u.full_name,Email:u.email,Username:u.username||'',Identity:LL.identityLabel(u.identity),Verification:u.verification_status||'',Status:u.is_banned?'Banned':'Active',Instructor:(u.is_instructor&&u.instructor_status==='approved')?'Yes':'No',Joined:new Date(u.created_at).toLocaleDateString()})); LL.exportCSV('legallens-users.csv',rows); },
   exportVerifs(){ const rows=(LL.\_exp.verifs||[]).map(v=>{const p=v.profiles||{};return{Applicant:p.full_name,Email:p.email,Identity:LL.identityLabel(p.identity),Status:v.status,Updated:new Date(v.updated_at).toLocaleDateString()};}); LL.exportCSV('legallens-verifications.csv',rows); },
   exportAudit(){ const rows=(LL.\_exp.audit||[]).map(r=>({Admin:r.actor_name,Action:actionLabel(r.action),Target:(r.detail&&(r.detail.name||r.detail.title))||'',When:new Date(r.created_at).toLocaleString()})); LL.exportCSV('legallens-audit-log.csv',rows); },

## C. New files created this session

- /app/scripts/dev_setup.sh (one-command bring-up)
- /app/backend/.env.example (creds template)
- /app/frontend/.env.example (PORT only)
- /app/memory/PRD.md, /app/memory/test_credentials.md, this file

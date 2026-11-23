# LegalLens — ONE-PASTE RECOVERY NOTE (2026-09-06)

Everything needed to bring this project back on a fresh pod WITHOUT GitHub.
Order: (A) run setup → (B) paste .env creds → (C) re-apply the 4 code edits → restart → smoke+e2e.

================================================================
## A. ENV / RUN SETUP
================================================================

### A1. /app/scripts/dev_setup.sh  (create, then `bash /app/scripts/dev_setup.sh`)
```bash
#!/usr/bin/env bash
# LegalLens quick bring-up for a fresh pod / new environment id.
# Run:  bash /app/scripts/dev_setup.sh
set -e

echo "[1/6] Backend deps (node_modules is gitignored, missing after a fresh pull)..."
cd /app/backend && yarn install --silent

echo "[2/6] Frontend deps..."
cd /app/frontend && yarn install --silent

echo "[3/6] Ensuring /app/backend/.env exists (gitignored -> never in a pull)..."
if [ ! -f /app/backend/.env ]; then
  printf 'PORT=8001\nSUPABASE_URL=\nSUPABASE_ANON_KEY=\nSUPABASE_SERVICE_ROLE_KEY=\nGEMINI_API_KEY=\n' > /app/backend/.env
  echo "    -> Created template .env. FILL IN Supabase creds before Supabase features work."
fi

echo "[4/6] Installing Node backend supervisor program (default one runs Python uvicorn - wrong for Node)..."
cat > /etc/supervisor/conf.d/legallens_backend.conf <<'CONF'
[program:legallens_backend]
command=node server.js
directory=/app/backend
autostart=true
autorestart=true
startretries=3
stderr_logfile=/var/log/supervisor/legallens_backend.err.log
stdout_logfile=/var/log/supervisor/legallens_backend.out.log
stopasgroup=true
killasgroup=true
CONF

echo "[5/6] Reloading supervisor..."
sudo supervisorctl stop backend 2>/dev/null || true
sudo supervisorctl reread
sudo supervisorctl update
sudo supervisorctl restart legallens_backend frontend

echo "[6/6] Health check..."
sleep 2
curl -s localhost:8001/api/v1/health && echo
echo "Done. Frontend :3000  |  Backend :8001 (/api/v1)"
```

================================================================
## B. /app/backend/.env  (paste REAL creds — gitignored, never in a pull)
================================================================
```
SUPABASE_URL=<your Supabase project URL>
SUPABASE_ANON_KEY=<Supabase publishable key>
SUPABASE_SERVICE_ROLE_KEY=<Supabase secret key>
DATABASE_URL=<Supabase Postgres connection string>
GEMINI_API_KEY=<Google AI Studio key>
PORT=8001
```
(%25 = URL-encoded literal % in the password. Leave as-is.)

Test logins — all password `Passw0rd!23`:
admin@legallens.dev (SuperAdmin) · aarav.student@legallens.dev · vikram.adv@legallens.dev
· meera.adv@legallens.dev · contact@sharmalegal.dev · ria.public@legallens.dev

================================================================
## C. THE 4 CODE EDITS (Items 2 & 3) — apply exactly
These are the ONLY app-source changes. Utilities LL.viewer / LL.exportCSV
already exist in frontend/public/js/ui.js and are NOT modified.
================================================================

--------------------------------------------------------------
### FILE 1: frontend/public/js/pages/library.js
--------------------------------------------------------------
In `LL.pages.book` (the book detail page), REPLACE:

OLD:
        ${b.file_url ? `<a class="btn btn-gold" href="${LL.esc(b.file_url)}" target="_blank"><i data-lucide="book-open"></i>Read / Download</a>` : `<button class="btn btn-ghost" disabled>Reader unavailable</button>`}

NEW:
        ${b.file_url ? `<button class="btn btn-gold" onclick="LL.viewer('${LL.esc(b.file_url)}','${LL.esc(b.title)}','pdf')" data-testid="book-read-viewer"><i data-lucide="book-open"></i>Read</button><a class="btn btn-ghost" href="${LL.esc(b.file_url)}" target="_blank"><i data-lucide="download"></i>Download</a>` : `<button class="btn btn-ghost" disabled>Reader unavailable</button>`}

--------------------------------------------------------------
### FILE 2: frontend/public/js/pages/admin.js  (4 edits)
--------------------------------------------------------------

EDIT 2a — near top, add the export cache namespace.
OLD:
LL.pages = LL.pages || {};

NEW:
LL.pages = LL.pages || {};
LL._exp = LL._exp || {};

----

EDIT 2b — Users tab: cache rows + add Export button.
In `adminUsers` load(), OLD:
    try { users = (await LL.get('/admin/users?' + qs)).users; } catch (e) {}
    const body = LL.$('#users-body');
NEW:
    try { users = (await LL.get('/admin/users?' + qs)).users; } catch (e) {}
    LL._exp.users = users;
    const body = LL.$('#users-body');

And in the Users filter row, OLD:
      <select class="select" id="u-status" style="max-width:160px"><option value="">All statuses</option><option value="active">Active</option><option value="banned">Banned</option></select>
    </div>
NEW:
      <select class="select" id="u-status" style="max-width:160px"><option value="">All statuses</option><option value="active">Active</option><option value="banned">Banned</option></select>
      <button class="btn btn-ghost" onclick="LL.admin.exportUsers()" data-testid="export-users-csv"><i data-lucide="download"></i>Export CSV</button>
    </div>

----

EDIT 2c — Verifications tab: cache rows + wrap filterBar with Export button.
In `adminVerifications` load(), OLD:
    try { list = (await LL.get('/admin/verifications' + (st.status ? '?status=' + st.status : ''))).verifications; } catch (e) {}
    const body = LL.$('#verif-body');
NEW:
    try { list = (await LL.get('/admin/verifications' + (st.status ? '?status=' + st.status : ''))).verifications; } catch (e) {}
    LL._exp.verifs = list;
    const body = LL.$('#verif-body');

And the shell block, OLD:
  LL.adminShell('verifications', `
    ${filterBar(['pending', 'under_review', 'approved', 'rejected', 'resubmission_required'], st, load)}
    ${tableWrap(['Applicant', 'Identity', 'Status', 'Updated', ''], 'verif-body')}`, 'Verification Requests');
NEW:
  LL.adminShell('verifications', `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      ${filterBar(['pending', 'under_review', 'approved', 'rejected', 'resubmission_required'], st, load)}
      <button class="btn btn-ghost" onclick="LL.admin.exportVerifs()" data-testid="export-verifications-csv"><i data-lucide="download"></i>Export CSV</button>
    </div>
    ${tableWrap(['Applicant', 'Identity', 'Status', 'Updated', ''], 'verif-body')}`, 'Verification Requests');

----

EDIT 2d — Audit tab: cache rows + Export button in filter row.
In `adminAudit` load(), OLD:
    try { rows = (await LL.get('/admin/audit' + (st.action ? '?action=' + st.action : ''))).audit; } catch (e) {}
    LL.$('#audit-body').innerHTML
NEW:
    try { rows = (await LL.get('/admin/audit' + (st.action ? '?action=' + st.action : ''))).audit; } catch (e) {}
    LL._exp.audit = rows;
    LL.$('#audit-body').innerHTML

And the filter row, OLD:
    <div style="margin-bottom:16px"><select class="select" id="audit-filter" style="max-width:260px">
      <option value="">All actions</option>${['verification_review', 'instructor_review', 'ban_user', 'unban_user', 'remove_instructor', 'archive_course', 'delete_course', 'library_add_book', 'library_update_book', 'library_delete_book'].map((a) => `<option value="${a}">${actionLabel(a)}</option>`).join('')}
    </select></div>
NEW:
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px"><select class="select" id="audit-filter" style="max-width:260px">
      <option value="">All actions</option>${['verification_review', 'instructor_review', 'ban_user', 'unban_user', 'remove_instructor', 'archive_course', 'delete_course', 'library_add_book', 'library_update_book', 'library_delete_book'].map((a) => `<option value="${a}">${actionLabel(a)}</option>`).join('')}
    </select><button class="btn btn-ghost" onclick="LL.admin.exportAudit()" data-testid="export-audit-csv"><i data-lucide="download"></i>Export CSV</button></div>

----

EDIT 2e — Admin Library book card: add Read button before Edit.
OLD:
<div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-ghost btn-sm" onclick="LL.admin.editBook(${i})">Edit</button>
NEW:
<div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-ghost btn-sm" onclick="LL.admin.viewBook(${i})" data-testid="admin-book-read"><i data-lucide="book-open"></i>Read</button><button class="btn btn-ghost btn-sm" onclick="LL.admin.editBook(${i})">Edit</button>

----

EDIT 2f — add the 4 methods at the top of the `LL.admin = {` object.
OLD:
// ---------- admin action helpers ----------
LL.admin = {
  async ban(id, banned) {
NEW:
// ---------- admin action helpers ----------
LL.admin = {
  viewBook(i) { const b = (LL.state._books || [])[i]; if (!b) return; if (!b.file_url) { LL.toast('No PDF available for this book', 'err'); return; } LL.viewer(b.file_url, b.title, 'pdf'); },
  exportUsers() { const rows = (LL._exp.users || []).map((u) => ({ Name: u.full_name, Email: u.email, Username: u.username || '', Identity: LL.identityLabel(u.identity), Verification: u.verification_status || '', Status: u.is_banned ? 'Banned' : 'Active', Instructor: (u.is_instructor && u.instructor_status === 'approved') ? 'Yes' : 'No', Joined: new Date(u.created_at).toLocaleDateString() })); LL.exportCSV('legallens-users.csv', rows); },
  exportVerifs() { const rows = (LL._exp.verifs || []).map((v) => { const p = v.profiles || {}; return { Applicant: p.full_name, Email: p.email, Identity: LL.identityLabel(p.identity), Status: v.status, Updated: new Date(v.updated_at).toLocaleDateString() }; }); LL.exportCSV('legallens-verifications.csv', rows); },
  exportAudit() { const rows = (LL._exp.audit || []).map((r) => ({ Admin: r.actor_name, Action: actionLabel(r.action), Target: (r.detail && (r.detail.name || r.detail.title)) || '', When: new Date(r.created_at).toLocaleString() })); LL.exportCSV('legallens-audit-log.csv', rows); },
  async ban(id, banned) {

================================================================
## D. AFTER APPLYING
================================================================
1. `sudo supervisorctl restart legallens_backend frontend`
2. Smoke check: `curl -s localhost:8001/api/v1/health`  → expect status success.
3. Login admin@legallens.dev / Passw0rd!23 → redirect to #/admin.
4. e2e the 3 items:
   - Item 1 (already in source): Instructor Studio → edit a PUBLISHED course → title/desc locked, other fields save.
   - Item 2: #/admin/legallearn → Library tab → each book card shows a "Read" button (opens in-panel viewer). Same on user Library book page.
   - Item 3: #/admin/users, /verifications, /audit → each has an "Export CSV" button that downloads a file.

Note: Item 1 (course-edit-before-publish) needs NO edits — it is already in
backend/controllers/instructorController.js (updateCourse locks title/desc when
published + uploadThumbnail) and frontend/public/js/pages/instructor.js (LL.editCourse).

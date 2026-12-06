var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};
LL._exp = LL._exp || {};

// ---------- Admin shell (distinct gold/dark chrome) ----------
LL.adminShell = function (active, content, title) {
  const link = (route, icon, label, badge) => `<div class="side-link ${active === route ? 'active' : ''}" onclick="LL.go('#/admin${route ? '/' + route : ''}')">
    <i data-lucide="${icon}"></i><span style="flex:1">${label}</span>${badge ? `<span class="badge badge-pending" style="padding:2px 8px">${badge}</span>` : ''}</div>`;
  LL.render(`<div class="shell admin-shell">
    <aside class="side" style="background:linear-gradient(180deg,#0d0b06,#080905)">
      <a class="brand" href="#/admin"><span style="width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--gold-soft);border:1px solid var(--line)"><i data-lucide="shield" style="width:18px;height:18px;color:var(--gold-bright)"></i></span>Super<b>Admin</b></a>
      <div class="side-group">Control</div>
      ${link('', 'layout-dashboard', 'Dashboard')}
      ${link('users', 'users', 'Users')}
      ${link('verifications', 'badge-check', 'Verification Requests')}
      ${link('instructors', 'presentation', 'Instructor Applications')}
      ${link('banned', 'ban', 'Banned Profiles')}
      <div class="side-group">Modules</div>
      ${link('legallearn', 'graduation-cap', 'LegalLearn')}
      ${link('legaleyes', 'newspaper', 'LegalEyes')}
      ${link('legalconnect', 'users-round', 'LegalConnect')}
      ${link('legaldesk', 'scale', 'LegalDesk')}
      <div class="side-group">System</div>
      ${link('audit', 'scroll-text', 'Audit Log')}
      <div style="margin-top:auto">
        ${link('exit', 'log-in', 'User View')}
        <div class="side-link" onclick="LL.logout()"><i data-lucide="log-out"></i>Log out</div>
      </div>
    </aside>
    <main class="main">
      <div class="topbar"><div><h1>${title}</h1></div>
        <div style="display:flex;align-items:center;gap:12px"><span class="pill"><i data-lucide="shield-check" style="width:13px;height:13px"></i>Administrator</span>${LL.avatarFor(LL.state.profile)}</div>
      </div>
      ${content}
    </main>
  </div>`);
};

LL.pages.admin = async function (sub) {
  await LL.loadMe();
  if (!LL.state.profile || !LL.state.profile.is_superadmin) { LL.go('#/dashboard'); return; }
  const section = (sub && sub[0]) || '';
  const arg = sub && sub[1];
  if (section === 'exit') { LL.go('#/dashboard'); return; }
  const map = {
    '': adminOverview, 'users': adminUsers, 'verifications': adminVerifications,
    'instructors': adminInstructors, 'banned': adminBanned, 'legallearn': adminLegalLearn,
    'legaleyes': adminLegalEyes, 'legalconnect': adminLegalConnect, 'legaldesk': adminLegalDesk, 'audit': adminAudit, 'user': adminUserDetail,
  };
  (map[section] || adminOverview)(arg);
};

function actionLabel(a) {
  return { verification_review: 'Reviewed verification', instructor_review: 'Reviewed instructor application', ban_user: 'Banned user', unban_user: 'Unbanned user', bulk_ban_users: 'Bulk-banned users', bulk_unban_users: 'Bulk-unbanned users', remove_instructor: 'Removed instructor status', archive_course: 'Archived course', unarchive_course: 'Restored course', delete_course: 'Deleted course', bulk_archive_courses: 'Bulk-archived courses', bulk_delete_courses: 'Bulk-deleted courses', library_add_book: 'Added library book', library_update_book: 'Updated library book', library_delete_book: 'Deleted library book' }[a] || a;
}

async function adminOverview() {
  let d = { stats: {}, recent: [] };
  try { d = await LL.get('/admin/stats'); } catch (e) {}
  const s = d.stats;
  const card = (icon, val, label, color, route) => `<div class="card card-pad" style="cursor:${route ? 'pointer' : 'default'}" ${route ? `onclick="LL.go('#/admin/${route}')"` : ''}>
    <div class="mod-icon" style="width:42px;height:42px;background:${color}22;color:${color};margin:0 0 10px"><i data-lucide="${icon}" style="width:19px;height:19px"></i></div>
    <div style="font-family:var(--serif);font-size:30px;color:var(--gold-bright)">${val ?? 0}</div><div class="muted" style="font-size:13px">${label}</div></div>`;
  LL.adminShell('', `
    <div class="grid g4" style="margin-bottom:18px">
      ${card('users', s.users, 'Total Users', 'var(--connect)', 'users')}
      ${card('graduation-cap', s.courses, 'Total Courses', 'var(--learn)', 'legallearn')}
      ${card('briefcase', s.jobs, 'Total Jobs', 'var(--desk)')}
      ${card('badge-check', s.pending_verifications, 'Pending Verifications', 'var(--gold)', 'verifications')}
    </div>
    <div class="grid g4" style="margin-bottom:26px">
      ${card('presentation', s.pending_instructors, 'Pending Instructors', 'var(--connect)', 'instructors')}
      ${card('ban', s.banned, 'Banned Accounts', 'var(--eyes)', 'banned')}
      ${card('newspaper', s.articles, 'LegalEyes Articles', 'var(--eyes)')}
      ${card('users-round', s.posts, 'LegalConnect Posts', 'var(--connect)')}
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap">
      <h2 style="font-size:22px;margin:0">LegalDesk <span class="faint" style="font-size:13px;font-family:var(--sans)">usage counts only · chat and document content is private</span></h2>
      <button class="btn btn-ghost btn-sm" data-testid="admin-desk-reindex" onclick="LL.admin.reindexDesk(this)"><i data-lucide="refresh-cw"></i>Re-index knowledge</button>
    </div>
    <div class="grid g4" style="margin-bottom:26px" data-testid="admin-desk-stats">
      ${card('message-square-text', s.desk_chats, 'LegalDesk Chats', 'var(--desk)')}
      ${card('sparkles', s.desk_questions_today, `Questions today (${s.desk_active_users_today || 0} users)`, 'var(--desk)')}
      ${card('file-text', s.desk_documents, 'Uploaded Documents', 'var(--desk)')}
      ${card('database', s.desk_knowledge, 'Knowledge Chunks', 'var(--desk)')}
    </div>
    <h2 style="font-size:22px;margin-bottom:12px">Recent activity</h2>
    <div class="card card-pad">
      ${d.recent.length ? d.recent.map((r) => `<div class="kv"><span><b style="color:var(--ink)">${LL.esc(r.actor_name)}</b> · ${LL.esc(actionLabel(r.action))} ${r.detail && (r.detail.name || r.detail.title) ? `<span class="gold">${LL.esc(r.detail.name || r.detail.title)}</span>` : ''}</span><span class="faint" style="font-size:12px">${new Date(r.created_at).toLocaleString()}</span></div>`).join('') : '<div class="muted">No admin activity yet.</div>'}
    </div>`, 'Admin Dashboard');
}

LL._sel = { users: new Set(), courses: new Set() };
LL.uploadAsset = async function (type, file) {
  const fd = new FormData(); fd.append('type', type); fd.append('file', file);
  const r = await LL.post('/admin/library/upload', fd, true);
  return r.url;
};

function bulkBar(kind, actions) {
  return `<div id="bulk-bar-${kind}" class="card card-pad" style="display:none;position:sticky;top:8px;z-index:5;margin-bottom:12px;align-items:center;justify-content:space-between;flex-direction:row;gap:12px">
    <b><span id="bulk-count-${kind}">0</span> selected</b>
    <div style="display:flex;gap:8px">${actions}</div></div>`;
}
function refreshBulk(kind) {
  const n = LL._sel[kind].size;
  const bar = document.getElementById('bulk-bar-' + kind);
  if (bar) { bar.style.display = n ? 'flex' : 'none'; const c = document.getElementById('bulk-count-' + kind); if (c) c.textContent = n; }
}
function wireRowChecks(kind, bodyId) {
  const body = document.getElementById(bodyId);
  if (!body) return;
  body.addEventListener('change', (e) => {
    const cb = e.target.closest('input[type=checkbox][data-id]');
    if (!cb) return;
    const id = cb.getAttribute('data-id');
    if (cb.checked) LL._sel[kind].add(id); else LL._sel[kind].delete(id);
    refreshBulk(kind);
  });
}

async function adminUsers() {
  LL._sel.users = new Set();
  const st = { search: '', identity: '', status: '' };
  const load = async () => {
    const qs = new URLSearchParams(st).toString();
    let users = [];
    try { users = (await LL.get('/admin/users?' + qs)).users; } catch (e) {}
    LL._exp.users = users;
    const body = LL.$('#users-body');
    if (body) {
      body.innerHTML = users.length ? users.map(userRow).join('') : `<tr><td colspan="6" class="muted" style="padding:20px;text-align:center">No users match</td></tr>`;
      LL.icons();
    }
    LL._sel.users = new Set(); refreshBulk('users');
  };
  LL.adminShell('users', `
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">
      <input class="input" id="u-search" placeholder="Search name, email, username..." style="flex:1;min-width:220px">
      <select class="select" id="u-identity" style="max-width:200px"><option value="">All identities</option><option value="general_public">General Public</option><option value="law_student">Law Student</option><option value="lawyer">Lawyer</option><option value="organization">Law Firm / Org</option></select>
      <select class="select" id="u-status" style="max-width:160px"><option value="">All statuses</option><option value="active">Active</option><option value="banned">Banned</option></select>
      <button class="btn btn-ghost" onclick="LL.admin.exportUsers()" data-testid="export-users-csv"><i data-lucide="download"></i>Export CSV</button>
    </div>
    ${bulkBar('users', `<button class="btn btn-sm" style="background:#D14343;color:#fff" onclick="LL.admin.bulkBan(true)">Ban selected</button><button class="btn btn-green btn-sm" onclick="LL.admin.bulkBan(false)">Unban selected</button>`)}
    ${tableWrap(['', 'User', 'Identity', 'Verification', 'Status', 'Joined'], 'users-body')}
  `, 'Users');
  wireRowChecks('users', 'users-body');
  LL.$('#u-search').addEventListener('input', (e) => { st.search = e.target.value; load(); });
  LL.$('#u-identity').addEventListener('change', (e) => { st.identity = e.target.value; load(); });
  LL.$('#u-status').addEventListener('change', (e) => { st.status = e.target.value; load(); });
  load();
}
function tableWrap(cols, bodyId) {
  return `<div class="card" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">
    <thead><tr>${cols.map((c) => `<th style="text-align:left;padding:14px 16px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--ink-faint);border-bottom:1px solid var(--line-soft)">${c}</th>`).join('')}</tr></thead>
    <tbody id="${bodyId}"><tr><td colspan="${cols.length}" style="padding:20px;text-align:center"><div class="spinner" style="margin:10px auto"></div></td></tr></tbody></table></div>`;
}
function idBadge(id) { return `<span class="badge badge-gray">${LL.identityLabel(id)}</span>`; }
function verifBadge(s) {
  if (!s) return '<span class="faint">—</span>';
  const m = { approved: 'badge-verified', pending: 'badge-pending', under_review: 'badge-pending', rejected: 'badge-red', resubmission_required: 'badge-red', revoked: 'badge-red' };
  return `<span class="badge ${m[s] || 'badge-gray'}">${s.replace('_', ' ')}</span>`;
}
function userRow(u) {
  const cb = u.is_superadmin ? '' : `<input type="checkbox" data-id="${u.id}" onclick="event.stopPropagation()">`;
  return `<tr style="cursor:pointer" onclick="LL.go('#/admin/user/${u.id}')">
    <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${cb}</td>
    <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><b>${LL.esc(u.full_name)}</b>${u.is_superadmin ? ' <span class="pill" style="padding:1px 8px">Admin</span>' : ''}${u.is_instructor && u.instructor_status === 'approved' ? ' <span class="badge badge-green">Instructor</span>' : ''}<div class="faint" style="font-size:12px">${LL.esc(u.email)}</div></td>
    <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${idBadge(u.identity)}</td>
    <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${verifBadge(u.verification_status)}</td>
    <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${u.is_banned ? '<span class="badge badge-red">Banned</span>' : '<span class="badge badge-green">Active</span>'}</td>
    <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft);font-size:13px" class="muted">${new Date(u.created_at).toLocaleDateString()}</td></tr>`;
}

async function adminUserDetail(id) {
  let d;
  try { d = await LL.get('/admin/users/' + id); } catch (e) { LL.adminShell('users', `<div class="empty"><i data-lucide="alert-circle"></i><p>${LL.esc(e.message)}</p></div>`, 'User'); return; }
  const p = d.profile, det = d.details || {};
  const detRows = Object.entries(det).filter(([k]) => !['profile_id'].includes(k)).map(([k, v]) => `<div class="kv"><span>${k.replace(/_/g, ' ')}</span><b>${LL.esc(Array.isArray(v) ? v.join(', ') : (v ?? '—'))}</b></div>`).join('');
  LL.adminShell('users', `
    <a class="muted" onclick="LL.back()" style="cursor:pointer;font-size:14px"><i data-lucide="arrow-left" style="width:14px;height:14px;vertical-align:-1px"></i> Back to users</a>
    <div class="grid" style="grid-template-columns:1.4fr 1fr;gap:22px;margin-top:14px;align-items:start">
      <div class="card card-pad">
        <div style="display:flex;gap:16px;align-items:center;margin-bottom:16px">${LL.avatarFor(p).replace('avatar', 'avatar avatar-lg')}<div><h2 style="font-size:24px">${LL.esc(p.full_name)}</h2><span class="muted">@${LL.esc(p.username)} · ${LL.esc(p.email)}</span><div style="margin-top:6px">${idBadge(p.identity)} ${verifBadge(d.verification && d.verification.status)} ${p.is_banned ? '<span class="badge badge-red">Banned</span>' : '<span class="badge badge-green">Active</span>'}</div></div></div>
        ${p.bio ? `<p class="muted">${LL.esc(p.bio)}</p>` : ''}
        <h3 style="font-size:16px;margin:16px 0 6px">Profile details</h3>
        ${detRows || '<div class="muted">No extra details.</div>'}
        <h3 style="font-size:16px;margin:16px 0 6px">Activity (metadata only)</h3>
        <div class="kv"><span>Enrolled courses</span><b>${d.stats.enrolled}</b></div>
        <div class="kv"><span>Certificates</span><b>${d.stats.certificates}</b></div>
        <div class="kv"><span>Messages sent</span><b>${d.metadata.messages_sent} <span class="faint">(content private)</span></b></div>
        <div class="kv"><span>LegalDesk chats</span><b>${d.metadata.legaldesk_chats} <span class="faint">(content private)</span></b></div>
        <div class="kv"><span>LegalDesk documents</span><b>${d.metadata.legaldesk_documents || 0} <span class="faint">(content private)</span></b></div>
        <div class="kv"><span>Feed posts</span><b>${d.metadata.posts || 0}</b></div>
        <div class="kv"><span>Jobs posted</span><b>${d.metadata.jobs || 0}</b></div>
        ${d.courses.length ? `<h3 style="font-size:16px;margin:16px 0 6px">Instructor courses</h3>${d.courses.map((c) => `<div class="kv"><span>${LL.esc(c.title)} <span class="badge badge-gray">${c.status}</span></span><span style="display:flex;gap:8px"><button class="btn btn-ghost btn-sm" onclick="LL.admin.archiveCourse('${c.id}')">Archive</button><button class="btn btn-ghost btn-sm" style="color:#ef8f8f" onclick="LL.admin.deleteCourse('${c.id}')">Delete</button></span></div>`).join('')}` : ''}
      </div>
      <div class="card card-pad">
        <h3 style="font-size:16px;margin-bottom:12px">Admin actions</h3>
        ${p.is_superadmin ? '<p class="muted">This is a SuperAdmin account.</p>' : `
          ${p.is_banned
            ? `<button class="btn btn-green btn-block" style="margin-bottom:10px" onclick="LL.admin.ban('${p.id}',false)"><i data-lucide="user-check"></i>Unban account</button>`
            : `<button class="btn btn-block" style="margin-bottom:10px;background:#D14343;color:#fff" onclick="LL.admin.ban('${p.id}',true)"><i data-lucide="ban"></i>Ban account</button>`}
          ${p.is_instructor && p.instructor_status === 'approved' ? `<button class="btn btn-ghost btn-block" onclick="LL.admin.removeInstructor('${p.id}')"><i data-lucide="user-minus"></i>Remove as Instructor</button>` : ''}
          <p class="hint" style="margin-top:12px">Banning and removing instructor status are separate actions.</p>`}
        ${d.verification && ['pending', 'under_review'].includes(d.verification.status) ? `<hr style="border-color:var(--line-soft);margin:14px 0"><button class="btn btn-gold btn-block" onclick="LL.go('#/admin/verifications')">Review verification →</button>` : ''}
        ${d.verification && d.verification.status === 'approved' ? `<hr style="border-color:var(--line-soft);margin:14px 0"><button class="btn btn-block" style="background:#D14343;color:#fff" onclick="LL.admin.revoke('${d.verification.id}')"><i data-lucide="shield-off"></i>Revoke verification</button>` : ''}
      </div>
    </div>`, 'User Profile');
}

async function adminVerifications() {
  const st = { status: 'pending' };
  const load = async () => {
    let list = [];
    try { list = (await LL.get('/admin/verifications' + (st.status ? '?status=' + st.status : ''))).verifications; } catch (e) {}
    LL._exp.verifs = list;
    const body = LL.$('#verif-body');
    body.innerHTML = list.length ? list.map((v) => {
      const p = v.profiles || {};
      return `<tr><td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><b>${LL.esc(p.full_name)}</b><div class="faint" style="font-size:12px">${LL.esc(p.email)}</div></td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${idBadge(p.identity)}</td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${verifBadge(v.status)}</td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft);font-size:13px" class="muted">${new Date(v.updated_at).toLocaleDateString()}</td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><button class="btn btn-ghost btn-sm" onclick='LL.admin.verifDetail(${JSON.stringify(v).replace(/'/g, "&#39;")})'>Review</button></td></tr>`;
    }).join('') : `<tr><td colspan="5" class="muted" style="padding:20px;text-align:center">No requests</td></tr>`;
    LL.icons();
  };
  LL.adminShell('verifications', `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      ${filterBar(['pending', 'under_review', 'approved', 'rejected', 'resubmission_required'], st, load)}
      <button class="btn btn-ghost" onclick="LL.admin.exportVerifs()" data-testid="export-verifications-csv"><i data-lucide="download"></i>Export CSV</button>
    </div>
    ${tableWrap(['Applicant', 'Identity', 'Status', 'Updated', ''], 'verif-body')}`, 'Verification Requests');
  load();
}

async function adminInstructors() {
  const st = { status: 'pending' };
  const load = async () => {
    let list = [];
    try { list = (await LL.get('/admin/instructor-applications' + (st.status ? '?status=' + st.status : ''))).applications; } catch (e) {}
    const body = LL.$('#inst-body');
    body.innerHTML = list.length ? list.map((a) => {
      const p = a.profiles || {};
      return `<tr><td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><b>${LL.esc(p.full_name)}</b><div class="faint" style="font-size:12px">${LL.esc(p.email)}</div></td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${idBadge(p.identity)}</td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${verifBadge(a.status)}</td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft);font-size:13px" class="muted">${new Date(a.updated_at).toLocaleDateString()}</td>
        <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><button class="btn btn-ghost btn-sm" onclick='LL.admin.instDetail(${JSON.stringify(a).replace(/'/g, "&#39;")})'>Review</button></td></tr>`;
    }).join('') : `<tr><td colspan="5" class="muted" style="padding:20px;text-align:center">No applications</td></tr>`;
    LL.icons();
  };
  LL.adminShell('instructors', `
    ${filterBar(['pending', 'approved', 'rejected', 'resubmission_required'], st, load)}
    ${tableWrap(['Applicant', 'Identity', 'Status', 'Updated', ''], 'inst-body')}`, 'Instructor Applications');
  load();
}
function filterBar(statuses, st, load) {
  setTimeout(() => {
    document.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
      st.status = b.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach((x) => x.classList.remove('on')); b.classList.add('on');
      load();
    }));
  }, 0);
  return `<div class="chips" style="margin-bottom:16px">${statuses.map((s) => `<span class="chip ${s === st.status ? 'on' : ''}" data-filter="${s}">${s.replace('_', ' ')}</span>`).join('')}</div>`;
}

async function adminBanned() {
  let list = [];
  try { list = (await LL.get('/admin/users/banned')).users; } catch (e) {}
  LL.adminShell('banned', list.length ? `<div class="card" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">
    <thead><tr>${['User', 'Identity', 'Banned on', ''].map((c) => `<th style="text-align:left;padding:14px 16px;font-size:12px;text-transform:uppercase;color:var(--ink-faint);border-bottom:1px solid var(--line-soft)">${c}</th>`).join('')}</tr></thead>
    <tbody>${list.map((u) => `<tr><td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><b>${LL.esc(u.full_name)}</b><div class="faint" style="font-size:12px">${LL.esc(u.email)}</div></td>
      <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${idBadge(u.identity)}</td>
      <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft);font-size:13px" class="muted">${new Date(u.updated_at).toLocaleDateString()}</td>
      <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><button class="btn btn-green btn-sm" onclick="LL.admin.ban('${u.id}',false)">Unban</button></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><i data-lucide="user-check"></i><p>No banned accounts</p></div>`, 'Banned Profiles');
}

async function adminLegalLearn() {
  let courses = [];
  try { courses = (await LL.get('/admin/courses')).courses; } catch (e) {}
  let books = [];
  try { books = (await LL.get('/library/books')).books; } catch (e) {}
  LL.state._books = books;
  LL.adminShell('legallearn', `
    <div class="tabs"><div class="tab active" data-t="courses">Courses (${courses.length})</div><div class="tab" data-t="library">Library (${books.length})</div></div>
    <div data-p="courses">
      ${bulkBar('courses', `<button class="btn btn-ghost btn-sm" onclick="LL.admin.bulkCourses('archive')">Archive selected</button><button class="btn btn-sm" style="background:#D14343;color:#fff" onclick="LL.admin.bulkCourses('delete')">Delete selected</button>`)}
      <div class="card" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">
        <thead><tr>${['', 'Course', 'Instructor', 'Status', 'Students', ''].map((c) => `<th style="text-align:left;padding:14px 16px;font-size:12px;text-transform:uppercase;color:var(--ink-faint);border-bottom:1px solid var(--line-soft)">${c}</th>`).join('')}</tr></thead>
        <tbody id="courses-body">${courses.length ? courses.map((c) => `<tr><td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><input type="checkbox" data-id="${c.id}"></td>
          <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><b>${LL.esc(c.title)}</b></td>
          <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${LL.esc(c.instructor_name)}</td>
          <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)"><span class="badge ${c.status === 'published' ? 'badge-green' : c.status === 'archived' ? 'badge-red' : 'badge-gray'}">${c.status}</span></td>
          <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${c.student_count || 0}</td>
          <td style="padding:13px 16px;border-bottom:1px solid var(--line-soft)">${c.status === 'archived' ? `<button class="btn btn-green btn-sm" onclick="LL.admin.unarchiveCourse('${c.id}')">Unarchive</button>` : `<button class="btn btn-ghost btn-sm" onclick="LL.admin.archiveCourse('${c.id}')">Archive</button>`} <button class="btn btn-ghost btn-sm" style="color:#ef8f8f" onclick="LL.admin.deleteCourse('${c.id}')">Delete</button></td></tr>`).join('') : `<tr><td colspan="6" class="muted" style="padding:20px;text-align:center">No courses</td></tr>`}</tbody></table></div>
      <p class="hint" style="margin-top:10px">Select rows for bulk actions. Archive is reversible by the instructor. Delete is permanent.</p>
    </div>
    <div data-p="library" style="display:none">
      <button class="btn btn-gold btn-sm" style="margin-bottom:14px" onclick="LL.adminAddBook()"><i data-lucide="plus"></i>Add New Book</button>
      <div class="grid g4">${books.map((b, i) => `<div class="card"><img class="card-thumb" style="aspect-ratio:3/4" src="${LL.esc(b.cover_url || LL.ASSETS.authSide)}"><div class="card-pad"><b style="font-size:14px">${LL.esc(b.title)}</b><div class="muted" style="font-size:12px">${LL.esc(b.author || '')}</div><div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-ghost btn-sm" onclick="LL.admin.viewBook(${i})" data-testid="admin-book-read"><i data-lucide="book-open"></i>Read</button><button class="btn btn-ghost btn-sm" onclick="LL.admin.editBook(${i})">Edit</button><button class="btn btn-ghost btn-sm" style="color:#ef8f8f" onclick="LL.admin.deleteBook('${b.id}')">Delete</button></div></div></div>`).join('')}</div>
    </div>`, 'LegalLearn Management');
  LL._sel.courses = new Set(); wireRowChecks('courses', 'courses-body'); refreshBulk('courses');
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active')); t.classList.add('active');
    document.querySelectorAll('[data-p]').forEach((pn) => pn.style.display = pn.getAttribute('data-p') === t.getAttribute('data-t') ? 'block' : 'none');
  }));
}

function modulePlaceholder(active, title, icon, msg) {
  LL.adminShell(active, `<div class="empty"><i data-lucide="${icon}"></i><h3 style="margin:10px 0 6px">${title} module not yet available</h3><p>${msg}</p><p class="faint" style="margin-top:8px">Management tools will appear here once this module ships.</p></div>`, title);
}
function adminLegalEyes() { modulePlaceholder('legaleyes', 'LegalEyes', 'newspaper', 'Aggregated legal news & RSS source management is part of a later phase.'); }
function adminLegalConnect() { modulePlaceholder('legalconnect', 'LegalConnect', 'users-round', 'Feed posts and job-listing moderation are part of a later phase.'); }

// LegalDesk: usage counts only. Chat and document content is never available to SuperAdmin.
async function adminLegalDesk() {
  let s = {};
  try { s = (await LL.get('/admin/stats')).stats; } catch (e) { LL.toast(e.message, 'err'); }
  const card = (icon, val, label) => `<div class="card card-pad"><div class="mod-icon" style="width:42px;height:42px;background:rgba(139,92,246,.16);color:#B9A2FF;margin:0 0 10px"><i data-lucide="${icon}" style="width:19px;height:19px"></i></div>
    <div style="font-family:var(--serif);font-size:30px;color:var(--gold-bright)">${val ?? 0}</div><div class="muted" style="font-size:13px">${label}</div></div>`;
  LL.adminShell('legaldesk', `
    <div class="grid g4" style="margin-bottom:22px" data-testid="admin-legaldesk-stats">
      ${card('message-square-text', s.desk_chats, 'LegalDesk Chats')}
      ${card('sparkles', s.desk_questions_today, `Questions today (${s.desk_active_users_today || 0} users)`)}
      ${card('file-text', s.desk_documents, 'Uploaded Documents')}
      ${card('database', s.desk_knowledge, 'Knowledge Chunks')}
    </div>
    <div class="card card-pad" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:16px">
      <div><b>Platform knowledge</b><p class="muted" style="margin:4px 0 0;font-size:13.5px">Rebuild LawAdvisor's search data from published courses, lessons, library books and legal references. User chats and documents are not touched.</p></div>
      <button class="btn btn-gold btn-sm" data-testid="admin-legaldesk-reindex" onclick="LL.admin.reindexDesk(this)"><i data-lucide="refresh-cw"></i>Re-index knowledge</button>
    </div>
    <div class="card card-pad muted" style="font-size:13.5px"><i data-lucide="lock" style="width:15px;height:15px;vertical-align:-2px"></i> Privacy: SuperAdmin sees usage counts only. LegalDesk chat messages and uploaded documents are private to each user and cannot be opened here.</div>
  `, 'LegalDesk');
}

async function adminAudit() {
  const st = { action: '' };
  const load = async () => {
    let rows = [];
    try { rows = (await LL.get('/admin/audit' + (st.action ? '?action=' + st.action : ''))).audit; } catch (e) {}
    LL._exp.audit = rows;
    LL.$('#audit-body').innerHTML = rows.length ? rows.map((r) => `<tr>
      <td style="padding:12px 16px;border-bottom:1px solid var(--line-soft)"><b>${LL.esc(r.actor_name)}</b></td>
      <td style="padding:12px 16px;border-bottom:1px solid var(--line-soft)">${LL.esc(actionLabel(r.action))} ${r.detail && (r.detail.name || r.detail.title) ? `<span class="gold">${LL.esc(r.detail.name || r.detail.title)}</span>` : ''}</td>
      <td style="padding:12px 16px;border-bottom:1px solid var(--line-soft);font-size:13px" class="muted">${new Date(r.created_at).toLocaleString()}</td></tr>`).join('') : `<tr><td colspan="3" class="muted" style="padding:20px;text-align:center">No audit entries</td></tr>`;
  };
  LL.adminShell('audit', `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px"><select class="select" id="audit-filter" style="max-width:260px">
      <option value="">All actions</option>${['verification_review', 'instructor_review', 'ban_user', 'unban_user', 'remove_instructor', 'archive_course', 'delete_course', 'library_add_book', 'library_update_book', 'library_delete_book'].map((a) => `<option value="${a}">${actionLabel(a)}</option>`).join('')}
    </select><button class="btn btn-ghost" onclick="LL.admin.exportAudit()" data-testid="export-audit-csv"><i data-lucide="download"></i>Export CSV</button></div>
    ${tableWrap(['Admin', 'Action', 'When'], 'audit-body')}`, 'Audit Log');
  LL.$('#audit-filter').addEventListener('change', (e) => { st.action = e.target.value; load(); });
  load();
}

// ---------- admin action helpers ----------
LL.admin = {
  async reindexDesk(btn) {
    if (!confirm('Re-index LegalDesk knowledge from published courses, lessons, library books and legal references? This can take a minute.')) return;
    btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = 'Re-indexing…';
    try { const r = await LL.post('/admin/desk/reindex'); LL.toast(`Re-indexed: ${r.rows} chunks (${r.published_courses} published courses, ${r.books} books)`); LL.router(); }
    catch (e) { LL.toast(e.message, 'err'); btn.disabled = false; btn.innerHTML = old; }
  },
  viewBook(i) { const b = (LL.state._books || [])[i]; if (!b) return; if (!b.file_url) { LL.toast('No PDF available for this book', 'err'); return; } LL.viewer(b.file_url, b.title, 'pdf'); },
  exportUsers() { const rows = (LL._exp.users || []).map((u) => ({ Name: u.full_name, Email: u.email, Username: u.username || '', Identity: LL.identityLabel(u.identity), Verification: u.verification_status || '', Status: u.is_banned ? 'Banned' : 'Active', Instructor: (u.is_instructor && u.instructor_status === 'approved') ? 'Yes' : 'No', Joined: new Date(u.created_at).toLocaleDateString() })); LL.exportCSV('legallens-users.csv', rows); },
  exportVerifs() { const rows = (LL._exp.verifs || []).map((v) => { const p = v.profiles || {}; return { Applicant: p.full_name, Email: p.email, Identity: LL.identityLabel(p.identity), Status: v.status, Updated: new Date(v.updated_at).toLocaleDateString() }; }); LL.exportCSV('legallens-verifications.csv', rows); },
  exportAudit() { const rows = (LL._exp.audit || []).map((r) => ({ Admin: r.actor_name, Action: actionLabel(r.action), Target: (r.detail && (r.detail.name || r.detail.title)) || '', When: new Date(r.created_at).toLocaleString() })); LL.exportCSV('legallens-audit-log.csv', rows); },
  async ban(id, banned) {
    if (banned && !confirm('Ban this account? They will be unable to log in.')) return;
    try { await LL.post('/admin/users/ban', { user_id: id, banned }); LL.toast(banned ? 'User banned' : 'User unbanned'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async bulkBan(banned) {
    const ids = [...LL._sel.users];
    if (!ids.length) { LL.toast('Select users first', 'err'); return; }
    if (!confirm(`${banned ? 'Ban' : 'Unban'} ${ids.length} selected account(s)?`)) return;
    try { const r = await LL.post('/admin/users/bulk-ban', { user_ids: ids, banned }); LL.toast(r ? `${r.affected} updated` : 'Done'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async bulkCourses(action) {
    const ids = [...LL._sel.courses];
    if (!ids.length) { LL.toast('Select courses first', 'err'); return; }
    const msg = action === 'delete' ? `PERMANENTLY delete ${ids.length} course(s)? This cannot be undone.` : `Archive ${ids.length} course(s)? Instructors can republish later.`;
    if (!confirm(msg)) return;
    try { const r = await LL.post('/admin/courses/bulk', { course_ids: ids, action }); LL.toast(`${r.affected} course(s) ${action === 'delete' ? 'deleted' : 'archived'}`); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async removeInstructor(id) {
    if (!confirm('Remove approved instructor status for this user? (This does NOT ban them.)')) return;
    try { await LL.post('/admin/users/remove-instructor', { user_id: id }); LL.toast('Instructor status removed'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async archiveCourse(id) {
    if (!confirm('Archive this course? The instructor can republish it later.')) return;
    try { await LL.post(`/admin/courses/${id}/archive`, {}); LL.toast('Course archived'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async unarchiveCourse(id) {
    if (!confirm('Unarchive this course? It will return to Draft so the instructor can republish it.')) return;
    try { await LL.post(`/admin/courses/${id}/unarchive`, {}); LL.toast('Course restored to Draft'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async deleteCourse(id) {
    if (!confirm('PERMANENTLY delete this course and all its lessons/quizzes? This cannot be undone.')) return;
    try { await LL.del('/admin/courses/' + id); LL.toast('Course deleted'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  async deleteBook(id) {
    if (!confirm('Delete this book?')) return;
    try { await LL.del('/library/books/' + id); LL.toast('Book deleted'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  editBook(i) {
    const b = (LL.state._books || [])[i]; if (!b) return;
    LL.modal('Edit Book', `
      <div class="field"><label>Title</label><input class="input" id="eb-title" value="${LL.esc(b.title)}"></div>
      <div class="field"><label>Author</label><input class="input" id="eb-author" value="${LL.esc(b.author || '')}"></div>
      <div class="field"><label>Cover Image — upload new <span class="faint">(optional)</span></label><input class="input" type="file" id="eb-cover" accept="image/*"></div>
      <div class="field"><label>…or Cover Image URL</label><input class="input" id="eb-cover-url" value="${LL.esc(b.cover_url || '')}" placeholder="https://..."></div>
      <div class="field"><label>Book PDF — upload new <span class="faint">(optional)</span></label><input class="input" type="file" id="eb-file" accept="application/pdf"></div>
      <div class="field"><label>…or Book PDF URL</label><input class="input" id="eb-file-url" value="${LL.esc(b.file_url || '')}" placeholder="https://..."></div>
      <div class="field"><label>Description</label><textarea class="input" id="eb-desc">${LL.esc(b.description || '')}</textarea></div>
      <button class="btn btn-gold btn-block" id="eb-save">Save changes</button>`, (root, close) => {
      LL.$('#eb-save', root).addEventListener('click', async () => {
        const btn = LL.$('#eb-save', root); btn.disabled = true; btn.textContent = 'Saving...';
        try {
          const payload = { title: LL.$('#eb-title').value, author: LL.$('#eb-author').value, description: LL.$('#eb-desc').value };
          const cf = LL.$('#eb-cover').files[0]; const ff = LL.$('#eb-file').files[0];
          payload.cover_url = cf ? await LL.uploadAsset('cover', cf) : (LL.$('#eb-cover-url').value.trim() || null);
          payload.file_url = ff ? await LL.uploadAsset('book', ff) : (LL.$('#eb-file-url').value.trim() || null);
          await LL.put('/library/books/' + b.id, payload); LL.toast('Book updated'); close(); LL.router();
        } catch (e) { LL.toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Save changes'; }
      });
    });
  },
  async revoke(vid) {
    LL.admin._review(vid, 'revoked', 'Revoke this approved verification? The user keeps normal access but loses the verified badge.');
  },
  async _review(vid, to_status, confirmMsg, note) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    try { await LL.post('/verification/review', { verification_id: vid, to_status, note: note || null }); LL.toast('Verification updated'); LL.closeModal(); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  verifDetail(v) {
    const p = v.profiles || {};
    const sd = v.submitted_data || {};
    LL._previewUrl = v.document_url || null;
    const actions = ['pending', 'under_review'].includes(v.status)
      ? `<button class="btn btn-green" onclick="LL.admin._review('${v.id}','approved')">Approve</button>
         <button class="btn btn-ghost" onclick="LL.admin._review('${v.id}','under_review')">Mark Under Review</button>
         <button class="btn btn-ghost" onclick="LL.admin._review('${v.id}','resubmission_required')">Request Resubmission</button>
         <button class="btn btn-ghost" style="color:#ef8f8f" onclick="LL.admin._review('${v.id}','rejected')">Reject</button>`
      : v.status === 'approved' ? `<button class="btn" style="background:#D14343;color:#fff" onclick="LL.admin._review('${v.id}','revoked','Revoke this verification?')">Revoke</button>`
        : '<p class="muted">No actions for this status.</p>';
    LL.modal('Verification — ' + p.full_name, `
      <div class="kv"><span>Applicant</span><b>${LL.esc(p.full_name)}</b></div>
      <div class="kv"><span>Identity</span><b>${LL.identityLabel(p.identity)}</b></div>
      <div class="kv"><span>Email</span><b>${LL.esc(p.email)}</b></div>
      <div class="kv"><span>Status</span><b>${verifBadge(v.status)}</b></div>
      <h4 style="margin:16px 0 8px">Submitted details</h4>
      ${Object.keys(sd).length ? Object.entries(sd).map(([k, val]) => `<div class="kv"><span>${k}</span><b>${LL.esc(val)}</b></div>`).join('') : '<p class="muted">No additional fields submitted.</p>'}
      ${v.document_url ? `<div style="margin-top:14px;display:flex;gap:8px"><button class="btn btn-ghost btn-sm" onclick="LL.viewer(LL._previewUrl,'Verification document')" data-testid="verif-doc-preview"><i data-lucide="eye"></i>Preview document</button><a class="btn btn-ghost btn-sm" href="${LL.esc(v.document_url)}" target="_blank" data-testid="verif-doc-link"><i data-lucide="download"></i>Download</a></div>` : '<p class="hint" style="margin-top:8px">No supporting document was attached to this submission.</p>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px">${actions}</div>`);
  },
  async _instReview(aid, decision, confirmMsg) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    try { await LL.post('/instructor/review', { application_id: aid, decision }); LL.toast('Application updated'); LL.closeModal(); LL.router(); } catch (e) { LL.toast(e.message, 'err'); }
  },
  instDetail(a) {
    const p = a.profiles || {};
    const actions = ['pending', 'under_review'].includes(a.status)
      ? `<button class="btn btn-green" onclick="LL.admin._instReview('${a.id}','approve')">Approve</button>
         <button class="btn btn-ghost" onclick="LL.admin._instReview('${a.id}','resubmission')">Request Resubmission</button>
         <button class="btn btn-ghost" style="color:#ef8f8f" onclick="LL.admin._instReview('${a.id}','reject')">Reject</button>`
      : '<p class="muted">No actions for this status.</p>';
    LL.modal('Instructor Application — ' + p.full_name, `
      <div class="kv"><span>Applicant</span><b>${LL.esc(p.full_name)}</b></div>
      <div class="kv"><span>Identity</span><b>${LL.identityLabel(p.identity)}</b></div>
      <div class="kv"><span>Status</span><b>${verifBadge(a.status)}</b></div>
      <h4 style="margin:16px 0 8px">Description</h4>
      <p class="muted" style="white-space:pre-wrap">${LL.esc(a.description)}</p>
      <div style="margin-top:14px">${a.resume_url ? `<a class="btn btn-ghost btn-sm" href="${LL.esc(a.resume_url)}" target="_blank"><i data-lucide="file-text"></i>View / download résumé</a>` : '<span class="muted">No résumé uploaded.</span>'}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px">${actions}</div>`);
  },
};

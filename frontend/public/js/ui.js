var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.$ = (s, r = document) => r.querySelector(s);
LL.app = () => document.getElementById('app');
LL.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
LL.icons = () => { try { window.lucide.createIcons(); } catch (e) {} };
LL.go = (hash) => { location.hash = hash; };
LL.back = () => { if (window.history.length > 1) window.history.back(); else LL.go('#/dashboard'); };

LL.render = (html) => { LL.app().innerHTML = html; LL.icons(); window.scrollTo(0, 0); };

LL.toast = function (msg, type = 'ok') {
  const root = document.getElementById('toast-root');
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'err' ? 'err' : 'ok');
  t.innerHTML = `<i data-lucide="${type === 'err' ? 'alert-circle' : 'check-circle-2'}"></i><div>${LL.esc(msg)}</div>`;
  root.appendChild(t);
  LL.icons();
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(30px)'; setTimeout(() => t.remove(), 300); }, 3200);
};

LL.modal = function (title, bodyHtml, onMount) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-overlay"><div class="modal">
    <div class="modal-head"><h3>${LL.esc(title)}</h3><div class="icon-btn" data-close><i data-lucide="x"></i></div></div>
    <div class="modal-body">${bodyHtml}</div></div></div>`;
  LL.icons();
  const overlay = LL.$('.modal-overlay', root);
  const close = () => { root.innerHTML = ''; };
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  LL.$('[data-close]', root).addEventListener('click', close);
  LL.closeModal = close;
  if (onMount) onMount(root, close);
};
LL.closeModal = () => { document.getElementById('modal-root').innerHTML = ''; };

LL.loading = () => LL.render(`<div class="spinner"></div>`);

LL.stars = (n) => {
  let h = '<span class="stars">';
  for (let i = 1; i <= 5; i++) h += `<i data-lucide="star" style="fill:${i <= Math.round(n) ? 'var(--gold)' : 'none'}"></i>`;
  return h + '</span>';
};

LL.avatarFor = (p) => p && p.avatar_url
  ? `<img class="avatar" src="${LL.esc(p.avatar_url)}" alt="">`
  : `<div class="avatar" style="display:grid;place-items:center;color:var(--gold-bright);font-weight:700">${LL.esc((p && p.full_name || '?').charAt(0).toUpperCase())}</div>`;

// ---------- public navbar ----------
LL.navbar = function (active) {
  const authed = !!LL.token();
  return `<nav class="nav"><div class="container nav-in">
    <a class="brand" href="#/"><img class="mark" src="${LL.ASSETS.emblem}" alt="">Legal<b>Lens</b></a>
    <div class="nav-links hide-mobile">
      <a href="#/" class="${active === 'home' ? 'active' : ''}">Home</a>
      <a href="#modules">Modules</a>
      <a href="#about">About</a>
      <a href="#faq">FAQ</a>
    </div>
    <div class="nav-links">
      ${authed
        ? `<a href="#/dashboard" class="btn btn-gold btn-sm">Dashboard</a>`
        : `<a href="#/login">Log in</a><a href="#/register" class="btn btn-gold btn-sm">Get Started</a>`}
    </div>
  </div></nav>`;
};

// ---------- app shell with role-aware sidebar ----------
LL.shell = function (activeRoute, contentHtml, topbarHtml) {
  const p = LL.state.profile || {};
  const inst = LL.isInstructor();
  const link = (route, icon, label) => `<div class="side-link ${activeRoute === route ? 'active' : ''}" onclick="LL.go('#/${route}')"><i data-lucide="${icon}"></i>${label}</div>`;
  const showVerify = ['lawyer', 'organization'].includes(p.identity);
  LL.render(`<div class="shell">
    <aside class="side">
      <a class="brand" href="#/"><img class="mark" src="${LL.ASSETS.emblem}" alt="">Legal<b>Lens</b></a>
      <div class="side-group">Overview</div>
      ${link('dashboard', 'layout-dashboard', 'Dashboard')}
      <div class="side-group">LegalConnect</div>
      ${link('connect/feed', 'newspaper', 'Feed')}
      ${link('connect/directory', 'users', 'Directory')}
      ${link('connect/network', 'user-plus', 'My Network')}
      ${link('connect/jobs', 'briefcase', 'Jobs')}
      ${link('connect/messages', 'message-square', 'Messages')}
      <div class="side-group">LegalDesk</div>
      ${link('desk', 'scale', 'LawAdvisor')}
      <div class="side-group">LegalLearn</div>
      ${link('learn', 'graduation-cap', 'Courses')}
      ${link('my-learning', 'book-open-check', 'My Learning')}
      ${link('library', 'library', 'Library')}
      ${link('certificates', 'award', 'Certificates')}
      ${link('instructor', 'presentation', inst ? 'Instructor Studio' : 'Become Instructor')}
      <div class="side-group">Account</div>
      ${showVerify ? link('verification', 'badge-check', 'Verification') : ''}
      ${link('settings', 'settings', 'Settings')}
      ${p.is_superadmin ? `<div class="side-group">Administration</div>${link('admin', 'shield', 'SuperAdmin')}` : ''}
      <div style="margin-top:auto" class="side-link" onclick="LL.logout()"><i data-lucide="log-out"></i>Log out</div>
    </aside>
    <main class="main">
      <div class="topbar">
        <div style="display:flex;align-items:center;gap:14px">
          ${activeRoute !== 'dashboard' ? `<div class="icon-btn" onclick="LL.back()" title="Back" data-testid="back-btn"><i data-lucide="arrow-left"></i></div>` : ''}
          <div>${topbarHtml || ''}</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div class="icon-btn" onclick="LL.go('#/notifications')" title="Notifications"><i data-lucide="bell"></i>${LL.state.unread ? '<span class="dot"></span>' : ''}</div>
          <div onclick="LL.go('#/settings')" style="cursor:pointer">${LL.avatarFor(p)}</div>
        </div>
      </div>
      ${contentHtml}
    </main>
  </div>`);
};

LL.badgeVerify = function () {
  const v = LL.state.verification;
  if (!v || v.identity === 'general_public') return '';
  if (v.status === 'approved') return `<span class="badge badge-verified"><i data-lucide="badge-check" style="width:13px;height:13px"></i>Verified</span>`;
  return '';
};

LL.reveal = function () {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) e.target.classList.add('in'); }), { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
};

// In-panel PDF / image viewer
LL.viewer = function (url, title, type) {
  if (!url) { LL.toast('No file available', 'err'); return; }
  const isImg = type === 'image' || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
  const isPdf = type === 'pdf' || /\.pdf(\?|$)/i.test(url);
  const body = isImg
    ? `<img src="${LL.esc(url)}" style="width:100%;border-radius:10px">`
    : (isPdf
      ? `<iframe src="${LL.esc(url)}" style="width:100%;height:68vh;border:0;border-radius:10px"></iframe>`
      : `<iframe src="${LL.esc(url)}" style="width:100%;height:68vh;border:0;border-radius:10px"></iframe>`);
  LL.modal(title || 'Preview', body + `<a class="btn btn-ghost btn-sm" href="${LL.esc(url)}" target="_blank" style="margin-top:12px"><i data-lucide="external-link"></i>Open in new tab</a>`);
};

// Client-side CSV export
LL.exportCSV = function (filename, rows) {
  if (!rows || !rows.length) { LL.toast('Nothing to export', 'err'); return; }
  const cols = Object.keys(rows[0]);
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const csv = [cols.map(esc).join(',')].concat(rows.map((r) => cols.map((c) => esc(r[c])).join(','))).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename; a.click();
  LL.toast('CSV exported');
};

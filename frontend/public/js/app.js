var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};

const PUBLIC_ROUTES = ['', 'login', 'register', 'forgot-password', 'reset-password', 'verify'];

async function ensureProfile() {
  if (!LL.state.profile) {
    try { await LL.loadMe(); } catch (e) { LL.setToken(null); return null; }
  }
  return LL.state.profile;
}

LL.router = async function () {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, query] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const route = parts[0] || '';
  const arg = parts[1];
  const authed = !!LL.token();

  // public routes
  if (PUBLIC_ROUTES.includes(route)) {
    if (authed && ['login', 'register'].includes(route)) { location.hash = '#/dashboard'; return; }
    if (route === '') return LL.pages.landing();
    if (route === 'login') return LL.pages.login();
    if (route === 'register') return LL.pages.register();
    if (route === 'forgot-password') return LL.pages.forgot();
    if (route === 'reset-password') return LL.pages.reset(query);
    if (route === 'verify') return LL.pages.verify(arg, query);
  }

  // protected
  if (!authed) { location.hash = '#/login'; return; }
  LL.loading();
  const profile = await ensureProfile();
  if (!profile) { location.hash = '#/login'; return; }

  if (route === 'profile-setup') return LL.pages.profileSetup();
  if (!profile.profile_completed) { location.hash = '#/profile-setup'; return; }

  if (route === 'admin') {
    if (!profile.is_superadmin) { location.hash = '#/dashboard'; return; }
    return LL.pages.admin(parts.slice(1));
  }

  if (route === 'connect') {
    try { const n = await LL.get('/notifications'); LL.state.unread = n.unread; } catch (e) {}
    return LL.pages.connect(parts.slice(1));
  }

  if (route === 'desk') return LL.pages.desk(parts.slice(1));

  // update unread badge lazily
  try { const n = await LL.get('/notifications'); LL.state.unread = n.unread; } catch (e) {}

  const map = {
    'dashboard': () => LL.pages.dashboard(),
    'notifications': () => LL.pages.notifications(),
    'settings': () => LL.pages.settings(),
    'verification': () => LL.pages.verification(),
    'learn': () => LL.pages.learn(),
    'my-learning': () => LL.pages.myLearning(),
    'course': () => LL.pages.course(arg),
    'lesson': () => LL.pages.lesson(arg),
    'quiz': () => LL.pages.quiz(arg),
    'library': () => LL.pages.library(),
    'book': () => LL.pages.book(arg),
    'certificates': () => LL.pages.certificates(),
    'instructor': () => LL.pages.instructor(),
    'manage-course': () => LL.pages.manageCourse(arg),
  };
  (map[route] || (() => LL.pages.dashboard()))();
};

window.addEventListener('hashchange', LL.router);
window.addEventListener('DOMContentLoaded', () => { if (!location.hash) location.hash = '#/'; LL.router(); });
if (document.readyState !== 'loading') { if (!location.hash) location.hash = '#/'; LL.router(); }

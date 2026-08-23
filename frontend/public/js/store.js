var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.state = { profile: null, details: null, verification: null, email: null, meta: null, unread: 0 };

LL.loadMeta = async function () {
  if (!LL.state.meta) LL.state.meta = await LL.get('/meta');
  return LL.state.meta;
};

LL.loadMe = async function () {
  const data = await LL.get('/profile/me');
  LL.state.profile = data.profile;
  LL.state.details = data.details;
  LL.state.verification = data.verification;
  LL.state.email = data.email;
  return data;
};

LL.isVerified = () => LL.state.verification && LL.state.verification.status === 'approved';
LL.isInstructor = () => LL.state.profile && LL.state.profile.is_instructor && LL.state.profile.instructor_status === 'approved';
LL.identityLabel = (k) => ({ general_public: 'General Public', law_student: 'Law Student', lawyer: 'Lawyer', organization: 'Law Firm / Organization' }[k] || k);

LL.logout = async function () {
  try { await LL.post('/auth/logout', {}); } catch (e) {}
  LL.setToken(null);
  LL.state = { profile: null, details: null, verification: null, email: null, meta: LL.state.meta, unread: 0 };
  location.hash = '#/';
};

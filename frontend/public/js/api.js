var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.token = () => localStorage.getItem('ll_token');
LL.setToken = (t) => {
  if (t) localStorage.setItem('ll_token', t); else localStorage.removeItem('ll_token');
  // Reset per-user state so switching accounts (SPA nav, no reload) never reuses a stale profile.
  if (LL.state) { LL.state.profile = null; LL.state.details = null; LL.state.verification = null; LL.state.email = null; LL.state.unread = 0; }
};

LL.api = async function (method, path, body, isForm) {
  const headers = {};
  const tok = LL.token();
  if (tok) headers['Authorization'] = 'Bearer ' + tok;
  let payload;
  if (isForm) { payload = body; }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(LL.API + path, { method, headers, body: payload });
  } catch (e) {
    throw { message: 'Network error. Please try again.', status: 0 };
  }
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    throw { message: data.message || 'Something went wrong', status: res.status, error: data.error };
  }
  return data.data;
};
LL.get = (p) => LL.api('GET', p);
LL.post = (p, b, f) => LL.api('POST', p, b, f);
LL.put = (p, b) => LL.api('PUT', p, b);
LL.del = (p) => LL.api('DELETE', p);

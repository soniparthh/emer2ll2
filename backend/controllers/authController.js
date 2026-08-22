const jwt = require('jsonwebtoken');
const { admin, anon } = require('../config/supabase');
const { ok, created, fail } = require('../utils/response');
const V = require('../utils/validate');

async function register(req, res) {
  let { full_name, username, email, phone, password, confirm_password } = req.body;

  full_name = V.titleCase(full_name || '');
  username = V.sanitizeText(username || '').toLowerCase();
  email = V.sanitizeText(email || '').toLowerCase();
  phone = V.sanitizeText(phone || '');

  for (const f of [full_name, username, email, phone]) {
    if (V.isUnsafe(f)) return fail(res, 400, 'Invalid characters detected');
  }

  let err = V.validateFullName(full_name)
    || V.validateUsername(username)
    || V.validateEmail(email)
    || V.validatePhone(phone)
    || V.validatePassword(password);
  if (err) return fail(res, 400, err);
  if (password !== confirm_password) return fail(res, 400, 'Passwords do not match');

  // duplicate checks (globally unique fields)
  const { data: dupes } = await admin.from('profiles').select('username,email,phone').or(`username.eq.${username},email.eq.${email},phone.eq.${phone}`);
  if (dupes && dupes.length) {
    if (dupes.some((d) => d.username === username)) return fail(res, 409, 'Username exists');
    if (dupes.some((d) => d.email === email)) return fail(res, 409, 'Email exists');
    if (dupes.some((d) => d.phone === phone)) return fail(res, 409, 'Phone exists');
  }

  const { data: createdUser, error: cErr } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name },
  });
  if (cErr) return fail(res, 409, /registered|exists/i.test(cErr.message) ? 'Email exists' : cErr.message);

  const uid = createdUser.user.id;
  const { error: pErr } = await admin.from('profiles').insert({
    id: uid, full_name, username, email, phone, identity: null, profile_completed: false,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(uid);
    return fail(res, 500, 'Registration failed', pErr.message);
  }

  // auto sign-in so the user proceeds straight to profile setup
  const { data: session } = await anon.auth.signInWithPassword({ email, password });
  return created(res, {
    access_token: session?.session?.access_token || null,
    refresh_token: session?.session?.refresh_token || null,
    needs_profile_setup: true,
  }, 'Registration successful');
}

async function login(req, res) {
  let { email, password } = req.body;
  email = V.sanitizeText(email || '').toLowerCase();
  if (V.validateEmail(email)) return fail(res, 400, 'Invalid email');
  if (!password) return fail(res, 400, 'Invalid password');

  const { data: profile } = await admin.from('profiles').select('*').eq('email', email).maybeSingle();
  if (!profile) return fail(res, 401, 'Invalid email');
  if (profile.is_banned) return fail(res, 403, 'This account is banned');

  const { data: session, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !session?.session) return fail(res, 401, 'Invalid password');

  return ok(res, {
    access_token: session.session.access_token,
    refresh_token: session.session.refresh_token,
    needs_profile_setup: !profile.profile_completed,
    is_superadmin: profile.is_superadmin,
  }, 'Login successful');
}

async function logout(req, res) {
  return ok(res, null, 'Logout successful');
}

async function forgotPassword(req, res) {
  let { email } = req.body;
  email = V.sanitizeText(email || '').toLowerCase();
  if (V.validateEmail(email)) return fail(res, 400, 'Invalid email');
  const { data: profile } = await admin.from('profiles').select('id,email').eq('email', email).maybeSingle();
  if (!profile) return fail(res, 404, 'No account with that email');
  const token = jwt.sign({ sub: profile.id, email }, process.env.JWT_RESET_SECRET, { expiresIn: '1h' });
  // Demo mode: no SMTP configured, so the reset link is returned directly.
  return ok(res, { reset_token: token, reset_url: `/reset-password?token=${token}` }, 'Password reset link generated');
}

async function resetPassword(req, res) {
  const { token, new_password, confirm_password } = req.body;
  if (!token) return fail(res, 400, 'Missing reset token');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_RESET_SECRET); }
  catch { return fail(res, 400, 'Reset link is invalid or expired'); }
  const err = V.validatePassword(new_password);
  if (err) return fail(res, 400, err);
  if (new_password !== confirm_password) return fail(res, 400, 'Passwords do not match');
  const { error } = await admin.auth.admin.updateUserById(payload.sub, { password: new_password });
  if (error) return fail(res, 500, 'Could not reset password', error.message);
  return ok(res, null, 'Password changed');
}

async function session(req, res) {
  return ok(res, { profile: req.profile, email: req.authUser.email });
}

module.exports = { register, login, logout, forgotPassword, resetPassword, session };

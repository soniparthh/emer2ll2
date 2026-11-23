const { admin } = require('../config/supabase');
const { fail } = require('../utils/response');

// Verifies Supabase JWT, loads profile, blocks banned accounts.
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return fail(res, 401, 'Not authenticated', 'Missing token');

    const { data, error } = await admin.auth.getUser(token);
    if (error || !data || !data.user) return fail(res, 401, 'Not authenticated', 'Invalid session');

    const userId = data.user.id;
    const { data: profile } = await admin.from('profiles').select('*').eq('id', userId).maybeSingle();

    if (profile && profile.is_banned) return fail(res, 403, 'This account is banned');

    req.token = token;
    req.authUser = data.user;
    req.userId = userId;
    req.profile = profile || null;
    next();
  } catch (e) {
    return fail(res, 401, 'Not authenticated', e.message);
  }
}

// Requires a completed profile (blocks module access during first-time setup).
function requireProfile(req, res, next) {
  if (!req.profile || !req.profile.profile_completed) {
    return fail(res, 403, 'Profile setup required', 'incomplete_profile');
  }
  next();
}

module.exports = { requireAuth, requireProfile };

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Service-role client: full access, used for auth admin, seeding, and privileged ops.
const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Anonymous client: used for password sign-in (GoTrue).
const anon = createClient(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Per-request client bound to a user's JWT so Postgres RLS applies at the DB layer.
function userClient(token) {
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

module.exports = { admin, anon, userClient, url, anonKey };

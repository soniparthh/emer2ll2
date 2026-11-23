const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const CN = require('../utils/connect');

// List conversation partners with last message + unread count.
async function listThreads(req, res) {
  const uid = req.userId;
  const { data: msgs } = await admin.from('messages').select('*')
    .or(`sender_id.eq.${uid},recipient_id.eq.${uid}`).order('created_at', { ascending: false }).limit(500);
  const seen = new Map();
  for (const m of msgs || []) {
    const other = m.sender_id === uid ? m.recipient_id : m.sender_id;
    if (!seen.has(other)) seen.set(other, { last: m, unread: 0 });
    if (m.recipient_id === uid && !m.read) seen.get(other).unread += 1;
  }
  const threads = [];
  for (const [otherId, info] of seen.entries()) {
    const { data: op } = await admin.from('profiles').select('id, full_name, avatar_url, identity').eq('id', otherId).maybeSingle();
    threads.push({ profile: op || { id: otherId }, last_message: info.last.body, last_at: info.last.created_at, unread: info.unread });
  }
  threads.sort((a, b) => new Date(b.last_at) - new Date(a.last_at));
  return ok(res, { threads });
}

// Full thread with a specific user. Always readable (read-only history);
// can_send reflects the current connection/application/block rules.
async function getThread(req, res) {
  const uid = req.userId;
  const other = req.params.userId;
  if (other === uid) return fail(res, 400, 'Invalid conversation');
  const { data: op } = await admin.from('profiles').select('id, full_name, avatar_url, identity').eq('id', other).maybeSingle();
  if (!op) return fail(res, 404, 'User not found');
  const { data: msgs } = await admin.from('messages').select('*')
    .or(`and(sender_id.eq.${uid},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${uid})`)
    .order('created_at', { ascending: true }).limit(500);
  // mark incoming as read
  await admin.from('messages').update({ read: true }).eq('recipient_id', uid).eq('sender_id', other).eq('read', false);

  const can_send = await CN.canSend(uid, other);
  const blockedEither = await CN.isBlockedEither(uid, other);
  const { data: iBlock } = await admin.from('blocks').select('id').eq('blocker_id', uid).eq('blocked_id', other).maybeSingle();
  let reason = null;
  if (!can_send) reason = blockedEither ? 'blocked' : 'not_connected';
  return ok(res, { profile: op, messages: msgs || [], can_send, reason, i_blocked: !!iBlock });
}

async function sendMessage(req, res) {
  const uid = req.userId;
  const { recipient_id } = req.body;
  const body = V.sanitizeText(req.body.body || '');
  if (!recipient_id || recipient_id === uid) return fail(res, 400, 'Invalid recipient');
  if (!body) return fail(res, 400, 'Message cannot be empty');
  if (V.isUnsafe(body)) return fail(res, 400, 'Message contains invalid content');
  if (body.length > 2000) return fail(res, 400, 'Message too long (max 2000 chars)');

  const { data: rp } = await admin.from('profiles').select('id, full_name').eq('id', recipient_id).maybeSingle();
  if (!rp) return fail(res, 404, 'Recipient not found');

  if (await CN.isBlockedEither(uid, recipient_id)) return fail(res, 403, 'Messaging is disabled between you and this user');
  const allowed = await CN.canSend(uid, recipient_id);
  if (!allowed) return fail(res, 403, 'You can only message accepted connections (or a job poster/applicant you have an active application with)');

  const { data, error } = await admin.from('messages').insert({ sender_id: uid, recipient_id, body }).select().single();
  if (error) return fail(res, 500, 'Could not send message', error.message);
  await CN.notify(recipient_id, 'message', 'New message', `${req.profile.full_name}: ${body.slice(0, 60)}`, `#/connect/thread/${uid}`);
  return ok(res, { message: data }, 'Message sent');
}

module.exports = { listThreads, getThread, sendMessage };

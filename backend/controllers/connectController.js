const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const CN = require('../utils/connect');

// ---------- Directory / browse ----------
async function directory(req, res) {
  const uid = req.userId;
  let q = admin.from('profiles').select('id, full_name, username, avatar_url, identity, bio, city, state')
    .eq('profile_completed', true).neq('id', uid);
  if (req.query.identity) q = q.eq('identity', req.query.identity);
  const { data } = await q.order('full_name').limit(200);
  let people = data || [];
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    people = people.filter((p) => (p.full_name || '').toLowerCase().includes(s) || (p.username || '').toLowerCase().includes(s));
  }
  // attach my connection status + verified badge
  const { data: myConns } = await admin.from('connections').select('*')
    .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`);
  const { data: verifs } = await admin.from('verifications').select('profile_id, status').eq('status', 'approved').eq('is_current', true);
  const verifiedSet = new Set((verifs || []).map((v) => v.profile_id));
  const out = people.map((p) => {
    const c = (myConns || []).find((x) => x.requester_id === p.id || x.addressee_id === p.id);
    let connection = { status: 'none' };
    if (c) connection = { status: c.status, id: c.id, incoming: c.addressee_id === uid && c.status === 'pending', outgoing: c.requester_id === uid && c.status === 'pending' };
    return { ...p, verified: verifiedSet.has(p.id), connection };
  });
  return ok(res, { people: out });
}

// ---------- Public profile (filtered subset) ----------
async function getProfile(req, res) {
  const uid = req.userId;
  const target = req.params.id;
  const profile = await CN.publicProfile(target);
  if (!profile) return fail(res, 404, 'Profile not found');

  let connection = { status: 'none' };
  if (target !== uid) {
    const { data: c } = await admin.from('connections').select('*')
      .or(`and(requester_id.eq.${uid},addressee_id.eq.${target}),and(requester_id.eq.${target},addressee_id.eq.${uid})`).maybeSingle();
    if (c) connection = { status: c.status, id: c.id, incoming: c.addressee_id === uid && c.status === 'pending', outgoing: c.requester_id === uid && c.status === 'pending' };
  }
  const { data: iBlock } = await admin.from('blocks').select('id').eq('blocker_id', uid).eq('blocked_id', target).maybeSingle();
  const can_message = target === uid ? false : await CN.canSend(uid, target);

  // pending affiliation state between viewer(firm) and this lawyer, or viewer(lawyer)->this firm
  return ok(res, { profile, connection, is_blocked: !!iBlock, can_message, is_self: target === uid });
}

// ---------- Connections ----------
async function sendRequest(req, res) {
  const uid = req.userId;
  const addressee_id = req.body.addressee_id;
  if (!addressee_id) return fail(res, 400, 'addressee_id required');
  if (addressee_id === uid) return fail(res, 400, 'You cannot connect with yourself');
  const { data: target } = await admin.from('profiles').select('id, full_name').eq('id', addressee_id).maybeSingle();
  if (!target) return fail(res, 404, 'User not found');
  if (await CN.isBlockedEither(uid, addressee_id)) return fail(res, 403, 'Connection not allowed');

  // duplicate in either direction
  const { data: existing } = await admin.from('connections').select('*')
    .or(`and(requester_id.eq.${uid},addressee_id.eq.${addressee_id}),and(requester_id.eq.${addressee_id},addressee_id.eq.${uid})`).maybeSingle();
  if (existing) {
    if (existing.status === 'accepted') return fail(res, 409, 'You are already connected');
    if (existing.status === 'pending') return fail(res, 409, 'A request already exists between you');
    // previously rejected -> allow re-request by resetting this row to a fresh pending from uid
    await admin.from('connections').update({ requester_id: uid, addressee_id, status: 'pending', updated_at: new Date().toISOString() }).eq('id', existing.id);
    await CN.notify(addressee_id, 'connection', 'New connection request', `${req.profile.full_name} wants to connect`, '#/connect/network');
    return ok(res, null, 'Request sent');
  }
  const { error } = await admin.from('connections').insert({ requester_id: uid, addressee_id, status: 'pending' });
  if (error) return fail(res, 500, 'Could not send request', error.message);
  await CN.notify(addressee_id, 'connection', 'New connection request', `${req.profile.full_name} wants to connect`, '#/connect/network');
  return ok(res, null, 'Request sent');
}

async function respondRequest(req, res) {
  const uid = req.userId;
  const { action } = req.body;
  if (!['accept', 'reject'].includes(action)) return fail(res, 400, 'Invalid action');
  const { data: c } = await admin.from('connections').select('*').eq('id', req.params.id).maybeSingle();
  if (!c) return fail(res, 404, 'Request not found');
  if (c.addressee_id !== uid) return fail(res, 403, 'Only the recipient can respond');
  if (c.status !== 'pending') return fail(res, 409, 'This request is no longer pending');
  const status = action === 'accept' ? 'accepted' : 'rejected';
  await admin.from('connections').update({ status, updated_at: new Date().toISOString() }).eq('id', c.id);
  if (status === 'accepted') await CN.notify(c.requester_id, 'connection', 'Connection accepted', `${req.profile.full_name} accepted your request`, '#/connect/network');
  return ok(res, null, action === 'accept' ? 'Connection accepted' : 'Request rejected');
}

async function listConnections(req, res) {
  const uid = req.userId;
  const { data: rows } = await admin.from('connections').select('*')
    .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`).order('updated_at', { ascending: false });
  const accepted = [], incoming = [], outgoing = [];
  for (const c of rows || []) {
    const otherId = c.requester_id === uid ? c.addressee_id : c.requester_id;
    const { data: op } = await admin.from('profiles').select('id, full_name, username, avatar_url, identity').eq('id', otherId).maybeSingle();
    const item = { connection_id: c.id, status: c.status, profile: op || { id: otherId } };
    if (c.status === 'accepted') accepted.push(item);
    else if (c.status === 'pending' && c.addressee_id === uid) incoming.push(item);
    else if (c.status === 'pending' && c.requester_id === uid) outgoing.push(item);
  }
  return ok(res, { accepted, incoming, outgoing });
}

async function removeConnection(req, res) {
  const uid = req.userId;
  const { data: c } = await admin.from('connections').select('*').eq('id', req.params.id).maybeSingle();
  if (!c) return fail(res, 404, 'Connection not found');
  if (c.requester_id !== uid && c.addressee_id !== uid) return fail(res, 403, 'Not authorized');
  await admin.from('connections').delete().eq('id', c.id);
  return ok(res, null, 'Connection removed');
}

// ---------- Blocks ----------
async function block(req, res) {
  const uid = req.userId;
  const { user_id } = req.body;
  if (!user_id || user_id === uid) return fail(res, 400, 'Invalid user');
  await admin.from('blocks').upsert({ blocker_id: uid, blocked_id: user_id }, { onConflict: 'blocker_id,blocked_id' });
  return ok(res, null, 'User blocked');
}
async function unblock(req, res) {
  const uid = req.userId;
  const { user_id } = req.body;
  await admin.from('blocks').delete().eq('blocker_id', uid).eq('blocked_id', user_id);
  return ok(res, null, 'User unblocked');
}
async function listBlocks(req, res) {
  const uid = req.userId;
  const { data } = await admin.from('blocks').select('*, profiles!blocks_blocked_id_fkey(id, full_name, avatar_url, username)').eq('blocker_id', uid);
  return ok(res, { blocks: data || [] });
}

// ---------- Affiliations (lawyer works-at firm) ----------
async function requestAffiliation(req, res) {
  const uid = req.userId;
  if (req.profile.identity !== 'lawyer') return fail(res, 403, 'Only lawyers can request an affiliation');
  const { firm_id } = req.body;
  if (!firm_id || firm_id === uid) return fail(res, 400, 'Invalid firm');
  const { data: firm } = await admin.from('profiles').select('id, identity, full_name, is_banned').eq('id', firm_id).maybeSingle();
  if (!firm || firm.identity !== 'organization') return fail(res, 400, 'Target must be a Law Firm / Organization');
  const { data: existing } = await admin.from('affiliations').select('*').eq('lawyer_id', uid).eq('firm_id', firm_id).maybeSingle();
  if (existing && ['pending', 'confirmed'].includes(existing.status)) return fail(res, 409, `Affiliation already ${existing.status}`);
  if (existing) await admin.from('affiliations').update({ status: 'pending', updated_at: new Date().toISOString() }).eq('id', existing.id);
  else await admin.from('affiliations').insert({ lawyer_id: uid, firm_id, status: 'pending' });
  await CN.notify(firm_id, 'affiliation', 'Affiliation request', `${req.profile.full_name} requested to be affiliated with your organization`, '#/connect/network');
  return ok(res, null, 'Affiliation requested');
}

async function respondAffiliation(req, res) {
  const uid = req.userId;
  const { action } = req.body;
  if (!['confirm', 'reject'].includes(action)) return fail(res, 400, 'Invalid action');
  const { data: a } = await admin.from('affiliations').select('*').eq('id', req.params.id).maybeSingle();
  if (!a) return fail(res, 404, 'Affiliation not found');
  if (a.firm_id !== uid) return fail(res, 403, 'Only the firm can respond');
  if (a.status !== 'pending') return fail(res, 409, 'This request is no longer pending');
  const status = action === 'confirm' ? 'confirmed' : 'rejected';
  await admin.from('affiliations').update({ status, updated_at: new Date().toISOString() }).eq('id', a.id);
  if (status === 'confirmed') await CN.notify(a.lawyer_id, 'affiliation', 'Affiliation confirmed', `${req.profile.full_name} confirmed your affiliation`, '#/connect/network');
  return ok(res, null, action === 'confirm' ? 'Affiliation confirmed' : 'Affiliation rejected');
}

async function myAffiliations(req, res) {
  const uid = req.userId;
  await CN.autoCancelPendingForFirm(uid); // if I'm a firm, clean pending when I'm banned/revoked
  const { data: asLawyer } = await admin.from('affiliations').select('*, profiles!affiliations_firm_id_fkey(id, full_name, avatar_url)').eq('lawyer_id', uid).order('updated_at', { ascending: false });
  const { data: asFirm } = await admin.from('affiliations').select('*, profiles!affiliations_lawyer_id_fkey(id, full_name, avatar_url)').eq('firm_id', uid).order('updated_at', { ascending: false });
  return ok(res, { as_lawyer: asLawyer || [], as_firm: asFirm || [] });
}

module.exports = {
  directory, getProfile,
  sendRequest, respondRequest, listConnections, removeConnection,
  block, unblock, listBlocks,
  requestAffiliation, respondAffiliation, myAffiliations,
};

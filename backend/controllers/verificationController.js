const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const { uploadFile, DOC_TYPES } = require('../utils/storage');

// Server-controlled transitions only. Frontend may reach 'draft' or 'pending'.
async function submit(req, res) {
  const uid = req.userId;
  if (!['lawyer', 'organization'].includes(req.profile.identity)) {
    return fail(res, 403, 'Only Lawyers and Organizations submit professional verification');
  }
  const action = req.body.action === 'save_draft' ? 'draft' : 'pending';

  let document_url = req.body.document_url || null;
  if (req.file) {
    if (!DOC_TYPES.includes(req.file.mimetype)) return fail(res, 400, 'Only PDF, DOC, DOCX, JPG, PNG allowed');
    const ext = (req.file.originalname.split('.').pop() || 'pdf').toLowerCase();
    try { document_url = await uploadFile('verification-docs', `${uid}/${Date.now()}.${ext}`, req.file, false); }
    catch (e) { return fail(res, 500, 'Upload failed', e.message); }
  }

  let submitted_data = {};
  try { submitted_data = req.body.submitted_data ? JSON.parse(req.body.submitted_data) : {}; } catch { submitted_data = {}; }

  // The new submission becomes the current one; prior ones stay in history.
  const { data: prev } = await admin.from('verifications').select('*').eq('profile_id', uid).eq('is_current', true).maybeSingle();
  if (prev) {
    if (['pending', 'under_review', 'approved'].includes(prev.status) && action === 'pending') {
      return fail(res, 409, 'A verification is already in progress');
    }
    await admin.from('verifications').update({ is_current: false }).eq('id', prev.id);
  }

  const { data: v, error } = await admin.from('verifications').insert({
    profile_id: uid, status: action, submitted_data, document_url, is_current: true,
  }).select().single();
  if (error) return fail(res, 500, 'Submission failed', error.message);

  await admin.from('verification_history').insert({
    verification_id: v.id, profile_id: uid, from_status: prev ? prev.status : null, to_status: action, actor_id: uid, note: 'User submission',
  });
  return ok(res, { verification: v }, action === 'draft' ? 'Draft saved' : 'Submitted for verification');
}

async function getMine(req, res) {
  const uid = req.userId;
  const { data: current } = await admin.from('verifications').select('*').eq('profile_id', uid).eq('is_current', true).maybeSingle();
  const { data: history } = await admin.from('verification_history').select('*').eq('profile_id', uid).order('created_at', { ascending: false });
  return ok(res, { current: current || null, history: history || [] });
}

// SuperAdmin-only server-controlled transitions (state machine beyond draft/pending).
const ALLOWED = {
  pending: ['under_review', 'approved', 'rejected', 'resubmission_required'],
  under_review: ['approved', 'rejected', 'resubmission_required'],
  approved: ['revoked'],
  rejected: ['under_review'],
  resubmission_required: ['under_review'],
};
async function adminReview(req, res) {
  const { verification_id, to_status, note } = req.body;
  const { data: v } = await admin.from('verifications').select('*').eq('id', verification_id).maybeSingle();
  if (!v) return fail(res, 404, 'Verification not found');
  if (!(ALLOWED[v.status] || []).includes(to_status)) {
    return fail(res, 400, `Illegal transition ${v.status} → ${to_status}`);
  }
  await admin.from('verifications').update({ status: to_status, review_note: note || null, reviewer_id: req.userId, updated_at: new Date().toISOString() }).eq('id', verification_id);
  await admin.from('verification_history').insert({ verification_id, profile_id: v.profile_id, from_status: v.status, to_status, actor_id: req.userId, note: note || null });
  await admin.from('notifications').insert({ user_id: v.profile_id, type: 'verification', title: 'Verification update', body: `Your verification is now: ${to_status.replace('_', ' ')}` });
  await admin.from('admin_audit').insert({ actor_id: req.userId, action: 'verification_review', target_type: 'verification', target_id: verification_id, detail: { from: v.status, to: to_status } });
  return ok(res, null, 'Verification updated');
}

module.exports = { submit, getMine, adminReview };

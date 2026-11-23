const { admin } = require('../config/supabase');

// Build the PUBLIC subset of a profile. NEVER exposes email, phone, or the exact
// Bar enrollment number, regardless of verification status.
async function publicProfile(id) {
  const { data: p } = await admin.from('profiles').select('*').eq('id', id).maybeSingle();
  if (!p) return null;

  const { data: verif } = await admin.from('verifications')
    .select('status').eq('profile_id', id).eq('is_current', true).maybeSingle();
  const verified = !!(verif && verif.status === 'approved');

  let title = null, skills = [], education = null, experience = null;
  if (p.identity === 'lawyer') {
    const { data: d } = await admin.from('lawyer_details').select('*').eq('profile_id', id).maybeSingle();
    if (d) {
      title = d.practice_status || 'Advocate';
      skills = d.practice_areas || [];
      experience = { years: d.experience ?? null, courts: d.courts || [], state_bar_council: d.state_bar_council || null, website: d.website || null };
      // NOTE: d.enrollment_number is intentionally excluded (stays private).
    }
  } else if (p.identity === 'law_student') {
    const { data: d } = await admin.from('student_details').select('*').eq('profile_id', id).maybeSingle();
    title = 'Law Student';
    if (d) education = { college: d.college, course: d.course, current_year: d.current_year, graduation_year: d.graduation_year || null };
  } else if (p.identity === 'organization') {
    const { data: d } = await admin.from('organization_details').select('*').eq('profile_id', id).maybeSingle();
    if (d) { title = d.org_type; experience = { rep_designation: d.rep_designation, website: d.website || null, city: d.city || null, state: d.state || null }; }
  }

  const affiliations = await confirmedAffiliations(id);

  return {
    id: p.id,
    full_name: p.full_name,
    username: p.username,
    avatar_url: p.avatar_url,
    identity: p.identity,
    professional_title: title,
    bio: p.bio || null,
    languages: p.languages || [],
    city: p.city || null,
    state: p.state || null,
    country: p.country || null,
    skills,
    education,
    experience,
    affiliations,
    verified,
  };
}

// Confirmed affiliations for a profile (works whether it is the lawyer or the firm).
// Also auto-cancels any PENDING affiliation whose firm is currently banned or revoked.
async function confirmedAffiliations(id) {
  await autoCancelPendingForFirm(id);
  const out = [];
  // as lawyer -> firms
  const { data: asLawyer } = await admin.from('affiliations')
    .select('id, firm_id, status').eq('lawyer_id', id).eq('status', 'confirmed');
  for (const a of asLawyer || []) {
    const { data: firm } = await admin.from('profiles').select('id, full_name, avatar_url').eq('id', a.firm_id).maybeSingle();
    if (firm) out.push({ role: 'member_of', profile: firm });
  }
  // as firm -> lawyers
  const { data: asFirm } = await admin.from('affiliations')
    .select('id, lawyer_id, status').eq('firm_id', id).eq('status', 'confirmed');
  for (const a of asFirm || []) {
    const { data: law } = await admin.from('profiles').select('id, full_name, avatar_url').eq('id', a.lawyer_id).maybeSingle();
    if (law) out.push({ role: 'member', profile: law });
  }
  return out;
}

// If a firm gets banned or revoked while an affiliation request is still pending,
// auto-cancel that pending request. Called on read (no cron needed).
async function autoCancelPendingForFirm(firmId) {
  const { data: pend } = await admin.from('affiliations').select('id').eq('firm_id', firmId).eq('status', 'pending');
  if (!pend || !pend.length) return;
  const { data: firm } = await admin.from('profiles').select('is_banned').eq('id', firmId).maybeSingle();
  const { data: verif } = await admin.from('verifications').select('status').eq('profile_id', firmId).eq('is_current', true).maybeSingle();
  const revoked = verif && verif.status === 'revoked';
  if ((firm && firm.is_banned) || revoked) {
    await admin.from('affiliations').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('firm_id', firmId).eq('status', 'pending');
  }
}

async function isBlockedEither(a, b) {
  const { data } = await admin.from('blocks').select('id, blocker_id, blocked_id')
    .or(`and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a})`);
  return (data || []).length > 0;
}

async function acceptedConnection(a, b) {
  const { data } = await admin.from('connections').select('id')
    .eq('status', 'accepted')
    .or(`and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`)
    .maybeSingle();
  return !!data;
}

// Poster<->applicant messaging exception: a live application (job still exists) links them.
async function applicationLink(a, b) {
  const { data } = await admin.from('job_applications').select('id, poster_id, applicant_id, job_id')
    .not('job_id', 'is', null)
    .or(`and(applicant_id.eq.${a},poster_id.eq.${b}),and(applicant_id.eq.${b},poster_id.eq.${a})`);
  return (data || []).length > 0;
}

// Can `uid` send a NEW message to `otherId` right now?
async function canSend(uid, otherId) {
  if (uid === otherId) return false;
  if (await isBlockedEither(uid, otherId)) return false;       // block overrides everything
  if (await acceptedConnection(uid, otherId)) return true;
  if (await applicationLink(uid, otherId)) return true;         // application exception
  return false;
}

// Lazily flip published jobs to 'expired' when past deadline (check-on-read).
async function expireJob(job) {
  if (!job) return job;
  if (job.status === 'published' && job.deadline) {
    const past = new Date(job.deadline).getTime() < Date.now();
    if (past) {
      await admin.from('jobs').update({ status: 'expired', updated_at: new Date().toISOString() }).eq('id', job.id);
      job.status = 'expired';
    }
  }
  return job;
}

async function notify(userId, type, title, body, link) {
  try { await admin.from('notifications').insert({ user_id: userId, type, title, body: body || null, link: link || null }); } catch (e) {}
}

module.exports = {
  publicProfile, confirmedAffiliations, autoCancelPendingForFirm,
  isBlockedEither, acceptedConnection, applicationLink, canSend, expireJob, notify,
};

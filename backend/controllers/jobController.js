const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const CN = require('../utils/connect');
const { uploadFile, DOC_TYPES } = require('../utils/storage');

const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'internship', 'contract', 'remote'];
const ELIGIBILITY = ['lawyer_only', 'student_only', 'both'];

// Server-side gate: only Approved-verified Lawyers or Organizations may post jobs.
async function canPostJobs(uid, profile) {
  if (!profile || !['lawyer', 'organization'].includes(profile.identity)) return false;
  const { data: v } = await admin.from('verifications').select('status').eq('profile_id', uid).eq('is_current', true).maybeSingle();
  return !!(v && v.status === 'approved');
}

async function eligibility(req, res) {
  const allowed = await canPostJobs(req.userId, req.profile);
  return ok(res, { can_post: allowed, identity: req.profile.identity });
}

// ---------- Job CRUD ----------
async function createJob(req, res) {
  const uid = req.userId;
  if (!(await canPostJobs(uid, req.profile))) {
    return fail(res, 403, 'Only verified (Approved) Lawyers or Law Firms can post jobs');
  }
  const b = req.body;
  const title = V.sanitizeText(b.title || '');
  if (!title) return fail(res, 400, 'Title is required');
  if (V.isUnsafe(title) || V.isUnsafe(b.description || '')) return fail(res, 400, 'Content contains invalid characters');
  const eligible = ELIGIBILITY.includes(b.eligible_applicants) ? b.eligible_applicants : 'both';
  const status = b.status === 'published' ? 'published' : 'draft';
  const insert = {
    poster_id: uid, title,
    description: V.sanitizeText(b.description || ''),
    requirements: V.sanitizeText(b.requirements || ''),
    location: V.sanitizeText(b.location || ''),
    employment_type: EMPLOYMENT_TYPES.includes(b.employment_type) ? b.employment_type : (b.employment_type ? V.sanitizeText(b.employment_type) : null),
    deadline: b.deadline || null,
    eligible_applicants: eligible,
    status,
  };
  const { data, error } = await admin.from('jobs').insert(insert).select().single();
  if (error) return fail(res, 500, 'Could not create job', error.message);
  return ok(res, { job: data }, status === 'published' ? 'Job published' : 'Draft saved');
}

async function updateJob(req, res) {
  const uid = req.userId;
  const { data: job } = await admin.from('jobs').select('*').eq('id', req.params.id).maybeSingle();
  if (!job) return fail(res, 404, 'Job not found');
  if (job.poster_id !== uid) return fail(res, 403, 'You can only edit your own job');
  const b = req.body; const upd = { updated_at: new Date().toISOString() };
  if (b.title !== undefined) upd.title = V.sanitizeText(b.title);
  if (b.description !== undefined) upd.description = V.sanitizeText(b.description);
  if (b.requirements !== undefined) upd.requirements = V.sanitizeText(b.requirements);
  if (b.location !== undefined) upd.location = V.sanitizeText(b.location);
  if (b.employment_type !== undefined) upd.employment_type = V.sanitizeText(b.employment_type);
  if (b.deadline !== undefined) upd.deadline = b.deadline || null;
  if (b.eligible_applicants !== undefined && ELIGIBILITY.includes(b.eligible_applicants)) upd.eligible_applicants = b.eligible_applicants;
  const { data, error } = await admin.from('jobs').update(upd).eq('id', req.params.id).select().single();
  if (error) return fail(res, 500, 'Update failed', error.message);
  return ok(res, { job: data }, 'Job updated');
}

async function setJobStatus(req, res) {
  const uid = req.userId;
  const status = req.body.status;
  if (!['draft', 'published', 'closed'].includes(status)) return fail(res, 400, 'Invalid status');
  const { data: job } = await admin.from('jobs').select('poster_id').eq('id', req.params.id).maybeSingle();
  if (!job) return fail(res, 404, 'Job not found');
  if (job.poster_id !== uid) return fail(res, 403, 'Not authorized');
  await admin.from('jobs').update({ status, updated_at: new Date().toISOString() }).eq('id', req.params.id);
  return ok(res, null, `Job ${status}`);
}

async function deleteJob(req, res) {
  const uid = req.userId;
  const { data: job } = await admin.from('jobs').select('poster_id, title').eq('id', req.params.id).maybeSingle();
  if (!job) return fail(res, 404, 'Job not found');
  if (job.poster_id !== uid) return fail(res, 403, 'Not authorized');
  // Preserve application history: snapshot title, detach job_id (FK on delete set null).
  await admin.from('job_applications').update({ job_title_snapshot: job.title }).eq('job_id', req.params.id).is('job_title_snapshot', null);
  await admin.from('jobs').delete().eq('id', req.params.id);
  return ok(res, null, 'Job deleted');
}

// ---------- Listing / detail ----------
async function listJobs(req, res) {
  const uid = req.userId;
  const { data } = await admin.from('jobs').select('*').eq('status', 'published').order('created_at', { ascending: false }).limit(200);
  let jobs = [];
  for (const j of data || []) { await CN.expireJob(j); if (j.status === 'published') jobs.push(j); }
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    jobs = jobs.filter((j) => (j.title || '').toLowerCase().includes(s) || (j.location || '').toLowerCase().includes(s));
  }
  if (req.query.eligibility && ELIGIBILITY.includes(req.query.eligibility)) jobs = jobs.filter((j) => j.eligible_applicants === req.query.eligibility);
  // attach poster (public), my bookmark + my application state
  const { data: myBm } = await admin.from('bookmarks').select('item_id').eq('user_id', uid).eq('item_type', 'job');
  const bmSet = new Set((myBm || []).map((b) => b.item_id));
  const { data: myApps } = await admin.from('job_applications').select('job_id, status').eq('applicant_id', uid);
  const appMap = {}; (myApps || []).forEach((a) => { if (a.job_id) appMap[a.job_id] = a.status; });
  const out = [];
  for (const j of jobs) {
    const poster = await CN.publicProfile(j.poster_id);
    out.push({ ...j, poster: poster ? { id: poster.id, full_name: poster.full_name, avatar_url: poster.avatar_url, verified: poster.verified, professional_title: poster.professional_title } : null, bookmarked: bmSet.has(j.id), my_application_status: appMap[j.id] || null });
  }
  return ok(res, { jobs: out });
}

async function myJobs(req, res) {
  const uid = req.userId;
  const { data } = await admin.from('jobs').select('*').eq('poster_id', uid).order('created_at', { ascending: false });
  for (const j of data || []) await CN.expireJob(j);
  // application counts
  const out = [];
  for (const j of data || []) {
    const { count } = await admin.from('job_applications').select('id', { count: 'exact', head: true }).eq('job_id', j.id);
    out.push({ ...j, application_count: count || 0 });
  }
  return ok(res, { jobs: out });
}

async function getJob(req, res) {
  const uid = req.userId;
  const { data: job } = await admin.from('jobs').select('*').eq('id', req.params.id).maybeSingle();
  if (!job) return fail(res, 404, 'Job not found');
  await CN.expireJob(job);
  if (job.status === 'draft' && job.poster_id !== uid) return fail(res, 403, 'This job is not available');
  const poster = await CN.publicProfile(job.poster_id);
  const isPoster = job.poster_id === uid;
  const { data: bm } = await admin.from('bookmarks').select('id').eq('user_id', uid).eq('item_type', 'job').eq('item_id', job.id).maybeSingle();
  const { data: myApp } = await admin.from('job_applications').select('*').eq('job_id', job.id).eq('applicant_id', uid).maybeSingle();

  let applications = null;
  if (isPoster) {
    const { data: apps } = await admin.from('job_applications').select('*').eq('job_id', job.id).order('created_at', { ascending: false });
    applications = [];
    for (const a of apps || []) {
      const ap = await CN.publicProfile(a.applicant_id);
      applications.push({ ...a, applicant: ap ? { id: ap.id, full_name: ap.full_name, avatar_url: ap.avatar_url, identity: ap.identity, verified: ap.verified, professional_title: ap.professional_title } : null });
    }
  }
  // eligibility for current viewer to apply
  const canApply = jobApplyEligible(job, req.profile) && !isPoster && job.status === 'published';
  return ok(res, {
    job: { ...job, poster: poster ? { id: poster.id, full_name: poster.full_name, avatar_url: poster.avatar_url, verified: poster.verified, professional_title: poster.professional_title } : null },
    is_poster: isPoster, bookmarked: !!bm, my_application: myApp || null, applications,
    can_apply: canApply,
  });
}

function jobApplyEligible(job, profile) {
  if (!profile) return false;
  if (!['lawyer', 'law_student'].includes(profile.identity)) return false;
  if (job.eligible_applicants === 'lawyer_only') return profile.identity === 'lawyer';
  if (job.eligible_applicants === 'student_only') return profile.identity === 'law_student';
  return true; // both
}

// ---------- Applications ----------
async function applyToJob(req, res) {
  const uid = req.userId;
  const { data: job } = await admin.from('jobs').select('*').eq('id', req.params.id).maybeSingle();
  if (!job) return fail(res, 404, 'Job not found');
  await CN.expireJob(job);
  if (job.status !== 'published') return fail(res, 400, 'This job is not open for applications');
  if (job.poster_id === uid) return fail(res, 400, 'You cannot apply to your own job');
  if (!['lawyer', 'law_student'].includes(req.profile.identity)) return fail(res, 403, 'Only Lawyers and Law Students can apply');
  if (!jobApplyEligible(job, req.profile)) return fail(res, 403, `This job accepts: ${job.eligible_applicants.replace('_', ' ')}`);

  const { data: dup } = await admin.from('job_applications').select('id').eq('job_id', job.id).eq('applicant_id', uid).maybeSingle();
  if (dup) return fail(res, 409, 'You have already applied to this job');

  const description = V.sanitizeText(req.body.description || '');
  if (V.isUnsafe(description)) return fail(res, 400, 'Description contains invalid content');
  if (description) {
    const words = description.split(/\s+/).filter(Boolean).length;
    if (words > 200) return fail(res, 400, 'Description must be 200 words or fewer');
  }

  let resume_url = null;
  if (req.file) {
    if (!DOC_TYPES.includes(req.file.mimetype)) return fail(res, 400, 'Resume must be PDF, DOC, DOCX, JPG or PNG');
    const ext = (req.file.originalname.split('.').pop() || 'pdf').toLowerCase();
    try { resume_url = await uploadFile('resumes', `${uid}/job-${job.id}-${Date.now()}.${ext}`, req.file, false); }
    catch (e) { return fail(res, 500, 'Resume upload failed', e.message); }
  }

  const { data, error } = await admin.from('job_applications').insert({
    job_id: job.id, job_title_snapshot: job.title, poster_id: job.poster_id,
    applicant_id: uid, description, resume_url, status: 'applied',
  }).select().single();
  if (error) return fail(res, 500, 'Could not submit application', error.message);
  await CN.notify(job.poster_id, 'job', 'New job application', `${req.profile.full_name} applied to "${job.title}"`, '#/connect/jobs/mine');
  return ok(res, { application: data }, 'Application submitted');
}

async function listJobApplications(req, res) {
  const uid = req.userId;
  const { data: job } = await admin.from('jobs').select('poster_id, title').eq('id', req.params.id).maybeSingle();
  if (!job) return fail(res, 404, 'Job not found');
  if (job.poster_id !== uid) return fail(res, 403, 'Only the job poster can view applications');
  const { data: apps } = await admin.from('job_applications').select('*').eq('job_id', req.params.id).order('created_at', { ascending: false });
  const out = [];
  for (const a of apps || []) {
    const ap = await CN.publicProfile(a.applicant_id);
    out.push({ ...a, applicant: ap ? { id: ap.id, full_name: ap.full_name, avatar_url: ap.avatar_url, identity: ap.identity, verified: ap.verified } : null });
  }
  return ok(res, { job, applications: out });
}

async function setApplicationStatus(req, res) {
  const uid = req.userId;
  const status = req.body.status;
  if (!['applied', 'under_review', 'shortlisted', 'rejected', 'accepted'].includes(status)) return fail(res, 400, 'Invalid status');
  const { data: a } = await admin.from('job_applications').select('*').eq('id', req.params.id).maybeSingle();
  if (!a) return fail(res, 404, 'Application not found');
  if (a.poster_id !== uid) return fail(res, 403, 'Only the job poster can update application status');
  await admin.from('job_applications').update({ status, updated_at: new Date().toISOString() }).eq('id', a.id);
  await CN.notify(a.applicant_id, 'job', 'Application status updated', `Your application for "${a.job_title_snapshot || 'a job'}" is now: ${status.replace('_', ' ')}`, '#/connect/applications');
  return ok(res, null, 'Application updated');
}

// Applicant's own applications — kept even if the job was deleted or expired.
async function myApplications(req, res) {
  const uid = req.userId;
  const { data: apps } = await admin.from('job_applications').select('*').eq('applicant_id', uid).order('created_at', { ascending: false });
  const out = [];
  for (const a of apps || []) {
    let job = null;
    if (a.job_id) {
      const { data: j } = await admin.from('jobs').select('id, title, status, location, deadline').eq('id', a.job_id).maybeSingle();
      if (j) { await CN.expireJob(j); job = j; }
    }
    out.push({ ...a, job, job_title: (job && job.title) || a.job_title_snapshot || 'Deleted job', job_gone: !job });
  }
  return ok(res, { applications: out });
}

module.exports = {
  eligibility, createJob, updateJob, setJobStatus, deleteJob,
  listJobs, myJobs, getJob, applyToJob, listJobApplications, setApplicationStatus, myApplications,
};

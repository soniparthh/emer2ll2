const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const C = require('../utils/constants');
const { uploadFile, IMAGE_TYPES } = require('../utils/storage');

function cleanCommon(body) {
  const out = {};
  if (body.dob) {
    const d = new Date(body.dob);
    if (isNaN(d.getTime())) return { error: 'Invalid date of birth' };
    if (d > new Date()) return { error: 'Date of birth cannot be in the future' };
    const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (age > 120) return { error: 'Invalid date of birth' };
    out.dob = body.dob;
  }
  if (body.gender) {
    if (!C.GENDERS.includes(body.gender)) return { error: 'Invalid gender' };
    out.gender = body.gender;
  }
  if (body.bio !== undefined) {
    const bio = V.sanitizeText(body.bio);
    if (V.isUnsafe(bio)) return { error: 'Bio contains invalid content' };
    if (bio.length > 500) return { error: 'Bio max 500 characters' };
    out.bio = bio;
  }
  if (body.languages) {
    const langs = Array.isArray(body.languages) ? body.languages : [];
    if (langs.length > 10) return { error: 'Max 10 languages' };
    if (langs.some((l) => !C.LANGUAGES.includes(l))) return { error: 'Invalid language selection' };
    out.languages = langs;
  }
  ['country', 'state', 'city'].forEach((k) => {
    if (body[k] !== undefined) out[k] = V.sanitizeText(body[k]);
  });
  return { out };
}

async function setupProfile(req, res) {
  const uid = req.userId;
  if (req.profile && req.profile.profile_completed) return fail(res, 400, 'Profile already completed');

  const identity = req.body.identity;
  if (!C.IDENTITIES.includes(identity)) return fail(res, 400, 'Invalid identity');

  const common = cleanCommon(req.body);
  if (common.error) return fail(res, 400, common.error);
  const profileUpdate = { identity, profile_completed: true, updated_at: new Date().toISOString(), ...common.out };

  let detail = null;
  try {
    if (identity === 'law_student') detail = await buildStudent(req.body);
    else if (identity === 'lawyer') detail = await buildLawyer(req.body, uid);
    else if (identity === 'organization') detail = await buildOrganization(req.body);
  } catch (e) {
    return fail(res, e.code || 400, e.message);
  }

  const { error: uErr } = await admin.from('profiles').update(profileUpdate).eq('id', uid);
  if (uErr) return fail(res, 500, 'Could not save profile', uErr.message);

  if (identity === 'law_student') {
    const { error } = await admin.from('student_details').upsert({ profile_id: uid, ...detail });
    if (error) return fail(res, 400, error.message);
  } else if (identity === 'lawyer') {
    const { error } = await admin.from('lawyer_details').upsert({ profile_id: uid, ...detail });
    if (error) return fail(res, /duplicate|unique/i.test(error.message) ? 409 : 400, /duplicate|unique/i.test(error.message) ? 'Enrollment number exists' : error.message);
  } else if (identity === 'organization') {
    const { error } = await admin.from('organization_details').upsert({ profile_id: uid, ...detail });
    if (error) return fail(res, /duplicate|unique/i.test(error.message) ? 409 : 400, /duplicate|unique/i.test(error.message) ? 'Registration number exists' : error.message);
  }

  const { data: profile } = await admin.from('profiles').select('*').eq('id', uid).single();
  return ok(res, { profile }, 'Profile saved');
}

async function buildStudent(b) {
  const college = V.sanitizeText(b.college || '');
  if (college.length < 3 || college.length > 120) throw { message: 'College name must be 3-120 characters' };
  if (!C.STUDENT_COURSES.includes(b.course) && !b.course_other) throw { message: 'Course is required' };
  if (!C.STUDENT_YEARS.includes(b.current_year)) throw { message: 'Current year is required' };
  const course = b.course === 'Other' && b.course_other ? V.sanitizeText(b.course_other) : b.course;
  const out = { college, course, current_year: b.current_year };
  if (b.roll_number) out.roll_number = V.sanitizeText(b.roll_number).slice(0, 30);
  if (b.student_id) out.student_id = V.sanitizeText(b.student_id).slice(0, 30);
  if (b.graduation_year) {
    const y = parseInt(b.graduation_year, 10);
    if (isNaN(y) || y < 1950 || y > 2100) throw { message: 'Invalid graduation year' };
    out.graduation_year = y;
  }
  if (b.linkedin) { const e = V.validateUrl(b.linkedin, true); if (e) throw { message: e }; out.linkedin = b.linkedin; }
  return out;
}

async function buildLawyer(b, uid) {
  const council = b.state_bar_council;
  const prefix = C.prefixForBarCouncil(council);
  if (!prefix) throw { message: 'Valid State Bar Council is required' };
  if (!C.PRACTICE_STATUS.includes(b.practice_status)) throw { message: 'Practice status is required' };
  const remainder = V.sanitizeText(b.enrollment_remainder || '');
  if (!remainder) throw { message: 'Enrollment number is required' };
  if (!/^[A-Za-z0-9/]+$/.test(remainder)) throw { message: 'Enrollment number must be alphanumeric with optional slashes' };
  const enrollment_number = `${prefix}/${remainder}`;
  if (enrollment_number.length > 30) throw { message: 'Enrollment number too long (max 30)' };

  const out = { state_bar_council: council, enrollment_number, practice_status: b.practice_status };
  if (b.experience !== undefined && b.experience !== '') {
    const ex = parseInt(b.experience, 10);
    if (isNaN(ex) || ex < 0 || ex > 60) throw { message: 'Experience must be 0-60 years' };
    out.experience = ex;
  }
  if (b.practice_areas) {
    const pa = Array.isArray(b.practice_areas) ? b.practice_areas : [];
    if (pa.length > 10) throw { message: 'Max 10 practice areas' };
    if (pa.some((x) => !C.PRACTICE_AREAS.includes(x))) throw { message: 'Invalid practice area' };
    out.practice_areas = pa;
  }
  if (b.courts) {
    const ct = Array.isArray(b.courts) ? b.courts : [];
    if (ct.some((x) => !C.COURTS.includes(x))) throw { message: 'Invalid court' };
    out.courts = ct;
  }
  if (b.chamber) out.chamber = V.sanitizeText(b.chamber);
  if (b.website) { const e = V.validateUrl(b.website); if (e) throw { message: e }; out.website = b.website; }
  if (b.linkedin) { const e = V.validateUrl(b.linkedin, true); if (e) throw { message: e }; out.linkedin = b.linkedin; }
  return out;
}

async function buildOrganization(b) {
  const org_name = V.sanitizeText(b.org_name || '');
  if (!org_name) throw { message: 'Organization name is required' };
  if (!C.ORG_TYPES.includes(b.org_type)) throw { message: 'Organization type is required' };
  if (!C.IDENTIFIER_TYPES.includes(b.identifier_type)) throw { message: 'Identifier type is required' };
  const reg = V.sanitizeText(b.registration_number || '').toUpperCase();
  const idErr = V.validateIdentifier(b.identifier_type, reg);
  if (idErr) throw { message: idErr };
  const rep = V.sanitizeText(b.rep_designation || '');
  if (!rep || rep.length > 80) throw { message: 'Representative designation is required (max 80)' };
  const out = { org_name, org_type: b.org_type, identifier_type: b.identifier_type, registration_number: reg, rep_designation: rep };
  if (b.website) { const e = V.validateUrl(b.website); if (e) throw { message: e }; out.website = b.website; }
  if (b.address) { const a = V.sanitizeText(b.address); if (a.length > 250) throw { message: 'Address max 250 chars' }; out.address = a; }
  if (b.city) out.city = V.sanitizeText(b.city);
  if (b.state) out.state = V.sanitizeText(b.state);
  return out;
}

async function getMe(req, res) {
  const uid = req.userId;
  const p = req.profile;
  let details = null;
  if (p && p.identity === 'law_student') details = (await admin.from('student_details').select('*').eq('profile_id', uid).maybeSingle()).data;
  else if (p && p.identity === 'lawyer') details = (await admin.from('lawyer_details').select('*').eq('profile_id', uid).maybeSingle()).data;
  else if (p && p.identity === 'organization') details = (await admin.from('organization_details').select('*').eq('profile_id', uid).maybeSingle()).data;
  const verif = (await admin.from('verifications').select('*').eq('profile_id', uid).eq('is_current', true).maybeSingle()).data;
  return ok(res, { profile: p, details, verification: verif, email: req.authUser.email });
}

async function updateProfile(req, res) {
  const uid = req.userId;
  const common = cleanCommon(req.body);
  if (common.error) return fail(res, 400, common.error);
  const upd = { ...common.out, updated_at: new Date().toISOString() };
  if (req.body.full_name) {
    const e = V.validateFullName(req.body.full_name); if (e) return fail(res, 400, e);
    upd.full_name = V.titleCase(req.body.full_name);
  }
  await admin.from('profiles').update(upd).eq('id', uid);

  // role-specific editable fields
  const identity = req.profile.identity;
  if (identity === 'lawyer') {
    const d = {};
    if (req.body.experience !== undefined && req.body.experience !== '') { const ex = parseInt(req.body.experience, 10); if (!isNaN(ex) && ex >= 0 && ex <= 60) d.experience = ex; }
    if (Array.isArray(req.body.practice_areas)) d.practice_areas = req.body.practice_areas.filter((x) => C.PRACTICE_AREAS.includes(x)).slice(0, 10);
    if (Array.isArray(req.body.courts)) d.courts = req.body.courts.filter((x) => C.COURTS.includes(x));
    if (req.body.chamber !== undefined) d.chamber = V.sanitizeText(req.body.chamber);
    if (req.body.website) { if (!V.validateUrl(req.body.website)) d.website = req.body.website; }
    if (req.body.linkedin) { if (!V.validateUrl(req.body.linkedin, true)) d.linkedin = req.body.linkedin; }
    if (Object.keys(d).length) await admin.from('lawyer_details').update(d).eq('profile_id', uid);
  } else if (identity === 'organization') {
    const d = {};
    if (req.body.website) { if (!V.validateUrl(req.body.website)) d.website = req.body.website; }
    if (req.body.address !== undefined) d.address = V.sanitizeText(req.body.address).slice(0, 250);
    if (req.body.city !== undefined) d.city = V.sanitizeText(req.body.city);
    if (req.body.state !== undefined) d.state = V.sanitizeText(req.body.state);
    if (Object.keys(d).length) await admin.from('organization_details').update(d).eq('profile_id', uid);
  } else if (identity === 'law_student') {
    const d = {};
    if (req.body.linkedin) { if (!V.validateUrl(req.body.linkedin, true)) d.linkedin = req.body.linkedin; }
    if (req.body.graduation_year) { const y = parseInt(req.body.graduation_year, 10); if (!isNaN(y)) d.graduation_year = y; }
    if (Object.keys(d).length) await admin.from('student_details').update(d).eq('profile_id', uid);
  }
  const { data: profile } = await admin.from('profiles').select('*').eq('id', uid).single();
  return ok(res, { profile }, 'Profile updated');
}

async function uploadAvatar(req, res) {
  if (!req.file) return fail(res, 400, 'No file uploaded');
  if (!IMAGE_TYPES.includes(req.file.mimetype)) return fail(res, 400, 'Only JPG, PNG, WEBP images allowed');
  if (req.file.size > 5 * 1024 * 1024) return fail(res, 400, 'Image must be under 5MB');
  const ext = req.file.mimetype.split('/')[1];
  const key = `${req.userId}/avatar.${ext}`;
  try {
    const urlPub = await uploadFile('avatars', key, req.file, true);
    const url = `${urlPub}?t=${Date.now()}`;
    await admin.from('profiles').update({ avatar_url: url }).eq('id', req.userId);
    return ok(res, { avatar_url: url }, 'Photo updated');
  } catch (e) { return fail(res, 500, 'Upload failed', e.message); }
}

async function deleteAccount(req, res) {
  const uid = req.userId;
  try { await require('../utils/deskIndexer').removeUserDocs(uid); } catch (e) { console.error('[legaldesk] storage cleanup', e.message); }
  await admin.from('profiles').delete().eq('id', uid);
  await admin.auth.admin.deleteUser(uid);
  return ok(res, null, 'Account deleted');
}

module.exports = { setupProfile, getMe, updateProfile, uploadAvatar, deleteAccount };

const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const { uploadFile, IMAGE_TYPES } = require('../utils/storage');
const DI = require('../utils/deskIndexer');

async function audit(actorId, action, targetType, targetId, detail) {
  await admin.from('admin_audit').insert({ actor_id: actorId, action, target_type: targetType, target_id: targetId ? String(targetId) : null, detail: detail || {} });
}

async function stats(req, res) {
  const c = async (t, f) => { let q = admin.from(t).select('id', { count: 'exact', head: true }); if (f) q = f(q); return (await q).count || 0; };
  const [users, courses, pendingVerif, pendingInst, banned, certs, books] = await Promise.all([
    c('profiles'),
    c('courses'),
    c('verifications', (q) => q.in('status', ['pending', 'under_review']).eq('is_current', true)),
    c('instructor_applications', (q) => q.in('status', ['pending', 'under_review']).eq('is_current', true)),
    c('profiles', (q) => q.eq('is_banned', true)),
    c('certificates'),
    c('library_books'),
  ]);
  const day = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const [jobs, posts, deskChats, deskDocs, deskKnowledge, usageRows] = await Promise.all([
    c('jobs'), c('posts'), c('desk_chats'), c('desk_documents'), c('desk_knowledge'),
    admin.from('desk_usage').select('count').eq('day', day),
  ]);
  const deskToday = (usageRows.data || []).reduce((a, r) => a + (r.count || 0), 0);
  // LegalEyes is not built yet. LegalDesk figures are counts only, never content.
  const stats = { users, courses, jobs, pending_verifications: pendingVerif, pending_instructors: pendingInst, banned, articles: 0, posts, certificates: certs, books, desk_chats: deskChats, desk_documents: deskDocs, desk_knowledge: deskKnowledge, desk_questions_today: deskToday, desk_active_users_today: (usageRows.data || []).length };
  const { data: recent } = await admin.from('admin_audit').select('*').order('created_at', { ascending: false }).limit(10);
  const actorIds = [...new Set((recent || []).map((r) => r.actor_id).filter(Boolean))];
  const { data: actors } = await admin.from('profiles').select('id,full_name').in('id', actorIds.length ? actorIds : ['00000000-0000-0000-0000-000000000000']);
  const amap = Object.fromEntries((actors || []).map((a) => [a.id, a.full_name]));
  (recent || []).forEach((r) => { r.actor_name = amap[r.actor_id] || 'System'; });
  return ok(res, { stats, recent: recent || [] });
}

async function listVerifications(req, res) {
  let q = admin.from('verifications').select('*, profiles(full_name,email,identity,username)').eq('is_current', true);
  if (req.query.status) q = q.eq('status', req.query.status);
  const { data } = await q.order('updated_at', { ascending: false });
  return ok(res, { verifications: data || [] });
}

async function listInstructorApps(req, res) {
  let q = admin.from('instructor_applications').select('*, profiles(full_name,email,identity,username)').eq('is_current', true);
  if (req.query.status) q = q.eq('status', req.query.status);
  const { data } = await q.order('updated_at', { ascending: false });
  return ok(res, { applications: data || [] });
}

async function listUsers(req, res) {
  const { data } = await admin.from('profiles').select('id,full_name,username,email,identity,is_superadmin,is_instructor,instructor_status,is_banned,created_at').order('created_at', { ascending: false }).limit(500);
  let users = data || [];
  // attach verification status
  const { data: verifs } = await admin.from('verifications').select('profile_id,status').eq('is_current', true);
  const vmap = Object.fromEntries((verifs || []).map((v) => [v.profile_id, v.status]));
  users.forEach((u) => { u.verification_status = vmap[u.id] || null; });
  if (req.query.identity) users = users.filter((u) => u.identity === req.query.identity);
  if (req.query.status === 'banned') users = users.filter((u) => u.is_banned);
  if (req.query.status === 'active') users = users.filter((u) => !u.is_banned);
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    users = users.filter((u) => (u.full_name || '').toLowerCase().includes(s) || (u.email || '').toLowerCase().includes(s) || (u.username || '').toLowerCase().includes(s));
  }
  return ok(res, { users });
}

async function listBanned(req, res) {
  const { data } = await admin.from('profiles').select('id,full_name,username,email,identity,updated_at').eq('is_banned', true).order('updated_at', { ascending: false });
  return ok(res, { users: data || [] });
}

async function getUserDetail(req, res) {
  const id = req.params.id;
  const { data: profile } = await admin.from('profiles').select('*').eq('id', id).maybeSingle();
  if (!profile) return fail(res, 404, 'User not found');
  let details = null;
  if (profile.identity === 'law_student') details = (await admin.from('student_details').select('*').eq('profile_id', id).maybeSingle()).data;
  else if (profile.identity === 'lawyer') details = (await admin.from('lawyer_details').select('*').eq('profile_id', id).maybeSingle()).data;
  else if (profile.identity === 'organization') details = (await admin.from('organization_details').select('*').eq('profile_id', id).maybeSingle()).data;
  const { data: verification } = await admin.from('verifications').select('*').eq('profile_id', id).eq('is_current', true).maybeSingle();
  const { data: instructorApp } = await admin.from('instructor_applications').select('*').eq('profile_id', id).eq('is_current', true).maybeSingle();
  const { data: courses } = await admin.from('courses').select('id,title,status,student_count').eq('instructor_id', id);
  const { count: enrolledCount } = await admin.from('enrollments').select('id', { count: 'exact', head: true }).eq('user_id', id);
  const { count: certCount } = await admin.from('certificates').select('id', { count: 'exact', head: true }).eq('user_id', id);
  // Privacy: message / LegalDesk content is NEVER exposed — counts only
  const cnt = async (t, col) => (await admin.from(t).select('id', { count: 'exact', head: true }).eq(col, id)).count || 0;
  const [messages_sent, legaldesk_chats, legaldesk_documents, posts, jobs] = await Promise.all([
    cnt('messages', 'sender_id'), cnt('desk_chats', 'user_id'), cnt('desk_documents', 'user_id'), cnt('posts', 'author_id'), cnt('jobs', 'poster_id'),
  ]);
  const metadata = { messages_sent, legaldesk_chats, legaldesk_documents, posts, jobs };
  return ok(res, { profile, details, verification: verification || null, instructor_application: instructorApp || null, courses: courses || [], stats: { enrolled: enrolledCount || 0, certificates: certCount || 0 }, metadata });
}

async function removeInstructor(req, res) {
  const { user_id } = req.body;
  const { data: p } = await admin.from('profiles').select('full_name').eq('id', user_id).maybeSingle();
  await admin.from('profiles').update({ is_instructor: false, instructor_status: 'none' }).eq('id', user_id);
  await audit(req.userId, 'remove_instructor', 'profile', user_id, { name: p ? p.full_name : null });
  return ok(res, null, 'Instructor status removed');
}

async function toggleBan(req, res) {
  const { user_id, banned } = req.body;
  const { data: p } = await admin.from('profiles').select('full_name,is_superadmin').eq('id', user_id).maybeSingle();
  if (p && p.is_superadmin) return fail(res, 403, 'Cannot ban a SuperAdmin');
  await admin.from('profiles').update({ is_banned: !!banned }).eq('id', user_id);
  await audit(req.userId, banned ? 'ban_user' : 'unban_user', 'profile', user_id, { name: p ? p.full_name : null });
  return ok(res, null, banned ? 'User banned' : 'User unbanned');
}

async function listCourses(req, res) {
  const { data } = await admin.from('courses').select('*, course_categories(name)').order('created_at', { ascending: false });
  const courses = data || [];
  const ids = [...new Set(courses.map((c) => c.instructor_id))];
  const { data: insts } = await admin.from('profiles').select('id,full_name').in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  const imap = Object.fromEntries((insts || []).map((i) => [i.id, i.full_name]));
  courses.forEach((c) => { c.instructor_name = imap[c.instructor_id] || 'Unknown'; });
  return ok(res, { courses });
}

async function archiveCourse(req, res) {
  const { data: c } = await admin.from('courses').select('title').eq('id', req.params.id).maybeSingle();
  await admin.from('courses').update({ status: 'archived', updated_at: new Date().toISOString() }).eq('id', req.params.id);
  await audit(req.userId, 'archive_course', 'course', req.params.id, { title: c ? c.title : null });
  await DI.safe('course', () => DI.removeCourse(req.params.id));
  return ok(res, null, 'Course archived');
}

async function unarchiveCourse(req, res) {
  const { data: c } = await admin.from('courses').select('title').eq('id', req.params.id).maybeSingle();
  await admin.from('courses').update({ status: 'draft', updated_at: new Date().toISOString() }).eq('id', req.params.id);
  await audit(req.userId, 'unarchive_course', 'course', req.params.id, { title: c ? c.title : null });
  return ok(res, null, 'Course restored to Draft — the instructor can republish it');
}

async function deleteCourse(req, res) {
  const { data: c } = await admin.from('courses').select('title').eq('id', req.params.id).maybeSingle();
  await admin.from('courses').delete().eq('id', req.params.id);
  await audit(req.userId, 'delete_course', 'course', req.params.id, { title: c ? c.title : null });
  await DI.safe('course', () => DI.removeCourse(req.params.id));
  return ok(res, null, 'Course permanently deleted');
}

async function listAudit(req, res) {
  let q = admin.from('admin_audit').select('*');
  if (req.query.action) q = q.eq('action', req.query.action);
  const { data } = await q.order('created_at', { ascending: false }).limit(300);
  const rows = data || [];
  const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))];
  const { data: actors } = await admin.from('profiles').select('id,full_name,email').in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  const amap = Object.fromEntries((actors || []).map((a) => [a.id, a.full_name]));
  rows.forEach((r) => { r.actor_name = amap[r.actor_id] || 'System'; });
  return ok(res, { audit: rows });
}

module.exports = { stats, listVerifications, listInstructorApps, listUsers, listBanned, getUserDetail, removeInstructor, toggleBan, listCourses, archiveCourse, unarchiveCourse, deleteCourse, listAudit, bulkBanUsers, bulkCourses, uploadAsset, reindexDesk };

// Rebuild LegalDesk platform knowledge (text fields only). Never touches user chats or documents.
async function reindexDesk(req, res) {
  try {
    const r = await DI.indexAll();
    await audit(req.userId, 'legaldesk_reindex', 'legaldesk', null, { rows: r.rows });
    return ok(res, r, `LegalDesk knowledge re-indexed (${r.rows} chunks)`);
  } catch (e) {
    console.error('[legaldesk-reindex]', e.message);
    return fail(res, 500, 'Re-indexing failed. Please try again.');
  }
}

// ---------- Bulk moderation ----------
async function bulkBanUsers(req, res) {
  const ids = Array.isArray(req.body.user_ids) ? req.body.user_ids : [];
  const banned = !!req.body.banned;
  if (!ids.length) return fail(res, 400, 'No users selected');
  // never ban a superadmin
  const { data: admins } = await admin.from('profiles').select('id').in('id', ids).eq('is_superadmin', true);
  const adminIds = new Set((admins || []).map((a) => a.id));
  const targets = ids.filter((id) => !adminIds.has(id));
  if (!targets.length) return fail(res, 400, 'Selected users cannot be banned');
  await admin.from('profiles').update({ is_banned: banned }).in('id', targets);
  await audit(req.userId, banned ? 'bulk_ban_users' : 'bulk_unban_users', 'profile', null, { count: targets.length });
  return ok(res, { affected: targets.length, skipped: ids.length - targets.length }, `${targets.length} account(s) ${banned ? 'banned' : 'unbanned'}`);
}

async function bulkCourses(req, res) {
  const ids = Array.isArray(req.body.course_ids) ? req.body.course_ids : [];
  const action = req.body.action;
  if (!ids.length) return fail(res, 400, 'No courses selected');
  if (action === 'archive') {
    await admin.from('courses').update({ status: 'archived', updated_at: new Date().toISOString() }).in('id', ids);
    await audit(req.userId, 'bulk_archive_courses', 'course', null, { count: ids.length });
    for (const id of ids) await DI.safe('course', () => DI.removeCourse(id));
    return ok(res, { affected: ids.length }, `${ids.length} course(s) archived`);
  }
  if (action === 'delete') {
    await admin.from('courses').delete().in('id', ids);
    await audit(req.userId, 'bulk_delete_courses', 'course', null, { count: ids.length });
    for (const id of ids) await DI.safe('course', () => DI.removeCourse(id));
    return ok(res, { affected: ids.length }, `${ids.length} course(s) deleted`);
  }
  return fail(res, 400, 'Invalid bulk action');
}

// ---------- Library asset upload (cover image / PDF) ----------
async function uploadAsset(req, res) {
  if (!req.file) return fail(res, 400, 'No file uploaded');
  const type = req.body.type || req.query.type;
  if (type === 'cover') {
    if (!IMAGE_TYPES.includes(req.file.mimetype)) return fail(res, 400, 'Cover must be JPG, PNG or WEBP');
  } else if (type === 'book') {
    if (req.file.mimetype !== 'application/pdf') return fail(res, 400, 'Book file must be a PDF');
  } else {
    return fail(res, 400, 'Invalid upload type');
  }
  const ext = (req.file.originalname.split('.').pop() || (type === 'cover' ? 'png' : 'pdf')).toLowerCase();
  const key = `${type}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  try {
    const url = await uploadFile('library-books', key, req.file, true);
    return ok(res, { url }, 'Uploaded');
  } catch (e) { return fail(res, 500, 'Upload failed', e.message); }
}

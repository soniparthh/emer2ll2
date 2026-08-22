const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');

async function dashboard(req, res) {
  const uid = req.userId;
  const { count: enrolled } = await admin.from('enrollments').select('id', { count: 'exact', head: true }).eq('user_id', uid);
  const { count: certs } = await admin.from('certificates').select('id', { count: 'exact', head: true }).eq('user_id', uid);
  const { data: inProgress } = await admin.from('enrollments').select('*, courses(title,thumbnail_url)').eq('user_id', uid).lt('progress', 100).order('enrolled_at', { ascending: false }).limit(4);
  const { count: unread } = await admin.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('read', false);

  const stats = { enrolled: enrolled || 0, certificates: certs || 0, unread: unread || 0 };
  if (req.profile.is_instructor && req.profile.instructor_status === 'approved') {
    const { count: myCourses } = await admin.from('courses').select('id', { count: 'exact', head: true }).eq('instructor_id', uid);
    const { data: mine } = await admin.from('courses').select('id,student_count').eq('instructor_id', uid);
    stats.my_courses = myCourses || 0;
    stats.total_students = (mine || []).reduce((s, c) => s + (c.student_count || 0), 0);
  }
  return ok(res, { stats, continue_learning: inProgress || [] });
}

async function listBookmarks(req, res) {
  const { data } = await admin.from('bookmarks').select('*').eq('user_id', req.userId).order('created_at', { ascending: false });
  return ok(res, { bookmarks: data || [] });
}
async function toggleBookmark(req, res) {
  const { item_type, item_id } = req.body;
  if (!item_type || !item_id) return fail(res, 400, 'item_type and item_id required');
  const { data: existing } = await admin.from('bookmarks').select('id').eq('user_id', req.userId).eq('item_type', item_type).eq('item_id', item_id).maybeSingle();
  if (existing) { await admin.from('bookmarks').delete().eq('id', existing.id); return ok(res, { bookmarked: false }, 'Bookmark removed'); }
  await admin.from('bookmarks').insert({ user_id: req.userId, item_type, item_id });
  return ok(res, { bookmarked: true }, 'Bookmarked');
}

async function listNotifications(req, res) {
  const { data } = await admin.from('notifications').select('*').eq('user_id', req.userId).order('created_at', { ascending: false }).limit(50);
  const { count } = await admin.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', req.userId).eq('read', false);
  return ok(res, { notifications: data || [], unread: count || 0 });
}
async function markRead(req, res) {
  if (req.params.id === 'all') await admin.from('notifications').update({ read: true }).eq('user_id', req.userId);
  else await admin.from('notifications').update({ read: true }).eq('user_id', req.userId).eq('id', req.params.id);
  return ok(res, null, 'Marked read');
}

module.exports = { dashboard, listBookmarks, toggleBookmark, listNotifications, markRead };

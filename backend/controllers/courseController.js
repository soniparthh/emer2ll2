const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const { recomputeProgress, recomputeRating } = require('../services/learnService');

async function listCategories(req, res) {
  const { data } = await admin.from('course_categories').select('*').order('name');
  return ok(res, { categories: data || [] });
}

async function listCourses(req, res) {
  let q = admin.from('courses').select('*, course_categories(name,color)').eq('status', 'published');
  if (req.query.category) q = q.eq('category_id', req.query.category);
  if (req.query.difficulty) q = q.eq('difficulty', req.query.difficulty);
  if (req.query.access_type) q = q.eq('access_type', req.query.access_type);
  const { data } = await q.order('created_at', { ascending: false });
  let courses = data || [];
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    courses = courses.filter((c) => c.title.toLowerCase().includes(s) || (c.description || '').toLowerCase().includes(s));
  }
  // attach instructor names
  const ids = [...new Set(courses.map((c) => c.instructor_id))];
  const { data: insts } = await admin.from('profiles').select('id,full_name').in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  const map = Object.fromEntries((insts || []).map((i) => [i.id, i.full_name]));
  courses.forEach((c) => { c.instructor_name = map[c.instructor_id] || 'LegalLens'; });
  return ok(res, { courses });
}

async function getCourse(req, res) {
  const uid = req.userId;
  const { data: course } = await admin.from('courses').select('*, course_categories(name,color)').eq('id', req.params.id).maybeSingle();
  if (!course) return fail(res, 404, 'Course not found');
  if (course.status !== 'published' && course.instructor_id !== uid && !req.profile.is_superadmin) return fail(res, 404, 'Course not found');

  const { data: instructor } = await admin.from('profiles').select('full_name,avatar_url,bio').eq('id', course.instructor_id).maybeSingle();
  const { data: lessons } = await admin.from('lessons').select('id,title,order_index').eq('course_id', course.id).order('order_index');
  const { data: quizzes } = await admin.from('quizzes').select('id,title,lesson_id,passing_percentage').eq('course_id', course.id);
  const { data: enrollment } = await admin.from('enrollments').select('*').eq('user_id', uid).eq('course_id', course.id).maybeSingle();
  const { data: ratings } = await admin.from('course_ratings').select('rating,review,created_at,user_id').eq('course_id', course.id).order('created_at', { ascending: false });
  const ratingUserIds = [...new Set((ratings || []).map((r) => r.user_id).filter(Boolean))];
  const { data: rUsers } = await admin.from('profiles').select('id,full_name,avatar_url').in('id', ratingUserIds.length ? ratingUserIds : ['00000000-0000-0000-0000-000000000000']);
  const rmap = Object.fromEntries((rUsers || []).map((u) => [u.id, u]));
  (ratings || []).forEach((r) => { const u = rmap[r.user_id]; r.reviewer_name = u ? u.full_name : 'LegalLens Member'; r.reviewer_avatar = u ? u.avatar_url : null; });

  let progress = null;
  if (enrollment) {
    const { data: lp } = await admin.from('lesson_progress').select('lesson_id,completed').eq('user_id', uid).eq('course_id', course.id);
    progress = { completed_lessons: (lp || []).filter((x) => x.completed).map((x) => x.lesson_id), percent: enrollment.progress };
  }
  const { data: myCert } = await admin.from('certificates').select('cert_id').eq('user_id', uid).eq('course_id', course.id).maybeSingle();

  course.instructor = instructor;
  return ok(res, {
    course, lessons: lessons || [], quizzes: quizzes || [], enrollment: enrollment || null,
    progress, ratings: ratings || [], certificate: myCert || null,
    can_access: course.access_type === 'free_open' || !!enrollment,
  });
}

async function enroll(req, res) {
  const uid = req.userId;
  const { data: course } = await admin.from('courses').select('*').eq('id', req.params.id).eq('status', 'published').maybeSingle();
  if (!course) return fail(res, 404, 'Course not found');
  const { data: existing } = await admin.from('enrollments').select('id').eq('user_id', uid).eq('course_id', course.id).maybeSingle();
  if (existing) return ok(res, { enrollment: existing }, 'Already enrolled');
  const { data: enr, error } = await admin.from('enrollments').insert({ user_id: uid, course_id: course.id }).select().single();
  if (error) return fail(res, 500, 'Enrollment failed', error.message);
  await admin.from('courses').update({ student_count: (course.student_count || 0) + 1 }).eq('id', course.id);
  return ok(res, { enrollment: enr }, 'Enrolled successfully');
}

async function myCourses(req, res) {
  const uid = req.userId;
  const { data: enrs } = await admin.from('enrollments').select('*, courses(*, course_categories(name,color))').eq('user_id', uid).order('enrolled_at', { ascending: false });
  return ok(res, { enrollments: enrs || [] });
}

async function rateCourse(req, res) {
  const uid = req.userId;
  const courseId = req.params.id;
  const rating = parseInt(req.body.rating, 10);
  if (isNaN(rating) || rating < 1 || rating > 5) return fail(res, 400, 'Rating must be 1-5');
  const review = V.sanitizeText(req.body.review || '');
  if (V.isUnsafe(review)) return fail(res, 400, 'Review contains invalid content');
  const { data: enr } = await admin.from('enrollments').select('id').eq('user_id', uid).eq('course_id', courseId).maybeSingle();
  if (!enr) return fail(res, 403, 'Enroll before rating');
  const { error } = await admin.from('course_ratings').upsert({ user_id: uid, course_id: courseId, rating, review }, { onConflict: 'user_id,course_id' });
  if (error) return fail(res, 500, 'Could not save rating', error.message);
  await recomputeRating(courseId);
  return ok(res, null, 'Rating saved');
}

module.exports = { listCategories, listCourses, getCourse, enroll, myCourses, rateCourse };

const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const { recomputeProgress, maybeIssueCertificate } = require('../services/learnService');

async function canAccessCourse(uid, profile, course) {
  if (!course || course.status !== 'published') {
    if (course && (course.instructor_id === uid || profile.is_superadmin)) return true;
    return false;
  }
  if (course.access_type === 'free_open') return true;
  const { data: enr } = await admin.from('enrollments').select('id').eq('user_id', uid).eq('course_id', course.id).maybeSingle();
  return !!enr;
}

async function getLesson(req, res) {
  const uid = req.userId;
  const { data: lesson } = await admin.from('lessons').select('*').eq('id', req.params.id).maybeSingle();
  if (!lesson) return fail(res, 404, 'Lesson not found');
  const { data: course } = await admin.from('courses').select('*').eq('id', lesson.course_id).maybeSingle();
  if (!(await canAccessCourse(uid, req.profile, course))) return fail(res, 403, 'Enroll to access this lesson');

  const { data: siblings } = await admin.from('lessons').select('id,order_index').eq('course_id', lesson.course_id).order('order_index');
  const idx = siblings.findIndex((s) => s.id === lesson.id);
  const { data: lp } = await admin.from('lesson_progress').select('completed').eq('user_id', uid).eq('lesson_id', lesson.id).maybeSingle();
  const { data: quizzes } = await admin.from('quizzes').select('id,title,passing_percentage').eq('lesson_id', lesson.id);

  return ok(res, {
    lesson,
    course: { id: course.id, title: course.title },
    prev: idx > 0 ? siblings[idx - 1].id : null,
    next: idx < siblings.length - 1 ? siblings[idx + 1].id : null,
    completed: lp ? lp.completed : false,
    quizzes: quizzes || [],
  });
}

async function completeLesson(req, res) {
  const uid = req.userId;
  const { data: lesson } = await admin.from('lessons').select('*').eq('id', req.params.id).maybeSingle();
  if (!lesson) return fail(res, 404, 'Lesson not found');
  const { data: course } = await admin.from('courses').select('*').eq('id', lesson.course_id).maybeSingle();
  if (!(await canAccessCourse(uid, req.profile, course))) return fail(res, 403, 'Not authorized');

  // ensure enrollment exists for progress tracking (free_open auto-enrolls on progress)
  const { data: enr } = await admin.from('enrollments').select('id').eq('user_id', uid).eq('course_id', course.id).maybeSingle();
  if (!enr) await admin.from('enrollments').insert({ user_id: uid, course_id: course.id });

  await admin.from('lesson_progress').upsert(
    { user_id: uid, lesson_id: lesson.id, course_id: course.id, completed: true, completed_at: new Date().toISOString() },
    { onConflict: 'user_id,lesson_id' }
  );
  const prog = await recomputeProgress(uid, course.id);
  const cert = await maybeIssueCertificate(uid, course.id);
  return ok(res, { progress: prog, certificate: cert }, 'Lesson completed');
}

module.exports = { getLesson, completeLesson, canAccessCourse };

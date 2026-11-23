const { admin } = require('../config/supabase');

function certId() {
  return 'LL-' + Math.random().toString(36).slice(2, 8).toUpperCase() + '-' + Date.now().toString(36).slice(-4).toUpperCase();
}

async function recomputeProgress(uid, courseId) {
  const { data: lessons } = await admin.from('lessons').select('id').eq('course_id', courseId);
  const total = (lessons || []).length;
  const { data: done } = await admin.from('lesson_progress').select('id').eq('user_id', uid).eq('course_id', courseId).eq('completed', true);
  const completed = (done || []).length;
  const progress = total ? Math.round((completed / total) * 100) : 0;
  await admin.from('enrollments').update({ progress }).eq('user_id', uid).eq('course_id', courseId);
  return { total, completed, progress };
}

async function recomputeRating(courseId) {
  const { data: ratings } = await admin.from('course_ratings').select('rating').eq('course_id', courseId);
  const count = (ratings || []).length;
  const avg = count ? (ratings.reduce((s, r) => s + r.rating, 0) / count) : 0;
  await admin.from('courses').update({ rating_avg: Math.round(avg * 10) / 10, rating_count: count }).eq('id', courseId);
}

// Certificate issued when all lessons completed AND every quiz has a passing attempt.
async function maybeIssueCertificate(uid, courseId) {
  const { data: existing } = await admin.from('certificates').select('id').eq('user_id', uid).eq('course_id', courseId).maybeSingle();
  if (existing) return null;

  const { total, completed } = await recomputeProgress(uid, courseId);
  if (total === 0 || completed < total) return null;

  const { data: quizzes } = await admin.from('quizzes').select('id').eq('course_id', courseId);
  for (const q of quizzes || []) {
    const { data: passed } = await admin.from('quiz_attempts').select('id').eq('user_id', uid).eq('quiz_id', q.id).eq('passed', true).limit(1);
    if (!passed || !passed.length) return null;
  }

  const { data: course } = await admin.from('courses').select('title,instructor_id').eq('id', courseId).single();
  const { data: student } = await admin.from('profiles').select('full_name').eq('id', uid).single();
  const { data: instructor } = await admin.from('profiles').select('full_name').eq('id', course.instructor_id).maybeSingle();

  const { data: cert } = await admin.from('certificates').insert({
    cert_id: certId(), user_id: uid, course_id: courseId,
    student_name: student.full_name, course_title: course.title,
    instructor_name: instructor ? instructor.full_name : 'LegalLens',
  }).select().single();
  await admin.from('notifications').insert({ user_id: uid, type: 'certificate', title: 'Certificate earned!', body: `You completed "${course.title}"` });
  return cert;
}

module.exports = { certId, recomputeProgress, recomputeRating, maybeIssueCertificate };

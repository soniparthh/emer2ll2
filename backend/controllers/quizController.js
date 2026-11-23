const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const { canAccessCourse } = require('./lessonController');
const { maybeIssueCertificate } = require('../services/learnService');

async function getQuiz(req, res) {
  const uid = req.userId;
  const { data: quiz } = await admin.from('quizzes').select('*').eq('id', req.params.id).maybeSingle();
  if (!quiz) return fail(res, 404, 'Quiz not found');
  const { data: course } = await admin.from('courses').select('*').eq('id', quiz.course_id).maybeSingle();
  if (!(await canAccessCourse(uid, req.profile, course))) return fail(res, 403, 'Not authorized');
  const { data: questions } = await admin.from('quiz_questions').select('id,question,options,order_index').eq('quiz_id', quiz.id).order('order_index');
  return ok(res, { quiz, questions: questions || [] }); // correct answers never sent to client
}

async function submitQuiz(req, res) {
  const uid = req.userId;
  const { data: quiz } = await admin.from('quizzes').select('*').eq('id', req.params.id).maybeSingle();
  if (!quiz) return fail(res, 404, 'Quiz not found');
  const { data: course } = await admin.from('courses').select('*').eq('id', quiz.course_id).maybeSingle();
  if (!(await canAccessCourse(uid, req.profile, course))) return fail(res, 403, 'Not authorized');

  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  const { data: questions } = await admin.from('quiz_questions').select('id,correct_index').eq('quiz_id', quiz.id);
  let correct = 0;
  const answerMap = Object.fromEntries(answers.map((a) => [a.question_id, a.selected_index]));
  questions.forEach((q) => { if (answerMap[q.id] === q.correct_index) correct++; });
  const total = questions.length || 1;
  const score = Math.round((correct / total) * 100);
  const passed = score >= quiz.passing_percentage;

  await admin.from('quiz_attempts').insert({ user_id: uid, quiz_id: quiz.id, course_id: course.id, score, passed, answers });
  let cert = null;
  if (passed) cert = await maybeIssueCertificate(uid, course.id);
  return ok(res, { score, passed, correct, total, passing_percentage: quiz.passing_percentage, certificate: cert }, passed ? 'Quiz passed' : 'Quiz failed — you can retake it');
}

module.exports = { getQuiz, submitQuiz };

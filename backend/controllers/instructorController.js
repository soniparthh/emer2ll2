const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const DI = require('../utils/deskIndexer');
const C = require('../utils/constants');
const { uploadFile, DOC_TYPES, IMAGE_TYPES } = require('../utils/storage');

// ---------- Instructor application ----------
async function apply(req, res) {
  const uid = req.userId;
  const description = V.sanitizeText(req.body.description || '');
  if (V.isUnsafe(description)) return fail(res, 400, 'Description contains invalid content');
  if (!description) return fail(res, 400, 'Description is required');
  const words = description.split(/\s+/).filter(Boolean).length;
  if (words > 200) return fail(res, 400, 'Description must be 200 words or fewer');

  // cannot apply while a previous one is Pending/Under Review
  const { data: current } = await admin.from('instructor_applications').select('*').eq('profile_id', uid).eq('is_current', true).maybeSingle();
  if (current && ['pending', 'under_review'].includes(current.status)) {
    return fail(res, 409, 'You already have an application under review');
  }
  if (req.profile.is_instructor && req.profile.instructor_status === 'approved') {
    return fail(res, 409, 'You are already an approved instructor');
  }

  let resume_url = null;
  if (req.file) {
    if (!DOC_TYPES.includes(req.file.mimetype)) return fail(res, 400, 'Resume must be PDF, DOC, DOCX, JPG or PNG');
    const ext = (req.file.originalname.split('.').pop() || 'pdf').toLowerCase();
    try { resume_url = await uploadFile('resumes', `${uid}/instructor-${Date.now()}.${ext}`, req.file, false); }
    catch (e) { return fail(res, 500, 'Resume upload failed', e.message); }
  }

  const prefilled = {
    full_name: req.profile.full_name, username: req.profile.username,
    identity: req.profile.identity, bio: req.profile.bio,
  };
  if (current) await admin.from('instructor_applications').update({ is_current: false }).eq('id', current.id);
  const { data: app, error } = await admin.from('instructor_applications').insert({
    profile_id: uid, description, resume_url, prefilled, status: 'pending', is_current: true,
  }).select().single();
  if (error) return fail(res, 500, 'Application failed', error.message);
  await admin.from('profiles').update({ instructor_status: 'pending' }).eq('id', uid);
  return ok(res, { application: app }, 'Instructor application submitted');
}

async function getStatus(req, res) {
  const { data: current } = await admin.from('instructor_applications').select('*').eq('profile_id', req.userId).eq('is_current', true).maybeSingle();
  return ok(res, {
    is_instructor: req.profile.is_instructor,
    instructor_status: req.profile.instructor_status,
    application: current || null,
    prefill: { full_name: req.profile.full_name, username: req.profile.username, identity: req.profile.identity, bio: req.profile.bio },
  });
}

async function adminReviewInstructor(req, res) {
  const { application_id, decision, note } = req.body;
  const { data: app } = await admin.from('instructor_applications').select('*').eq('id', application_id).maybeSingle();
  if (!app) return fail(res, 404, 'Application not found');
  const map = { approve: 'approved', reject: 'rejected', resubmission: 'resubmission_required', under_review: 'under_review' };
  const status = map[decision];
  if (!status) return fail(res, 400, 'Invalid decision');
  await admin.from('instructor_applications').update({ status, review_note: note || null, updated_at: new Date().toISOString() }).eq('id', application_id);
  const profUpd = { instructor_status: status };
  if (status === 'approved') profUpd.is_instructor = true;
  await admin.from('profiles').update(profUpd).eq('id', app.profile_id);
  await admin.from('notifications').insert({ user_id: app.profile_id, type: 'instructor', title: 'Instructor application update', body: `Your application is now: ${status.replace('_', ' ')}` });
  await admin.from('admin_audit').insert({ actor_id: req.userId, action: 'instructor_review', target_type: 'instructor_application', target_id: application_id, detail: { status } });
  return ok(res, null, 'Instructor application updated');
}

// ---------- Course management (approved instructors) ----------
async function createCourse(req, res) {
  const b = req.body;
  const title = V.sanitizeText(b.title || '');
  if (!title) return fail(res, 400, 'Title is required');
  const insert = {
    instructor_id: req.userId, title,
    description: V.sanitizeText(b.description || ''),
    category_id: b.category_id || null,
    difficulty: C.DIFFICULTIES.includes(b.difficulty) ? b.difficulty : 'beginner',
    duration: V.sanitizeText(b.duration || ''),
    language: b.language || 'English',
    thumbnail_url: b.thumbnail_url || null,
    access_type: C.ACCESS_TYPES.includes(b.access_type) ? b.access_type : 'restricted',
    status: 'draft',
  };
  const { data, error } = await admin.from('courses').insert(insert).select().single();
  if (error) return fail(res, 500, 'Could not create course', error.message);
  return ok(res, { course: data }, 'Course created');
}

async function assertOwner(uid, courseId) {
  const { data } = await admin.from('courses').select('id,instructor_id').eq('id', courseId).maybeSingle();
  return data && data.instructor_id === uid ? data : null;
}

async function updateCourse(req, res) {
  const owned = await assertOwner(req.userId, req.params.id);
  if (!owned) return fail(res, 403, 'You cannot edit this course');
  const { data: cur } = await admin.from('courses').select('status').eq('id', req.params.id).single();
  const published = cur && cur.status === 'published';
  const b = req.body; const upd = { updated_at: new Date().toISOString() };
  // Once published, title and description (bio) are locked; everything else stays editable.
  if (!published) {
    if (b.title !== undefined) upd.title = V.sanitizeText(b.title);
    if (b.description !== undefined) upd.description = V.sanitizeText(b.description);
  }
  if (b.duration !== undefined) upd.duration = V.sanitizeText(b.duration);
  if (b.category_id !== undefined) upd.category_id = b.category_id || null;
  if (C.DIFFICULTIES.includes(b.difficulty)) upd.difficulty = b.difficulty;
  if (C.ACCESS_TYPES.includes(b.access_type)) upd.access_type = b.access_type;
  if (b.language) upd.language = b.language;
  if (b.thumbnail_url !== undefined) upd.thumbnail_url = b.thumbnail_url;
  const { data, error } = await admin.from('courses').update(upd).eq('id', req.params.id).select().single();
  if (error) return fail(res, 500, 'Update failed', error.message);
  await DI.safe('course', () => DI.indexCourse(req.params.id));
  return ok(res, { course: data, locked: published }, published ? 'Course updated (title & description are locked after publishing)' : 'Course updated');
}

async function uploadThumbnail(req, res) {
  if (!req.file) return fail(res, 400, 'No file uploaded');
  if (!IMAGE_TYPES.includes(req.file.mimetype)) return fail(res, 400, 'Thumbnail must be JPG, PNG or WEBP');
  const ext = (req.file.originalname.split('.').pop() || 'png').toLowerCase();
  const key = `thumbnails/${req.userId}/${Date.now()}.${ext}`;
  try { const url = await uploadFile('course-content', key, req.file, true); return ok(res, { url }, 'Uploaded'); }
  catch (e) { return fail(res, 500, 'Upload failed', e.message); }
}

async function setStatus(req, res) {
  if (!(await assertOwner(req.userId, req.params.id))) return fail(res, 403, 'Not authorized');
  const status = req.body.status;
  if (!['draft', 'published', 'archived'].includes(status)) return fail(res, 400, 'Invalid status');
  await admin.from('courses').update({ status, updated_at: new Date().toISOString() }).eq('id', req.params.id);
  await DI.safe('course', () => DI.indexCourse(req.params.id));
  return ok(res, null, `Course ${status}`);
}

async function listMyCourses(req, res) {
  const { data } = await admin.from('courses').select('*, course_categories(name,color)').eq('instructor_id', req.userId).order('created_at', { ascending: false });
  return ok(res, { courses: data || [] });
}

async function getMyCourse(req, res) {
  const course = await assertOwner(req.userId, req.params.id);
  if (!course) return fail(res, 403, 'Not authorized');
  const { data: full } = await admin.from('courses').select('*').eq('id', req.params.id).single();
  const { data: lessons } = await admin.from('lessons').select('*').eq('course_id', req.params.id).order('order_index');
  const { data: quizzes } = await admin.from('quizzes').select('*').eq('course_id', req.params.id);
  for (const q of quizzes || []) {
    q.questions = (await admin.from('quiz_questions').select('*').eq('quiz_id', q.id).order('order_index')).data || [];
  }
  return ok(res, { course: full, lessons: lessons || [], quizzes: quizzes || [] });
}

async function addLesson(req, res) {
  if (!(await assertOwner(req.userId, req.params.id))) return fail(res, 403, 'Not authorized');
  const b = req.body;
  const { count } = await admin.from('lessons').select('id', { count: 'exact', head: true }).eq('course_id', req.params.id);
  const { data, error } = await admin.from('lessons').insert({
    course_id: req.params.id, title: V.sanitizeText(b.title || 'Untitled lesson'),
    order_index: b.order_index != null ? b.order_index : (count || 0),
    video_url: b.video_url || null, notes: V.sanitizeText(b.notes || ''),
    resources: Array.isArray(b.resources) ? b.resources : [],
  }).select().single();
  if (error) return fail(res, 500, 'Could not add lesson', error.message);
  await DI.safe('lesson', () => DI.indexLesson(data.id));
  return ok(res, { lesson: data }, 'Lesson added');
}

async function updateLesson(req, res) {
  const { data: lesson } = await admin.from('lessons').select('*, courses(instructor_id)').eq('id', req.params.lessonId).maybeSingle();
  if (!lesson || lesson.courses.instructor_id !== req.userId) return fail(res, 403, 'Not authorized');
  const b = req.body; const upd = {};
  if (b.title !== undefined) upd.title = V.sanitizeText(b.title);
  if (b.video_url !== undefined) upd.video_url = b.video_url;
  if (b.notes !== undefined) upd.notes = V.sanitizeText(b.notes);
  if (b.order_index !== undefined) upd.order_index = b.order_index;
  if (Array.isArray(b.resources)) upd.resources = b.resources;
  await admin.from('lessons').update(upd).eq('id', req.params.lessonId);
  await DI.safe('lesson', () => DI.indexLesson(req.params.lessonId));
  return ok(res, null, 'Lesson updated');
}

async function deleteLesson(req, res) {
  const { data: lesson } = await admin.from('lessons').select('*, courses(instructor_id)').eq('id', req.params.lessonId).maybeSingle();
  if (!lesson || lesson.courses.instructor_id !== req.userId) return fail(res, 403, 'Not authorized');
  await admin.from('lessons').delete().eq('id', req.params.lessonId);
  await DI.safe('lesson', () => DI.removeLesson(req.params.lessonId));
  return ok(res, null, 'Lesson deleted');
}

async function addQuiz(req, res) {
  if (!(await assertOwner(req.userId, req.params.id))) return fail(res, 403, 'Not authorized');
  const b = req.body;
  const { data: quiz, error } = await admin.from('quizzes').insert({
    course_id: req.params.id, lesson_id: b.lesson_id || null,
    title: V.sanitizeText(b.title || 'Quiz'), passing_percentage: parseInt(b.passing_percentage, 10) || 60,
  }).select().single();
  if (error) return fail(res, 500, 'Could not create quiz', error.message);
  const questions = Array.isArray(b.questions) ? b.questions : [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    await admin.from('quiz_questions').insert({
      quiz_id: quiz.id, question: V.sanitizeText(q.question || ''),
      options: Array.isArray(q.options) ? q.options : [], correct_index: parseInt(q.correct_index, 10) || 0, order_index: i,
    });
  }
  return ok(res, { quiz }, 'Quiz created');
}

async function deleteQuiz(req, res) {
  const { data: quiz } = await admin.from('quizzes').select('*, courses(instructor_id)').eq('id', req.params.quizId).maybeSingle();
  if (!quiz || quiz.courses.instructor_id !== req.userId) return fail(res, 403, 'Not authorized');
  await admin.from('quizzes').delete().eq('id', req.params.quizId);
  return ok(res, null, 'Quiz deleted');
}

module.exports = {
  apply, getStatus, adminReviewInstructor,
  createCourse, updateCourse, setStatus, listMyCourses, getMyCourse, uploadThumbnail,
  addLesson, updateLesson, deleteLesson, addQuiz, deleteQuiz,
};

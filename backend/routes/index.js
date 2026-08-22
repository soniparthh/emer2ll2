const express = require('express');
const router = express.Router();
const { upload } = require('../middleware/upload');
const { requireAuth, requireProfile } = require('../middleware/auth');
const { requireSuperadmin, requireInstructor } = require('../middleware/role');

const auth = require('../controllers/authController');
const profile = require('../controllers/profileController');
const verif = require('../controllers/verificationController');
const meta = require('../controllers/metaController');
const course = require('../controllers/courseController');
const lesson = require('../controllers/lessonController');
const quiz = require('../controllers/quizController');
const cert = require('../controllers/certificateController');
const library = require('../controllers/libraryController');
const inst = require('../controllers/instructorController');
const shared = require('../controllers/sharedController');

// ---------- Public ----------
router.get('/health', (req, res) => res.json({ status: 'success', message: 'LegalLens API up', data: { ts: Date.now() } }));
router.get('/meta', meta.meta);
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/logout', auth.logout);
router.post('/auth/forgot-password', auth.forgotPassword);
router.post('/auth/reset-password', auth.resetPassword);

// ---------- Authenticated (profile may be incomplete) ----------
router.get('/auth/session', requireAuth, auth.session);
router.get('/profile/me', requireAuth, profile.getMe);
router.post('/profile/setup', requireAuth, profile.setupProfile);
router.put('/profile', requireAuth, requireProfile, profile.updateProfile);
router.post('/profile/avatar', requireAuth, upload.single('photo'), profile.uploadAvatar);
router.delete('/profile', requireAuth, requireProfile, profile.deleteAccount);

// ---------- Verification ----------
router.get('/verification/me', requireAuth, requireProfile, verif.getMine);
router.post('/verification/submit', requireAuth, requireProfile, upload.single('document'), verif.submit);
router.post('/verification/review', requireAuth, requireProfile, requireSuperadmin, verif.adminReview);

// ---------- LegalLearn: Courses ----------
router.get('/courses/categories', requireAuth, requireProfile, course.listCategories);
router.get('/courses/mine', requireAuth, requireProfile, course.myCourses);
router.get('/courses', requireAuth, requireProfile, course.listCourses);
router.get('/courses/:id', requireAuth, requireProfile, course.getCourse);
router.post('/courses/:id/enroll', requireAuth, requireProfile, course.enroll);
router.post('/courses/:id/rate', requireAuth, requireProfile, course.rateCourse);

// ---------- Lessons / Quizzes ----------
router.get('/lessons/:id', requireAuth, requireProfile, lesson.getLesson);
router.post('/lessons/:id/complete', requireAuth, requireProfile, lesson.completeLesson);
router.get('/quizzes/:id', requireAuth, requireProfile, quiz.getQuiz);
router.post('/quizzes/:id/submit', requireAuth, requireProfile, quiz.submitQuiz);

// ---------- Certificates ----------
router.get('/certificates', requireAuth, requireProfile, cert.myCertificates);
router.get('/certificates/:certId', requireAuth, requireProfile, cert.getCertificate);

// ---------- Library ----------
router.get('/library/categories', requireAuth, requireProfile, library.listCategories);
router.get('/library/books', requireAuth, requireProfile, library.listBooks);
router.get('/library/books/:id', requireAuth, requireProfile, library.getBook);
router.post('/library/books', requireAuth, requireProfile, requireSuperadmin, library.adminCreateBook);

// ---------- Instructor Studio ----------
router.get('/instructor/status', requireAuth, requireProfile, inst.getStatus);
router.post('/instructor/apply', requireAuth, requireProfile, upload.single('resume'), inst.apply);
router.post('/instructor/review', requireAuth, requireProfile, requireSuperadmin, inst.adminReviewInstructor);
router.get('/instructor/courses', requireAuth, requireProfile, requireInstructor, inst.listMyCourses);
router.post('/instructor/courses', requireAuth, requireProfile, requireInstructor, inst.createCourse);
router.get('/instructor/courses/:id', requireAuth, requireProfile, requireInstructor, inst.getMyCourse);
router.put('/instructor/courses/:id', requireAuth, requireProfile, requireInstructor, inst.updateCourse);
router.post('/instructor/courses/:id/status', requireAuth, requireProfile, requireInstructor, inst.setStatus);
router.post('/instructor/courses/:id/lessons', requireAuth, requireProfile, requireInstructor, inst.addLesson);
router.put('/instructor/lessons/:lessonId', requireAuth, requireProfile, requireInstructor, inst.updateLesson);
router.delete('/instructor/lessons/:lessonId', requireAuth, requireProfile, requireInstructor, inst.deleteLesson);
router.post('/instructor/courses/:id/quizzes', requireAuth, requireProfile, requireInstructor, inst.addQuiz);
router.delete('/instructor/quizzes/:quizId', requireAuth, requireProfile, requireInstructor, inst.deleteQuiz);

// ---------- Shared: dashboard, bookmarks, notifications ----------
router.get('/dashboard', requireAuth, requireProfile, shared.dashboard);
router.get('/bookmarks', requireAuth, requireProfile, shared.listBookmarks);
router.post('/bookmarks/toggle', requireAuth, requireProfile, shared.toggleBookmark);
router.get('/notifications', requireAuth, requireProfile, shared.listNotifications);
router.post('/notifications/:id/read', requireAuth, requireProfile, shared.markRead);

module.exports = router;

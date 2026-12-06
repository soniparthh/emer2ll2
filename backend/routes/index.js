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
const pub = require('../controllers/publicController');
const adminC = require('../controllers/adminController');
const connect = require('../controllers/connectController');
const job = require('../controllers/jobController');
const message = require('../controllers/messageController');
const feed = require('../controllers/feedController');
const desk = require('../controllers/deskController');

// ---------- Public ----------
router.get('/health', (req, res) => res.json({ status: 'success', message: 'LegalLens API up', data: { ts: Date.now() } }));
router.get('/meta', meta.meta);
router.get('/public/certificates/:certId', pub.verifyCertificate);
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
router.post('/instructor/upload-thumbnail', requireAuth, requireProfile, requireInstructor, upload.single('file'), inst.uploadThumbnail);
router.get('/instructor/courses/:id', requireAuth, requireProfile, requireInstructor, inst.getMyCourse);
router.put('/instructor/courses/:id', requireAuth, requireProfile, requireInstructor, inst.updateCourse);
router.post('/instructor/courses/:id/status', requireAuth, requireProfile, requireInstructor, inst.setStatus);
router.post('/instructor/courses/:id/lessons', requireAuth, requireProfile, requireInstructor, inst.addLesson);
router.put('/instructor/lessons/:lessonId', requireAuth, requireProfile, requireInstructor, inst.updateLesson);
router.delete('/instructor/lessons/:lessonId', requireAuth, requireProfile, requireInstructor, inst.deleteLesson);
router.post('/instructor/courses/:id/quizzes', requireAuth, requireProfile, requireInstructor, inst.addQuiz);
router.delete('/instructor/quizzes/:quizId', requireAuth, requireProfile, requireInstructor, inst.deleteQuiz);

// ---------- SuperAdmin ----------
router.get('/admin/stats', requireAuth, requireProfile, requireSuperadmin, adminC.stats);
router.get('/admin/verifications', requireAuth, requireProfile, requireSuperadmin, adminC.listVerifications);
router.get('/admin/instructor-applications', requireAuth, requireProfile, requireSuperadmin, adminC.listInstructorApps);
router.get('/admin/users', requireAuth, requireProfile, requireSuperadmin, adminC.listUsers);
router.get('/admin/users/banned', requireAuth, requireProfile, requireSuperadmin, adminC.listBanned);
router.get('/admin/users/:id', requireAuth, requireProfile, requireSuperadmin, adminC.getUserDetail);
router.post('/admin/users/ban', requireAuth, requireProfile, requireSuperadmin, adminC.toggleBan);
router.post('/admin/users/remove-instructor', requireAuth, requireProfile, requireSuperadmin, adminC.removeInstructor);
router.post('/admin/users/bulk-ban', requireAuth, requireProfile, requireSuperadmin, adminC.bulkBanUsers);
router.post('/admin/courses/bulk', requireAuth, requireProfile, requireSuperadmin, adminC.bulkCourses);
router.post('/admin/library/upload', requireAuth, requireProfile, requireSuperadmin, upload.single('file'), adminC.uploadAsset);
router.get('/admin/courses', requireAuth, requireProfile, requireSuperadmin, adminC.listCourses);
router.post('/admin/courses/:id/archive', requireAuth, requireProfile, requireSuperadmin, adminC.archiveCourse);
router.post('/admin/courses/:id/unarchive', requireAuth, requireProfile, requireSuperadmin, adminC.unarchiveCourse);
router.delete('/admin/courses/:id', requireAuth, requireProfile, requireSuperadmin, adminC.deleteCourse);
router.get('/admin/audit', requireAuth, requireProfile, requireSuperadmin, adminC.listAudit);
router.post('/admin/desk/reindex', requireAuth, requireProfile, requireSuperadmin, adminC.reindexDesk);
router.put('/library/books/:id', requireAuth, requireProfile, requireSuperadmin, library.adminUpdateBook);
router.delete('/library/books/:id', requireAuth, requireProfile, requireSuperadmin, library.adminDeleteBook);

// ---------- LegalConnect: directory & connections ----------
router.get('/connect/directory', requireAuth, requireProfile, connect.directory);
router.get('/connect/profiles/:id', requireAuth, requireProfile, connect.getProfile);
router.get('/connect/connections', requireAuth, requireProfile, connect.listConnections);
router.post('/connect/connections', requireAuth, requireProfile, connect.sendRequest);
router.post('/connect/connections/:id/respond', requireAuth, requireProfile, connect.respondRequest);
router.delete('/connect/connections/:id', requireAuth, requireProfile, connect.removeConnection);
router.get('/connect/blocks', requireAuth, requireProfile, connect.listBlocks);
router.post('/connect/block', requireAuth, requireProfile, connect.block);
router.post('/connect/unblock', requireAuth, requireProfile, connect.unblock);
router.get('/connect/affiliations', requireAuth, requireProfile, connect.myAffiliations);
router.post('/connect/affiliations', requireAuth, requireProfile, connect.requestAffiliation);
router.post('/connect/affiliations/:id/respond', requireAuth, requireProfile, connect.respondAffiliation);

// ---------- LegalConnect: jobs & applications ----------
router.get('/connect/jobs/eligibility', requireAuth, requireProfile, job.eligibility);
router.get('/connect/jobs/mine', requireAuth, requireProfile, job.myJobs);
router.get('/connect/jobs/my-applications', requireAuth, requireProfile, job.myApplications);
router.get('/connect/jobs', requireAuth, requireProfile, job.listJobs);
router.post('/connect/jobs', requireAuth, requireProfile, job.createJob);
router.get('/connect/jobs/:id', requireAuth, requireProfile, job.getJob);
router.put('/connect/jobs/:id', requireAuth, requireProfile, job.updateJob);
router.post('/connect/jobs/:id/status', requireAuth, requireProfile, job.setJobStatus);
router.delete('/connect/jobs/:id', requireAuth, requireProfile, job.deleteJob);
router.post('/connect/jobs/:id/apply', requireAuth, requireProfile, upload.single('resume'), job.applyToJob);
router.get('/connect/jobs/:id/applications', requireAuth, requireProfile, job.listJobApplications);
router.post('/connect/applications/:id/status', requireAuth, requireProfile, job.setApplicationStatus);

// ---------- LegalConnect: messaging ----------
router.get('/connect/threads', requireAuth, requireProfile, message.listThreads);
router.get('/connect/threads/:userId', requireAuth, requireProfile, message.getThread);
router.post('/connect/messages', requireAuth, requireProfile, message.sendMessage);

// ---------- LegalConnect: feed ----------
router.get('/connect/feed', requireAuth, requireProfile, feed.listFeed);
router.post('/connect/posts', requireAuth, requireProfile, upload.array('images', 5), feed.createPost);
router.delete('/connect/posts/:id', requireAuth, requireProfile, feed.deletePost);
router.post('/connect/posts/:id/like', requireAuth, requireProfile, feed.toggleLike);
router.get('/connect/posts/:id/comments', requireAuth, requireProfile, feed.listComments);
router.post('/connect/posts/:id/comments', requireAuth, requireProfile, feed.addComment);

// ---------- LegalDesk (LawAdvisor) ----------
router.get('/desk/usage', requireAuth, requireProfile, desk.usage);
router.get('/desk/prefs', requireAuth, requireProfile, desk.getPrefs);
router.put('/desk/prefs', requireAuth, requireProfile, desk.setPrefs);
router.get('/desk/chats', requireAuth, requireProfile, desk.listChats);
router.post('/desk/chats', requireAuth, requireProfile, desk.createChat);
router.get('/desk/chats/:id', requireAuth, requireProfile, desk.getChat);
router.put('/desk/chats/:id', requireAuth, requireProfile, desk.renameChat);
router.delete('/desk/chats/:id', requireAuth, requireProfile, desk.deleteChat);
router.post('/desk/chats/:id/messages', requireAuth, requireProfile, desk.ask);
router.post('/desk/chats/:id/regenerate', requireAuth, requireProfile, desk.regenerate);
router.post('/desk/chats/:id/documents', requireAuth, requireProfile, desk.setChatDocuments);
router.get('/desk/documents', requireAuth, requireProfile, desk.listDocuments);
router.post('/desk/documents', requireAuth, requireProfile, upload.single('file'), desk.uploadDocument);
router.delete('/desk/documents/:id', requireAuth, requireProfile, desk.deleteDocument);

// ---------- Shared: dashboard, bookmarks, notifications ----------
router.get('/dashboard', requireAuth, requireProfile, shared.dashboard);
router.get('/bookmarks', requireAuth, requireProfile, shared.listBookmarks);
router.post('/bookmarks/toggle', requireAuth, requireProfile, shared.toggleBookmark);
router.get('/notifications', requireAuth, requireProfile, shared.listNotifications);
router.post('/notifications/:id/read', requireAuth, requireProfile, shared.markRead);

module.exports = router;

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { admin } = require('../config/supabase');

const PW = 'Passw0rd!23';
const log = (...a) => console.log(...a);

// ---- users to seed ----
const USERS = [
  { key: 'admin', email: 'admin@legallens.dev', full_name: 'LegalLens(ADMIN)', username: 'aditi.admin', phone: '9000000001', identity: 'general_public', is_superadmin: true },
  { key: 'ria', email: 'ria.public@legallens.dev', full_name: 'Ria Kapoor', username: 'ria.kapoor', phone: '9000000002', identity: 'general_public', bio: 'Curious about my legal rights.' },
  { key: 'aarav', email: 'aarav.student@legallens.dev', full_name: 'Aarav Sharma', username: 'aarav.sharma', phone: '9000000003', identity: 'law_student',
    student: { college: 'National Law University Delhi', course: 'BA LLB', current_year: 'Third', graduation_year: 2027, linkedin: 'https://linkedin.com/in/aarav' } },
  { key: 'isha', email: 'isha.student@legallens.dev', full_name: 'Isha Verma', username: 'isha.verma', phone: '9000000004', identity: 'law_student',
    student: { college: 'Symbiosis Law School', course: 'BBA LLB', current_year: 'Fourth' } },
  { key: 'vikram', email: 'vikram.adv@legallens.dev', full_name: 'Vikram Nair', username: 'vikram.nair', phone: '9000000005', identity: 'lawyer',
    is_instructor: true, instructor_status: 'approved', bio: 'Senior Advocate, 15+ years in constitutional & criminal law.',
    lawyer: { state_bar_council: 'Maharashtra & Goa', enrollment_number: 'MAH/1234/2009', practice_status: 'Senior Advocate', experience: 15, practice_areas: ['Constitutional', 'Criminal', 'Corporate'], courts: ['High Court', 'Supreme Court'], website: 'https://vikramnair.example.com' },
    verified: true },
  { key: 'meera', email: 'meera.adv@legallens.dev', full_name: 'Meera Iyer', username: 'meera.iyer', phone: '9000000006', identity: 'lawyer',
    lawyer: { state_bar_council: 'Karnataka', enrollment_number: 'KAR/5678/2016', practice_status: 'Practicing', experience: 8, practice_areas: ['Family', 'Property', 'Civil'], courts: ['District Court', 'Family Court'] },
    verifPending: true },
  { key: 'sharmafirm', email: 'contact@sharmalegal.dev', full_name: 'Sharma & Associates', username: 'sharma.associates', phone: '9000000007', identity: 'organization',
    org: { org_name: 'Sharma & Associates LLP', org_type: 'LLP', identifier_type: 'LLPIN', registration_number: 'AAB-1234', rep_designation: 'Managing Partner', website: 'https://sharmalegal.dev', city: 'New Delhi' },
    verified: true },
  { key: 'novalegal', email: 'hello@novalegal.dev', full_name: 'Nova Legal', username: 'nova.legal', phone: '9000000008', identity: 'organization',
    org: { org_name: 'Nova Legal Consultancy Pvt Ltd', org_type: 'Private Limited Company', identifier_type: 'CIN', registration_number: 'U74140DL2023PTC123456', rep_designation: 'Director', city: 'Bengaluru' } },
];

const COURSE_IMGS = [
  'https://images.unsplash.com/photo-1687289133469-b2a07a13b78b?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200',
  'https://images.unsplash.com/photo-1774898988393-5c752e4d55e9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200',
  'https://images.unsplash.com/photo-1758541213979-fe8c9996e197?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200',
  'https://images.unsplash.com/photo-1764113697577-b5899b9a339d?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200',
  'https://images.pexels.com/photos/8731036/pexels-photo-8731036.jpeg?auto=compress&cs=tinysrgb&w=1200',
];
const BOOK_IMGS = [
  'https://images.unsplash.com/photo-1603058817990-2b9a9abbce86?crop=entropy&cs=srgb&fm=jpg&q=85&w=800',
  'https://images.unsplash.com/photo-1505664063603-28e48ca204eb?crop=entropy&cs=srgb&fm=jpg&q=85&w=800',
  'https://images.unsplash.com/photo-1479142506502-19b3a3b7ff33?crop=entropy&cs=srgb&fm=jpg&q=85&w=800',
  'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?crop=entropy&cs=srgb&fm=jpg&q=85&w=800',
  'https://images.pexels.com/photos/3927126/pexels-photo-3927126.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/159832/justice-law-case-hearing-159832.jpeg?auto=compress&cs=tinysrgb&w=800',
];

async function wipe() {
  const tables = ['quiz_attempts', 'lesson_progress', 'enrollments', 'certificates', 'course_ratings', 'quiz_questions', 'quizzes', 'lessons', 'courses', 'course_categories', 'library_books', 'library_categories', 'verification_history', 'verifications', 'instructor_applications', 'notifications', 'bookmarks', 'admin_audit', 'student_details', 'lawyer_details', 'organization_details'];
  for (const t of tables) await admin.from(t).delete().neq('id', '00000000-0000-0000-0000-000000000000');
  // delete seed auth users
  const emails = USERS.map((u) => u.email);
  let page = 1;
  while (true) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (!data || !data.users.length) break;
    for (const u of data.users) if (emails.includes(u.email)) await admin.auth.admin.deleteUser(u.id);
    if (data.users.length < 100) break; page++;
  }
  log('✓ wiped previous seed data');
}

async function createUsers() {
  const ids = {};
  for (const u of USERS) {
    const { data, error } = await admin.auth.admin.createUser({ email: u.email, password: PW, email_confirm: true, user_metadata: { full_name: u.full_name } });
    if (error) { log('user err', u.email, error.message); continue; }
    const id = data.user.id; ids[u.key] = id;
    await admin.from('profiles').insert({
      id, full_name: u.full_name, username: u.username, email: u.email, phone: u.phone, identity: u.identity,
      bio: u.bio || null, profile_completed: true, is_superadmin: !!u.is_superadmin,
      is_instructor: !!u.is_instructor, instructor_status: u.instructor_status || 'none',
      languages: ['English', 'Hindi'], country: 'India', state: 'Maharashtra', city: 'Mumbai',
    });
    if (u.student) await admin.from('student_details').insert({ profile_id: id, ...u.student });
    if (u.lawyer) await admin.from('lawyer_details').insert({ profile_id: id, ...u.lawyer });
    if (u.org) await admin.from('organization_details').insert({ profile_id: id, ...u.org });

    if (u.verified) {
      const { data: v } = await admin.from('verifications').insert({ profile_id: id, status: 'approved', submitted_data: { note: 'Seed verified' }, is_current: true }).select().single();
      await admin.from('verification_history').insert([
        { verification_id: v.id, profile_id: id, from_status: null, to_status: 'pending', note: 'Submitted' },
        { verification_id: v.id, profile_id: id, from_status: 'under_review', to_status: 'approved', note: 'Verified by admin' },
      ]);
    } else if (u.verifPending) {
      const { data: v } = await admin.from('verifications').insert({ profile_id: id, status: 'pending', submitted_data: { note: 'Please review' }, is_current: true }).select().single();
      await admin.from('verification_history').insert({ verification_id: v.id, profile_id: id, from_status: null, to_status: 'pending', note: 'Submitted' });
    }
  }
  log('✓ users created:', Object.keys(ids).length);
  return ids;
}

async function seedContent(ids) {
  const inst = ids.vikram;
  const catNames = [
    ['Constitutional Law', 'constitutional-law', '#17A574'],
    ['Criminal Law', 'criminal-law', '#D14343'],
    ['Corporate Law', 'corporate-law', '#2E6BE6'],
    ['Intellectual Property', 'ip-law', '#8B5CF6'],
    ['Cyber Law', 'cyber-law', '#C9A227'],
  ];
  const cats = {};
  for (const [name, slug, color] of catNames) {
    const { data } = await admin.from('course_categories').insert({ name, slug, color }).select().single();
    cats[slug] = data.id;
  }

  const courses = [
    { title: 'Foundations of the Indian Constitution', slug: 'constitutional-law', img: 0, access: 'free_open', diff: 'beginner', dur: '4 hours',
      desc: 'A clear, structured introduction to the Constitution of India — its preamble, fundamental rights, directive principles and the framework of governance.',
      lessons: [
        { title: 'The Preamble & Constitutional Vision', notes: 'The Preamble declares India a Sovereign, Socialist, Secular, Democratic Republic. It sets out the objectives of Justice, Liberty, Equality and Fraternity.', video: 'https://www.youtube.com/watch?v=8jPQjjsBbIc' },
        { title: 'Fundamental Rights (Part III)', notes: 'Articles 12–35 guarantee fundamental rights including equality, freedom, and constitutional remedies under Article 32.', video: 'https://www.youtube.com/watch?v=8jPQjjsBbIc' },
        { title: 'Directive Principles & Fundamental Duties', notes: 'Part IV lays down directive principles for governance; Part IVA prescribes fundamental duties of citizens.' },
      ],
      quiz: { title: 'Constitution Basics Quiz', pass: 60, q: [
        { question: 'How many objectives does the Preamble declare?', options: ['Two', 'Four', 'Six'], correct: 1 },
        { question: 'Which article provides the right to constitutional remedies?', options: ['Article 14', 'Article 21', 'Article 32'], correct: 2 },
        { question: 'Directive Principles are contained in which Part?', options: ['Part III', 'Part IV', 'Part V'], correct: 1 },
      ] } },
    { title: 'Criminal Law Essentials', slug: 'criminal-law', img: 1, access: 'restricted', diff: 'intermediate', dur: '6 hours',
      desc: 'Understand the building blocks of Indian criminal law — offences, mens rea, actus reus, and the stages of a criminal trial.',
      lessons: [
        { title: 'Elements of a Crime', notes: 'A crime requires both a guilty act (actus reus) and a guilty mind (mens rea), subject to statutory exceptions.' },
        { title: 'Classification of Offences', notes: 'Offences are cognizable/non-cognizable, bailable/non-bailable, and compoundable/non-compoundable.' },
        { title: 'Stages of a Criminal Trial', notes: 'From FIR and investigation to charge, evidence, arguments and judgment.' },
      ],
      quiz: { title: 'Criminal Law Quiz', pass: 60, q: [
        { question: 'What does "mens rea" refer to?', options: ['Guilty act', 'Guilty mind', 'Legal remedy'], correct: 1 },
        { question: 'A cognizable offence allows police to:', options: ['Arrest without warrant', 'Never arrest', 'Only fine'], correct: 0 },
      ] } },
    { title: 'Corporate Law & Governance', slug: 'corporate-law', img: 2, access: 'restricted', diff: 'advanced', dur: '5 hours',
      desc: 'Explore company formation, corporate governance, directors\u2019 duties and compliance under the Companies Act, 2013.',
      lessons: [
        { title: 'Incorporation & Company Types', notes: 'Private, public and one-person companies; the incorporation process and CIN.' },
        { title: 'Directors, Duties & Governance', notes: 'Board composition, fiduciary duties, and corporate governance norms.' },
      ],
      quiz: { title: 'Corporate Law Quiz', pass: 70, q: [
        { question: 'The Companies Act currently in force is from:', options: ['1956', '2013', '2020'], correct: 1 },
        { question: 'CIN stands for:', options: ['Company Identification Number', 'Corporate Income Note', 'Central Index Number'], correct: 0 },
      ] } },
    { title: 'Intellectual Property Rights', slug: 'ip-law', img: 3, access: 'free_open', diff: 'beginner', dur: '3 hours',
      desc: 'A primer on patents, trademarks, copyrights and designs — how ideas become protectable legal assets.',
      lessons: [
        { title: 'Copyright & Trademark Basics', notes: 'Copyright protects original works; trademarks protect brand identifiers.' },
        { title: 'Patents & Industrial Designs', notes: 'Patents protect novel inventions; designs protect aesthetic aspects of products.' },
      ], quiz: null },
    { title: 'Cyber Law & Data Protection', slug: 'cyber-law', img: 4, access: 'restricted', diff: 'intermediate', dur: '4 hours', draft: true,
      desc: 'Navigating the Information Technology Act, cyber offences, and India\u2019s emerging data protection regime.',
      lessons: [{ title: 'The IT Act & Cyber Offences', notes: 'Overview of the Information Technology Act, 2000 and key cyber offences.' }], quiz: null },
  ];

  const courseIds = [];
  for (const c of courses) {
    const { data: course } = await admin.from('courses').insert({
      instructor_id: inst, title: c.title, description: c.desc, category_id: cats[c.slug],
      difficulty: c.diff, duration: c.dur, language: 'English', thumbnail_url: COURSE_IMGS[c.img],
      access_type: c.access, status: c.draft ? 'draft' : 'published',
    }).select().single();
    courseIds.push(course.id);
    const lessonIds = [];
    for (let i = 0; i < c.lessons.length; i++) {
      const l = c.lessons[i];
      const { data: lesson } = await admin.from('lessons').insert({ course_id: course.id, title: l.title, order_index: i, video_url: l.video || null, notes: l.notes, resources: [] }).select().single();
      lessonIds.push(lesson.id);
    }
    if (c.quiz) {
      const { data: quiz } = await admin.from('quizzes').insert({ course_id: course.id, title: c.quiz.title, passing_percentage: c.quiz.pass }).select().single();
      for (let i = 0; i < c.quiz.q.length; i++) {
        const q = c.quiz.q[i];
        await admin.from('quiz_questions').insert({ quiz_id: quiz.id, question: q.question, options: q.options, correct_index: q.correct, order_index: i });
      }
    }
  }
  log('✓ courses seeded:', courseIds.length);

  // library
  const libCats = [['Bare Acts', 'bare-acts', '#17A574'], ['Case Law', 'case-law', '#D14343'], ['Reference', 'reference', '#2E6BE6'], ['Commentary', 'commentary', '#8B5CF6']];
  const lcat = {};
  for (const [name, slug, color] of libCats) { const { data } = await admin.from('library_categories').insert({ name, slug, color }).select().single(); lcat[slug] = data.id; }
  const books = [
    ['The Constitution of India (Bare Act)', 'Government of India', 'bare-acts', 'The full, current text of the Constitution of India with all amendments.', 0],
    ['The Indian Penal Code, 1860', 'Government of India', 'bare-acts', 'The principal criminal code of India defining offences and punishments.', 1],
    ['Landmark Judgments in Constitutional Law', 'V. R. Krishna Iyer', 'case-law', 'A curated collection of landmark Supreme Court judgments.', 2],
    ['Company Law: A Practical Guide', 'A. Ramaiya', 'commentary', 'An authoritative commentary on the Companies Act, 2013.', 3],
    ['Principles of the Law of Contract', 'Avtar Singh', 'reference', 'A classic reference on the Indian Contract Act, 1872.', 4],
    ['Intellectual Property Law in India', 'P. Narayanan', 'reference', 'Comprehensive reference on IP law and practice in India.', 5],
  ];
  for (const [title, author, slug, desc, img] of books) {
    await admin.from('library_books').insert({ category_id: lcat[slug], title, author, description: desc, cover_url: BOOK_IMGS[img], file_url: null });
  }
  log('✓ library books seeded:', books.length);

  // enrollments + progress + rating + cert for aarav on course 0
  const c0 = courseIds[0];
  await admin.from('enrollments').insert({ user_id: ids.aarav, course_id: c0, progress: 0 });
  await admin.from('enrollments').insert({ user_id: ids.aarav, course_id: courseIds[1], progress: 33 });
  await admin.from('enrollments').insert({ user_id: ids.isha, course_id: c0, progress: 0 });

  const { data: c0lessons } = await admin.from('lessons').select('id').eq('course_id', c0).order('order_index');
  for (const l of c0lessons) await admin.from('lesson_progress').insert({ user_id: ids.aarav, lesson_id: l.id, course_id: c0, completed: true, completed_at: new Date().toISOString() });
  await admin.from('enrollments').update({ progress: 100 }).eq('user_id', ids.aarav).eq('course_id', c0);
  const { data: c0quiz } = await admin.from('quizzes').select('id').eq('course_id', c0).maybeSingle();
  if (c0quiz) await admin.from('quiz_attempts').insert({ user_id: ids.aarav, quiz_id: c0quiz.id, course_id: c0, score: 100, passed: true, answers: [] });
  await admin.from('certificates').insert({ cert_id: 'LL-CONST1-2026', user_id: ids.aarav, course_id: c0, student_name: 'Aarav Sharma', course_title: 'Foundations of the Indian Constitution', instructor_name: 'Vikram Nair' });

  // ratings
  await admin.from('course_ratings').insert({ user_id: ids.aarav, course_id: c0, rating: 5, review: 'Brilliantly explained. The constitutional vision finally clicked for me.' });
  await admin.from('course_ratings').insert({ user_id: ids.isha, course_id: c0, rating: 4, review: 'Very clear and well structured.' });
  // recompute rating
  await admin.from('courses').update({ rating_avg: 4.5, rating_count: 2, student_count: 2 }).eq('id', c0);
  await admin.from('courses').update({ student_count: 1 }).eq('id', courseIds[1]);

  // instructor application (approved) for vikram
  await admin.from('instructor_applications').insert({ profile_id: ids.vikram, description: 'I am a Senior Advocate with over 15 years of experience in constitutional and criminal law. I have taught at several law schools and wish to make quality legal education accessible on LegalLens.', status: 'approved', is_current: true, prefilled: { full_name: 'Vikram Nair', identity: 'lawyer' } });

  // notifications
  await admin.from('notifications').insert([
    { user_id: ids.aarav, type: 'certificate', title: 'Certificate earned!', body: 'You completed "Foundations of the Indian Constitution".' },
    { user_id: ids.vikram, type: 'instructor', title: 'Instructor application approved', body: 'Welcome to Instructor Studio.' },
    { user_id: ids.sharmafirm, type: 'verification', title: 'Verification approved', body: 'Your organization is now verified.' },
  ]);
  log('✓ enrollments, certificate, ratings, notifications seeded');
}

(async () => {
  try {
    await wipe();
    const ids = await createUsers();
    await seedContent(ids);
    log('\nSEED DONE ✓');
    process.exit(0);
  } catch (e) { console.error('SEED FAIL:', e.message); console.error(e); process.exit(1); }
})();

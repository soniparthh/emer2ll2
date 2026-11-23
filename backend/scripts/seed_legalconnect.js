// LegalConnect seed — only touches the NEW module tables. Does NOT touch users/courses/etc.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { admin } = require('../config/supabase');

const daysFromNow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

async function byEmail(email) {
  const { data } = await admin.from('profiles').select('id, full_name, identity').eq('email', email).maybeSingle();
  return data;
}
async function approvedIds() {
  const { data } = await admin.from('verifications').select('profile_id').eq('is_current', true).eq('status', 'approved');
  return new Set((data || []).map((v) => v.profile_id));
}

(async () => {
  try {
    console.log('Wiping LegalConnect tables...');
    for (const t of ['post_comments', 'post_likes', 'posts', 'messages', 'job_applications', 'jobs', 'affiliations', 'blocks', 'connections']) {
      await admin.from(t).delete().neq('id', '00000000-0000-0000-0000-000000000000');
    }

    const aarav = await byEmail('aarav.student@legallens.dev');
    const vikram = await byEmail('vikram.adv@legallens.dev');
    const meera = await byEmail('meera.adv@legallens.dev');
    const firm = await byEmail('contact@sharmalegal.dev');
    const ria = await byEmail('ria.public@legallens.dev');
    // a second student (any other law_student)
    const { data: students } = await admin.from('profiles').select('id, full_name, email').eq('identity', 'law_student').neq('email', 'aarav.student@legallens.dev').limit(1);
    const isha = students && students[0];

    const approved = await approvedIds();
    const canPost = (p) => p && ['lawyer', 'organization'].includes(p.identity) && approved.has(p.id);
    console.log('Users:', { aarav: !!aarav, vikram: !!vikram, meera: !!meera, firm: !!firm, ria: !!ria, isha: !!isha });
    console.log('Can post -> vikram:', canPost(vikram), 'firm:', canPost(firm), 'meera:', canPost(meera));

    // ---- Connections ----
    const conns = [
      { requester_id: aarav.id, addressee_id: vikram.id, status: 'accepted' },
      { requester_id: ria.id, addressee_id: aarav.id, status: 'accepted' },
      { requester_id: firm.id, addressee_id: vikram.id, status: 'accepted' },
    ];
    if (isha) conns.push({ requester_id: isha.id, addressee_id: vikram.id, status: 'pending' });
    await admin.from('connections').insert(conns);
    console.log('Connections:', conns.length);

    // ---- Affiliations ----
    const affs = [{ lawyer_id: vikram.id, firm_id: firm.id, status: 'confirmed' }];
    if (meera) affs.push({ lawyer_id: meera.id, firm_id: firm.id, status: 'pending' });
    await admin.from('affiliations').insert(affs);
    console.log('Affiliations:', affs.length);

    // ---- Jobs (mix of poster + eligibility + status) ----
    const jobRows = [
      { poster_id: firm.id, title: 'Junior Associate (Corporate)', description: 'Support M&A and corporate advisory work at Sharma Legal.', requirements: '0-2 yrs PQE, strong drafting.', location: 'Mumbai', employment_type: 'full_time', deadline: daysFromNow(30), eligible_applicants: 'lawyer_only', status: 'published' },
      { poster_id: firm.id, title: 'Legal Research Intern', description: 'Assist associates with case law research and memos.', requirements: '3rd/4th year law student.', location: 'Remote', employment_type: 'internship', deadline: daysFromNow(20), eligible_applicants: 'student_only', status: 'published' },
      { poster_id: vikram.id, title: 'Litigation Research Assistant', description: 'Help prepare briefs for High Court matters.', requirements: 'Lawyers or senior students welcome.', location: 'Delhi', employment_type: 'part_time', deadline: daysFromNow(45), eligible_applicants: 'both', status: 'published' },
      { poster_id: vikram.id, title: 'Associate Advocate (Litigation)', description: 'Full-time litigation associate. NOTE: applications closed (deadline passed).', requirements: '2+ yrs litigation.', location: 'Delhi', employment_type: 'full_time', deadline: daysFromNow(-3), eligible_applicants: 'lawyer_only', status: 'published' },
      { poster_id: firm.id, title: 'Company Secretary (Draft)', description: 'Draft posting not yet published.', requirements: 'CS qualified.', location: 'Mumbai', employment_type: 'full_time', deadline: daysFromNow(60), eligible_applicants: 'both', status: 'draft' },
    ];
    const { data: jobs } = await admin.from('jobs').insert(jobRows).select();
    const J = {}; jobs.forEach((j) => { J[j.title] = j; });
    console.log('Jobs:', jobs.length);

    // ---- Applications (various statuses) ----
    const appRows = [
      { job: 'Legal Research Intern', applicant: aarav, status: 'applied', desc: 'Third-year law student keen on research. I have strong writing skills.' },
      { job: 'Litigation Research Assistant', applicant: aarav, status: 'under_review', desc: 'Interested in litigation exposure and brief preparation.' },
      { job: 'Junior Associate (Corporate)', applicant: meera, status: 'shortlisted', desc: 'Corporate lawyer with M&A interest.' },
    ];
    if (isha) appRows.push({ job: 'Litigation Research Assistant', applicant: isha, status: 'rejected', desc: 'Second-year student looking for experience.' });
    for (const a of appRows) {
      const j = J[a.job]; if (!j) continue;
      await admin.from('job_applications').insert({ job_id: j.id, job_title_snapshot: j.title, poster_id: j.poster_id, applicant_id: a.applicant.id, description: a.desc, status: a.status });
    }
    console.log('Applications:', appRows.length);

    // ---- Messages ----
    const msgs = [
      { sender_id: aarav.id, recipient_id: vikram.id, body: 'Hi Vikram, thank you for connecting!', read: true },
      { sender_id: vikram.id, recipient_id: aarav.id, body: 'Happy to connect, Aarav. Feel free to reach out.', read: true },
      { sender_id: aarav.id, recipient_id: firm.id, body: 'Hello, I just applied for the Legal Research Intern role.', read: false }, // application-based
    ];
    await admin.from('messages').insert(msgs);
    console.log('Messages:', msgs.length);

    // ---- Feed ----
    const { fetchLinkPreview } = require('../utils/linkPreview');
    const firmLink = 'https://en.wikipedia.org/wiki/Advocate';
    const firmPreview = await fetchLinkPreview(firmLink);
    const { data: posts } = await admin.from('posts').insert([
      { author_id: vikram.id, body: 'Just wrapped an interesting constitutional matter before the High Court. Grateful for a great team. #law', image_urls: ['https://images.unsplash.com/photo-1589578527966-fdac0f44566c?crop=entropy&cs=srgb&fm=jpg&q=85&w=1000', 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?crop=entropy&cs=srgb&fm=jpg&q=85&w=1000'] },
      { author_id: firm.id, body: `Sharma Legal is hiring! We value strong advocacy. Learn what an advocate does: ${firmLink}`, link_preview: firmPreview },
      { author_id: aarav.id, body: 'Excited to start my journey in the legal community. Open to internships and mentorship!' },
    ]).select();
    console.log('Firm post link preview:', firmPreview ? firmPreview.title : 'none');
    // a like + a comment on the first post
    await admin.from('post_likes').insert([{ post_id: posts[0].id, user_id: aarav.id }, { post_id: posts[0].id, user_id: ria.id }]);
    await admin.from('post_comments').insert([{ post_id: posts[0].id, user_id: aarav.id, body: 'Congratulations sir!' }]);
    console.log('Posts:', posts.length);

    console.log('✓ LegalConnect seed complete');
    process.exit(0);
  } catch (e) {
    console.error('SEED FAIL:', e.message); console.error(e);
    process.exit(1);
  }
})();

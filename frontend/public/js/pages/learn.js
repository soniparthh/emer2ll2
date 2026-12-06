var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

function courseCard(c) {
  const cat = c.course_categories || {};
  return `<div class="card" style="cursor:pointer" onclick="LL.go('#/course/${c.id}')">
    <img class="card-thumb" src="${LL.esc(c.thumbnail_url || LL.ASSETS.hero)}">
    <div class="card-pad">
      <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
        ${cat.name ? `<span class="pill" style="background:${cat.color || 'var(--gold-soft)'}22;color:${cat.color || 'var(--gold-bright)'}">${LL.esc(cat.name)}</span>` : ''}
        <span class="badge ${c.access_type === 'free_open' ? 'badge-green' : 'badge-gray'}">${c.access_type === 'free_open' ? 'Free' : 'Enroll'}</span>
      </div>
      <b style="font-size:16px;display:block;line-height:1.3">${LL.esc(c.title)}</b>
      <p class="muted" style="font-size:13px;margin:8px 0;height:38px;overflow:hidden">${LL.esc((c.description || '').slice(0, 90))}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px" class="muted">
        <span>${LL.esc(c.instructor_name || 'LegalLens')}</span>
        <span style="display:flex;gap:10px"><span>${LL.stars(c.rating_avg)} </span><span><i data-lucide="users" style="width:13px;height:13px;vertical-align:-2px"></i> ${c.student_count || 0}</span></span>
      </div>
    </div></div>`;
}

LL.pages.learn = async function () {
  await LL.loadMe();
  let cats = [], courses = [];
  try { cats = (await LL.get('/courses/categories')).categories; } catch (e) {}
  try { courses = (await LL.get('/courses')).courses; } catch (e) {}
  const state = { cat: '', diff: '', q: '' };

  LL.shell('learn', `
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:22px">
      <div class="input-group" style="flex:1;min-width:220px"><input class="input" id="c-search" placeholder="Search courses..."></div>
      <select class="select" id="c-cat" style="max-width:220px"><option value="">All categories</option>${cats.map((c) => `<option value="${c.id}">${LL.esc(c.name)}</option>`).join('')}</select>
      <select class="select" id="c-diff" style="max-width:180px"><option value="">All levels</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>
    </div>
    <div id="course-grid" class="grid g3"></div>
  `, `<h1>LegalLearn Courses</h1><p class="muted">Structured legal education with certificates</p>`);

  const render = () => {
    let list = courses;
    if (state.cat) list = list.filter((c) => c.category_id === state.cat);
    if (state.diff) list = list.filter((c) => c.difficulty === state.diff);
    if (state.q) list = list.filter((c) => c.title.toLowerCase().includes(state.q) || (c.description || '').toLowerCase().includes(state.q));
    LL.$('#course-grid').innerHTML = list.length ? list.map(courseCard).join('') : `<div class="empty" style="grid-column:1/-1"><i data-lucide="search-x"></i><p>No courses match your filters</p></div>`;
    LL.icons();
  };
  render();
  LL.$('#c-search').addEventListener('input', (e) => { state.q = e.target.value.toLowerCase(); render(); });
  LL.$('#c-cat').addEventListener('change', (e) => { state.cat = e.target.value; render(); });
  LL.$('#c-diff').addEventListener('change', (e) => { state.diff = e.target.value; render(); });
};

LL.pages.myLearning = async function () {
  await LL.loadMe();
  let enrs = [];
  try { enrs = (await LL.get('/courses/mine')).enrollments; } catch (e) {}
  LL.shell('my-learning', enrs.length ? `<div class="grid g3">${enrs.map((e) => {
    const c = e.courses || {};
    return `<div class="card" style="cursor:pointer" onclick="LL.go('#/course/${e.course_id}')">
      <img class="card-thumb" src="${LL.esc(c.thumbnail_url || LL.ASSETS.hero)}">
      <div class="card-pad"><b>${LL.esc(c.title || 'Course')}</b>
      <div class="progress" style="margin:12px 0 6px"><i style="width:${e.progress || 0}%"></i></div>
      <div style="display:flex;justify-content:space-between"><span class="muted" style="font-size:12px">${e.progress || 0}% complete</span>${e.progress >= 100 ? '<span class="badge badge-green">Done</span>' : ''}</div></div></div>`;
  }).join('')}</div>` : `<div class="empty"><i data-lucide="book-open"></i><p>You haven't enrolled in any course yet.</p><button class="btn btn-gold btn-sm" style="margin-top:12px" onclick="LL.go('#/learn')">Browse courses</button></div>`, `<h1>My Learning</h1>`);
};

LL.pages.course = async function (id) {
  await LL.loadMe();
  let d;
  try { d = await LL.get('/courses/' + id); } catch (e) { LL.shell('learn', `<div class="empty"><i data-lucide="alert-circle"></i><p>${LL.esc(e.message)}</p></div>`, ''); return; }
  const c = d.course, cat = c.course_categories || {};
  const enrolled = !!d.enrollment;
  const completedSet = new Set((d.progress && d.progress.completed_lessons) || []);
  const canAccess = d.can_access;

  const lessonRow = (l, i) => `<div class="card card-pad" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;${canAccess ? 'cursor:pointer' : 'opacity:.6'}" ${canAccess ? `onclick="LL.go('#/lesson/${l.id}')"` : ''}>
    <div style="display:flex;gap:12px;align-items:center"><span class="pill" style="width:30px;height:30px;justify-content:center;padding:0">${i + 1}</span><b>${LL.esc(l.title)}</b></div>
    ${completedSet.has(l.id) ? '<i data-lucide="check-circle-2" style="color:var(--green-bright)"></i>' : (canAccess ? '<i data-lucide="play-circle" style="color:var(--gold-bright)"></i>' : '<i data-lucide="lock" style="color:var(--ink-faint)"></i>')}</div>`;

  LL.shell('learn', `
    <div class="grid" style="grid-template-columns:1.6fr 1fr;gap:26px;align-items:start">
      <div>
        <img src="${LL.esc(c.thumbnail_url || LL.ASSETS.hero)}" style="width:100%;border-radius:16px;aspect-ratio:16/9;object-fit:cover;margin-bottom:18px">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          ${cat.name ? `<span class="pill">${LL.esc(cat.name)}</span>` : ''}
          <span class="badge badge-gray">${LL.esc(c.difficulty)}</span>
          <span class="badge ${c.access_type === 'free_open' ? 'badge-green' : 'badge-gray'}">${c.access_type === 'free_open' ? 'Free / Open' : 'Enrollment required'}</span>
        </div>
        <h1 style="font-size:32px">${LL.esc(c.title)}</h1>
        <p class="muted" style="margin:12px 0 18px">${LL.esc(c.description || '')}</p>
        <div style="display:flex;gap:20px;align-items:center;margin-bottom:8px" class="muted">
          ${LL.avatarFor(c.instructor)} <div><b style="color:var(--ink)">${LL.esc((c.instructor || {}).full_name || 'LegalLens')}</b><div style="font-size:12px">Instructor</div></div>
        </div>

        <div class="tabs" style="margin-top:22px"><div class="tab active" data-t="lessons">Lessons (${d.lessons.length})</div><div class="tab" data-t="reviews">Reviews (${d.ratings.length})</div></div>
        <div data-p="lessons">
          ${d.lessons.length ? d.lessons.map(lessonRow).join('') : '<div class="muted">No lessons yet.</div>'}
          ${d.quizzes.length ? `<h3 style="font-size:17px;margin:18px 0 10px">Quizzes</h3>${d.quizzes.map((q) => `<div class="card card-pad" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;${canAccess ? 'cursor:pointer' : 'opacity:.6'}" ${canAccess ? `onclick="LL.go('#/quiz/${q.id}')"` : ''}><div style="display:flex;gap:12px;align-items:center"><i data-lucide="clipboard-check" style="color:var(--gold-bright)"></i><b>${LL.esc(q.title)}</b></div><span class="faint" style="font-size:12px">Pass: ${q.passing_percentage}%</span></div>`).join('')}` : ''}
        </div>
        <div data-p="reviews" style="display:none">
          ${enrolled ? `<div class="card card-pad" style="margin-bottom:14px"><b>Rate this course</b><div class="rate-input stars" id="rate" style="margin:10px 0">${[1, 2, 3, 4, 5].map((n) => `<i data-lucide="star" data-n="${n}" style="fill:none"></i>`).join('')}</div><textarea class="input" id="review-text" placeholder="Share your experience (optional)"></textarea><button class="btn btn-gold btn-sm" id="submit-rating" style="margin-top:10px">Submit review</button></div>` : ''}
          ${d.ratings.length ? d.ratings.map((r) => `<div class="card card-pad" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between"><b>${LL.esc(r.reviewer_name)}</b>${LL.stars(r.rating)}</div>${r.review ? `<p class="muted" style="font-size:14px;margin-top:6px">${LL.esc(r.review)}</p>` : ''}</div>`).join('') : '<div class="muted">No reviews yet.</div>'}
        </div>
      </div>

      <div class="card card-pad" style="position:sticky;top:20px">
        <div style="display:flex;justify-content:space-between;margin-bottom:14px"><span class="muted">Rating</span><b>${LL.stars(c.rating_avg)} ${c.rating_avg || 0}</b></div>
        <div class="kv"><span>Students</span><b>${c.student_count || 0}</b></div>
        <div class="kv"><span>Lessons</span><b>${d.lessons.length}</b></div>
        <div class="kv"><span>Language</span><b>${LL.esc(c.language)}</b></div>
        <div class="kv"><span>Duration</span><b>${LL.esc(c.duration || '—')}</b></div>
        ${enrolled ? `<div class="progress" style="margin:16px 0 8px"><i style="width:${d.enrollment.progress || 0}%"></i></div><span class="muted" style="font-size:12px">${d.enrollment.progress || 0}% complete</span>
          <button class="btn btn-green btn-block" style="margin-top:14px" onclick="LL.go('#/lesson/${d.lessons[0] ? d.lessons[0].id : ''}')">Continue learning</button>`
          : c.access_type === 'free_open'
            ? `<button class="btn btn-gold btn-block" style="margin-top:16px" onclick="LL.go('#/lesson/${d.lessons[0] ? d.lessons[0].id : ''}')">Start free</button>`
            : `<button class="btn btn-gold btn-block" style="margin-top:16px" id="enroll-btn">Enroll now</button>`}
        ${d.certificate ? `<button class="btn btn-ghost btn-block" style="margin-top:10px" onclick="LL.go('#/certificates')"><i data-lucide="award"></i>View certificate</button>` : ''}
      </div>
    </div>
  `, `<h1 style="font-size:22px"><a class="muted" href="#/learn" style="font-size:14px"><i data-lucide="arrow-left" style="width:14px;height:14px;vertical-align:-1px"></i> Courses</a></h1>`);

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active')); t.classList.add('active');
    document.querySelectorAll('[data-p]').forEach((pn) => pn.style.display = pn.getAttribute('data-p') === t.getAttribute('data-t') ? 'block' : 'none');
  }));
  const eb = LL.$('#enroll-btn');
  if (eb) eb.addEventListener('click', async () => { try { await LL.post(`/courses/${id}/enroll`, {}); LL.toast('Enrolled successfully'); LL.pages.course(id); } catch (err) { LL.toast(err.message, 'err'); } });

  let ratingVal = 0;
  const rate = LL.$('#rate');
  if (rate) rate.querySelectorAll('[data-n]').forEach((s) => s.addEventListener('click', () => {
    ratingVal = +s.getAttribute('data-n');
    rate.querySelectorAll('[data-n]').forEach((x) => x.style.fill = +x.getAttribute('data-n') <= ratingVal ? 'var(--gold)' : 'none');
  }));
  const sr = LL.$('#submit-rating');
  if (sr) sr.addEventListener('click', async () => {
    if (!ratingVal) { LL.toast('Select a star rating', 'err'); return; }
    try { await LL.post(`/courses/${id}/rate`, { rating: ratingVal, review: LL.$('#review-text').value }); LL.toast('Review submitted'); LL.pages.course(id); }
    catch (err) { LL.toast(err.message, 'err'); }
  });
};

LL.pages.lesson = async function (id) {
  await LL.loadMe();
  let d;
  try { d = await LL.get('/lessons/' + id); } catch (e) { LL.shell('learn', `<div class="empty"><i data-lucide="lock"></i><p>${LL.esc(e.message)}</p></div>`, ''); return; }
  const l = d.lesson;
  const videoEmbed = l.video_url
    ? (/(youtube|youtu\.be)/.test(l.video_url)
      ? `<iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px" src="${LL.esc(l.video_url.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/'))}" allowfullscreen></iframe>`
      : `<video controls style="width:100%;border-radius:14px" src="${LL.esc(l.video_url)}"></video>`)
    : `<div class="card" style="aspect-ratio:16/9;display:grid;place-items:center" class="muted"><i data-lucide="video-off" style="width:40px;height:40px;color:var(--ink-faint)"></i></div>`;

  const resources = Array.isArray(l.resources) ? l.resources : [];

  LL.shell('learn', `
    <div style="max-width:860px;margin:0 auto">
      <a class="muted" href="#/course/${l.course_id}" style="font-size:14px"><i data-lucide="arrow-left" style="width:14px;height:14px;vertical-align:-1px"></i> ${LL.esc(d.course.title)}</a>
      <h1 style="font-size:28px;margin:10px 0 18px">${LL.esc(l.title)}</h1>
      ${videoEmbed}
      ${l.notes ? `<div class="card card-pad" style="margin-top:20px"><h3 style="font-size:17px;margin-bottom:10px"><i data-lucide="file-text" style="width:16px;height:16px;vertical-align:-2px"></i> Notes</h3><p class="muted" style="white-space:pre-wrap">${LL.esc(l.notes)}</p></div>` : ''}
      ${resources.length ? `<div class="card card-pad" style="margin-top:16px"><h3 style="font-size:17px;margin-bottom:10px">Resources</h3>${resources.map((r) => `<a class="side-link" href="${LL.esc(r.url || '#')}" target="_blank"><i data-lucide="paperclip"></i>${LL.esc(r.title || r.url)}</a>`).join('')}</div>` : ''}
      ${d.quizzes.length ? `<div class="card card-pad" style="margin-top:16px;display:flex;justify-content:space-between;align-items:center"><b>Lesson quiz: ${LL.esc(d.quizzes[0].title)}</b><button class="btn btn-ghost btn-sm" onclick="LL.go('#/quiz/${d.quizzes[0].id}')">Take quiz</button></div>` : ''}
      <div class="card card-pad" style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-color:rgba(139,92,246,.3)"><span><b>Stuck on this lesson?</b> <span class="muted">Ask LawAdvisor in LegalDesk to explain it.</span></span><button class="btn btn-ghost btn-sm" data-testid="lesson-ask-desk" data-q="${LL.esc(`Explain the LegalLearn lesson "${l.title}" from the course "${d.course.title}" in simple words, with the key provisions.`)}" onclick="LL.askDesk(this.dataset.q)"><i data-lucide="scale"></i>Ask LawAdvisor</button></div>

      <div style="display:flex;justify-content:space-between;margin-top:24px;gap:10px">
        <button class="btn btn-ghost" ${d.prev ? `onclick="LL.go('#/lesson/${d.prev}')"` : 'disabled'}><i data-lucide="arrow-left"></i> Previous</button>
        <button class="btn ${d.completed ? 'btn-ghost' : 'btn-green'}" id="complete-btn" ${d.completed ? 'disabled' : ''}>${d.completed ? '<i data-lucide="check"></i> Completed' : 'Mark complete'}</button>
        <button class="btn btn-ghost" ${d.next ? `onclick="LL.go('#/lesson/${d.next}')"` : 'disabled'}>Next <i data-lucide="arrow-right"></i></button>
      </div>
    </div>
  `, `<h1 style="font-size:20px">Lesson</h1>`);

  const cb = LL.$('#complete-btn');
  if (cb && !d.completed) cb.addEventListener('click', async () => {
    try {
      const r = await LL.post(`/lessons/${id}/complete`, {});
      LL.toast('Lesson completed');
      if (r.certificate) LL.toast('🏆 Certificate earned!');
      if (d.next) LL.go('#/lesson/' + d.next); else LL.pages.lesson(id);
    } catch (err) { LL.toast(err.message, 'err'); }
  });
};

LL.pages.quiz = async function (id) {
  await LL.loadMe();
  let d;
  try { d = await LL.get('/quizzes/' + id); } catch (e) { LL.shell('learn', `<div class="empty"><i data-lucide="lock"></i><p>${LL.esc(e.message)}</p></div>`, ''); return; }
  const answers = {};
  LL.shell('learn', `<div style="max-width:760px;margin:0 auto">
    <h1 style="font-size:28px;margin-bottom:6px">${LL.esc(d.quiz.title)}</h1>
    <p class="muted" style="margin-bottom:20px">Passing score: ${d.quiz.passing_percentage}%</p>
    <div id="quiz-body">
      ${d.questions.map((q, i) => `<div class="card card-pad" style="margin-bottom:14px">
        <b>${i + 1}. ${LL.esc(q.question)}</b>
        <div style="margin-top:12px;display:grid;gap:8px">
          ${(q.options || []).map((o, oi) => `<label class="chip" style="justify-content:flex-start;display:flex;gap:10px;cursor:pointer" data-q="${q.id}" data-o="${oi}"><input type="radio" name="q${q.id}" value="${oi}"> ${LL.esc(o)}</label>`).join('')}
        </div></div>`).join('')}
    </div>
    <button class="btn btn-gold btn-block" id="submit-quiz">Submit quiz</button>
    <div id="quiz-result" style="margin-top:18px"></div>
  </div>`, `<h1 style="font-size:20px">Quiz</h1>`);

  document.querySelectorAll('[data-q]').forEach((lbl) => lbl.addEventListener('click', () => {
    const qid = lbl.getAttribute('data-q');
    document.querySelectorAll(`[data-q="${qid}"]`).forEach((x) => x.classList.remove('on'));
    lbl.classList.add('on'); answers[qid] = +lbl.getAttribute('data-o');
  }));
  LL.$('#submit-quiz').addEventListener('click', async () => {
    const payload = { answers: Object.keys(answers).map((qid) => ({ question_id: qid, selected_index: answers[qid] })) };
    if (payload.answers.length < d.questions.length) { LL.toast('Answer all questions', 'err'); return; }
    try {
      const r = await LL.post(`/quizzes/${id}/submit`, payload);
      LL.$('#quiz-result').innerHTML = `<div class="card card-pad center" style="border-color:${r.passed ? 'var(--green-bright)' : 'var(--eyes)'}">
        <h2 style="font-size:30px;color:${r.passed ? 'var(--green-bright)' : '#ef8f8f'}">${r.passed ? 'Passed!' : 'Not passed'}</h2>
        <p class="muted">You scored ${r.score}% (${r.correct}/${r.total}) · needed ${r.passing_percentage}%</p>
        ${r.certificate ? '<p class="gold" style="margin-top:8px">🏆 Certificate earned!</p>' : ''}
        ${!r.passed ? '<button class="btn btn-ghost btn-sm" style="margin-top:12px" onclick="LL.pages.quiz(\'' + id + '\')">Retake quiz</button>' : ''}</div>`;
      window.scrollTo(0, document.body.scrollHeight);
    } catch (err) { LL.toast(err.message, 'err'); }
  });
};

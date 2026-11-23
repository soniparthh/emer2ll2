var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.instructor = async function () {
  await LL.loadMe();
  const status = await LL.get('/instructor/status');

  if (status.is_instructor && status.instructor_status === 'approved') return studio();

  // application view
  const st = status.instructor_status;
  const pending = ['pending', 'under_review'].includes(st);
  const app = status.application;
  const pf = status.prefill;

  LL.shell('instructor', `
    <div style="max-width:720px">
      <div class="card card-pad" style="margin-bottom:20px;display:flex;gap:16px;align-items:center">
        <div class="mod-icon" style="background:var(--connect)22;color:var(--connect);margin:0"><i data-lucide="presentation"></i></div>
        <div><h3 style="font-size:20px">Become an Instructor</h3><p class="muted" style="font-size:14px">Teach on LegalLearn. Any identity can apply. ${st !== 'none' ? `Current status: <b class="gold">${st.replace('_', ' ')}</b>` : ''}</p></div>
      </div>

      ${pending ? `<div class="card card-pad center"><i data-lucide="clock" style="width:40px;height:40px;color:var(--gold-bright)"></i><h3 style="margin:12px 0 6px">Application under review</h3><p class="muted">Submitted ${app ? new Date(app.created_at).toLocaleDateString() : ''}. You'll be notified once a decision is made. You cannot submit a new application while one is in review.</p></div>`
      : `<div class="card card-pad">
        <h3 style="font-size:18px;margin-bottom:16px">${st === 'rejected' || st === 'resubmission_required' ? 'Reapply' : 'Application'}</h3>
        ${app && app.review_note ? `<div class="card card-pad" style="background:rgba(209,67,67,.08);margin-bottom:16px"><b>Reviewer note:</b> <span class="muted">${LL.esc(app.review_note)}</span></div>` : ''}
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Full Name</label><input class="input" value="${LL.esc(pf.full_name)}" disabled></div>
          <div class="field"><label>Identity</label><input class="input" value="${LL.identityLabel(pf.identity)}" disabled></div>
        </div>
        <div class="field"><label>Why do you want to teach? <span class="faint">(max 200 words)</span></label>
          <textarea class="input" id="app-desc" style="min-height:140px">${app ? LL.esc(app.description) : ''}</textarea>
          <div class="hint"><span id="wc">0</span> / 200 words</div></div>
        <div class="field"><label>Resume <span class="faint">(PDF, DOC, DOCX)</span></label><input class="input" type="file" id="app-resume" accept=".pdf,.doc,.docx"></div>
        <button class="btn btn-gold" id="app-submit">Submit application</button>
      </div>`}
    </div>
  `, `<h1>Instructor Studio</h1>`);

  if (!pending) {
    const ta = LL.$('#app-desc');
    const wc = () => { LL.$('#wc').textContent = ta.value.trim().split(/\s+/).filter(Boolean).length; };
    ta.addEventListener('input', wc); wc();
    LL.$('#app-submit').addEventListener('click', async () => {
      const words = ta.value.trim().split(/\s+/).filter(Boolean).length;
      if (!ta.value.trim()) { LL.toast('Description required', 'err'); return; }
      if (words > 200) { LL.toast('Max 200 words', 'err'); return; }
      const fd = new FormData();
      fd.append('description', ta.value);
      const r = LL.$('#app-resume').files[0]; if (r) fd.append('resume', r);
      try { await LL.post('/instructor/apply', fd, true); LL.toast('Application submitted'); LL.pages.instructor(); }
      catch (e) { LL.toast(e.message, 'err'); }
    });
  }

  async function studio() {
    let courses = [];
    try { courses = (await LL.get('/instructor/courses')).courses; } catch (e) {}
    LL.shell('instructor', `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px">
        <p class="muted">Create and manage your courses</p>
        <button class="btn btn-gold btn-sm" onclick="LL.newCourse()"><i data-lucide="plus"></i>New course</button>
      </div>
      ${courses.length ? `<div class="grid g3">${courses.map((c) => `<div class="card" style="cursor:pointer" onclick="LL.go('#/manage-course/${c.id}')">
        <img class="card-thumb" src="${LL.esc(c.thumbnail_url || LL.ASSETS.hero)}">
        <div class="card-pad"><div style="display:flex;justify-content:space-between;margin-bottom:8px"><span class="badge ${c.status === 'published' ? 'badge-green' : c.status === 'archived' ? 'badge-red' : 'badge-gray'}">${c.status}</span><span class="muted" style="font-size:12px">${c.student_count || 0} students</span></div><b>${LL.esc(c.title)}</b></div></div>`).join('')}</div>`
      : `<div class="empty"><i data-lucide="presentation"></i><p>No courses yet. Create your first course!</p></div>`}
    `, `<h1>Instructor Studio</h1>`);
  }
};

LL.newCourse = async function () {
  const meta = await LL.loadMeta();
  let cats = [];
  try { cats = (await LL.get('/courses/categories')).categories; } catch (e) {}
  LL.modal('Create Course', `
    <div class="field"><label>Title <span class="req">*</span></label><input class="input" id="nc-title"></div>
    <div class="field"><label>Description</label><textarea class="input" id="nc-desc"></textarea></div>
    <div class="grid g2" style="gap:14px">
      <div class="field"><label>Category</label><select class="select" id="nc-cat"><option value="">None</option>${cats.map((c) => `<option value="${c.id}">${LL.esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Difficulty</label><select class="select" id="nc-diff"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
    </div>
    <div class="grid g2" style="gap:14px">
      <div class="field"><label>Access Type</label><select class="select" id="nc-access"><option value="restricted">Restricted (enroll)</option><option value="free_open">Free / Open</option></select></div>
      <div class="field"><label>Duration</label><input class="input" id="nc-dur" placeholder="e.g. 4 hours"></div>
    </div>
    <div class="field"><label>Thumbnail URL</label><input class="input" id="nc-thumb" placeholder="https://..."></div>
    <button class="btn btn-gold btn-block" id="nc-save">Create course</button>`, (root, close) => {
    LL.$('#nc-save', root).addEventListener('click', async () => {
      try {
        const r = await LL.post('/instructor/courses', {
          title: LL.$('#nc-title').value, description: LL.$('#nc-desc').value, category_id: LL.$('#nc-cat').value || null,
          difficulty: LL.$('#nc-diff').value, access_type: LL.$('#nc-access').value, duration: LL.$('#nc-dur').value, thumbnail_url: LL.$('#nc-thumb').value || null,
        });
        LL.toast('Course created'); close(); LL.go('#/manage-course/' + r.course.id);
      } catch (e) { LL.toast(e.message, 'err'); }
    });
  });
};

LL.pages.manageCourse = async function (id) {
  await LL.loadMe();
  let d;
  try { d = await LL.get('/instructor/courses/' + id); } catch (e) { LL.shell('instructor', `<div class="empty"><i data-lucide="alert-circle"></i><p>${LL.esc(e.message)}</p></div>`, ''); return; }
  const c = d.course;

  LL.shell('instructor', `
    <div class="card card-pad" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
      <div><span class="badge ${c.status === 'published' ? 'badge-green' : 'badge-gray'}">${c.status}</span><h2 style="font-size:22px;margin-top:8px">${LL.esc(c.title)}</h2></div>
      <div style="display:flex;gap:10px">
        ${c.status === 'published'
          ? `<button class="btn btn-ghost btn-sm" onclick="LL.setCourseStatus('${id}','draft')">Unpublish</button>`
          : `<button class="btn btn-green btn-sm" onclick="LL.setCourseStatus('${id}','published')"><i data-lucide="rocket"></i>Publish</button>`}
        <button class="btn btn-ghost btn-sm" onclick="LL.editCourse('${id}')"><i data-lucide="pencil"></i>Edit details</button>
        <button class="btn btn-ghost btn-sm" onclick="LL.go('#/course/${id}')"><i data-lucide="eye"></i>Preview</button>
      </div>
    </div>

    <div class="tabs"><div class="tab active" data-t="lessons">Lessons (${d.lessons.length})</div><div class="tab" data-t="quizzes">Quizzes (${d.quizzes.length})</div></div>

    <div data-p="lessons">
      ${d.lessons.map((l, i) => `<div class="card card-pad" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center">
        <div style="display:flex;gap:12px;align-items:center"><span class="pill" style="width:28px;justify-content:center;padding:4px 0">${i + 1}</span><b>${LL.esc(l.title)}</b></div>
        <div class="icon-btn" onclick="LL.delLesson('${l.id}','${id}')"><i data-lucide="trash-2"></i></div></div>`).join('')}
      <button class="btn btn-ghost" style="margin-top:8px" onclick="LL.addLesson('${id}')"><i data-lucide="plus"></i>Add lesson</button>
    </div>

    <div data-p="quizzes" style="display:none">
      ${d.quizzes.map((q) => `<div class="card card-pad" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center">
        <div><b>${LL.esc(q.title)}</b> <span class="muted" style="font-size:12px">· ${q.questions.length} questions · pass ${q.passing_percentage}%</span></div>
        <div class="icon-btn" onclick="LL.delQuiz('${q.id}','${id}')"><i data-lucide="trash-2"></i></div></div>`).join('')}
      <button class="btn btn-ghost" style="margin-top:8px" onclick="LL.addQuiz('${id}')"><i data-lucide="plus"></i>Add quiz</button>
    </div>
  `, `<h1 style="font-size:20px"><a class="muted" href="#/instructor" style="font-size:14px"><i data-lucide="arrow-left" style="width:14px;height:14px;vertical-align:-1px"></i> Studio</a></h1>`);

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active')); t.classList.add('active');
    document.querySelectorAll('[data-p]').forEach((pn) => pn.style.display = pn.getAttribute('data-p') === t.getAttribute('data-t') ? 'block' : 'none');
  }));
};

LL.setCourseStatus = async function (id, status) { try { await LL.post(`/instructor/courses/${id}/status`, { status }); LL.toast('Course ' + status); LL.pages.manageCourse(id); } catch (e) { LL.toast(e.message, 'err'); } };

LL.editCourse = async function (id) {
  const meta = await LL.loadMeta();
  let cats = [], course = {};
  try { cats = (await LL.get('/courses/categories')).categories; } catch (e) {}
  try { course = (await LL.get('/instructor/courses/' + id)).course; } catch (e) { LL.toast('Could not load course', 'err'); return; }
  const published = course.status === 'published';
  const lockNote = published ? '<span class="faint">(locked after publishing)</span>' : '';
  LL.modal('Edit Course Details', `
    <div class="field"><label>Title ${lockNote}</label><input class="input" id="ec-title" value="${LL.esc(course.title)}" ${published ? 'disabled' : ''}></div>
    <div class="field"><label>Description / Bio ${lockNote}</label><textarea class="input" id="ec-desc" ${published ? 'disabled' : ''}>${LL.esc(course.description || '')}</textarea></div>
    <div class="grid g2" style="gap:14px">
      <div class="field"><label>Category</label><select class="select" id="ec-cat"><option value="">None</option>${cats.map((c) => `<option value="${c.id}" ${course.category_id === c.id ? 'selected' : ''}>${LL.esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Difficulty</label><select class="select" id="ec-diff">${meta.difficulties.map((d) => `<option ${course.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
    </div>
    <div class="grid g2" style="gap:14px">
      <div class="field"><label>Access Type</label><select class="select" id="ec-access"><option value="restricted" ${course.access_type === 'restricted' ? 'selected' : ''}>Restricted (enroll)</option><option value="free_open" ${course.access_type === 'free_open' ? 'selected' : ''}>Free / Open</option></select></div>
      <div class="field"><label>Duration</label><input class="input" id="ec-dur" value="${LL.esc(course.duration || '')}"></div>
    </div>
    <div class="field"><label>Language</label><input class="input" id="ec-lang" value="${LL.esc(course.language || 'English')}"></div>
    <div class="field"><label>Cover Image — upload new</label><input class="input" type="file" id="ec-thumb" accept="image/*"></div>
    <div class="field"><label>…or Cover Image URL</label><input class="input" id="ec-thumb-url" value="${LL.esc(course.thumbnail_url || '')}" placeholder="https://..."></div>
    ${published ? '<p class="hint">Title & description are locked now that the course is published. All other details remain editable.</p>' : ''}
    <button class="btn btn-gold btn-block" id="ec-save">Save details</button>`, (root, close) => {
    LL.$('#ec-save', root).addEventListener('click', async () => {
      const btn = LL.$('#ec-save', root); btn.disabled = true; btn.textContent = 'Saving...';
      try {
        const tf = LL.$('#ec-thumb').files[0];
        let thumbnail_url = LL.$('#ec-thumb-url').value.trim() || null;
        if (tf) { const r = await LL.post('/instructor/upload-thumbnail', (() => { const fd = new FormData(); fd.append('file', tf); return fd; })(), true); thumbnail_url = r.url; }
        const payload = { category_id: LL.$('#ec-cat').value || null, difficulty: LL.$('#ec-diff').value, access_type: LL.$('#ec-access').value, duration: LL.$('#ec-dur').value, language: LL.$('#ec-lang').value, thumbnail_url };
        if (!published) { payload.title = LL.$('#ec-title').value; payload.description = LL.$('#ec-desc').value; }
        await LL.put('/instructor/courses/' + id, payload);
        LL.toast('Course details updated'); close(); LL.pages.manageCourse(id);
      } catch (e) { LL.toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Save details'; }
    });
  });
};
LL.delLesson = async function (lid, cid) { try { await LL.del('/instructor/lessons/' + lid); LL.toast('Lesson deleted'); LL.pages.manageCourse(cid); } catch (e) { LL.toast(e.message, 'err'); } };
LL.delQuiz = async function (qid, cid) { try { await LL.del('/instructor/quizzes/' + qid); LL.toast('Quiz deleted'); LL.pages.manageCourse(cid); } catch (e) { LL.toast(e.message, 'err'); } };

LL.addLesson = function (cid) {
  LL.modal('Add Lesson', `
    <div class="field"><label>Title <span class="req">*</span></label><input class="input" id="al-title"></div>
    <div class="field"><label>Video URL <span class="faint">(YouTube or mp4)</span></label><input class="input" id="al-video" placeholder="https://youtube.com/watch?v=..."></div>
    <div class="field"><label>Notes</label><textarea class="input" id="al-notes"></textarea></div>
    <div class="field"><label>Resource URL <span class="faint">(optional)</span></label><input class="input" id="al-res" placeholder="https://..."></div>
    <button class="btn btn-gold btn-block" id="al-save">Add lesson</button>`, (root, close) => {
    LL.$('#al-save', root).addEventListener('click', async () => {
      const resources = LL.$('#al-res').value ? [{ title: 'Resource', url: LL.$('#al-res').value }] : [];
      try { await LL.post(`/instructor/courses/${cid}/lessons`, { title: LL.$('#al-title').value, video_url: LL.$('#al-video').value, notes: LL.$('#al-notes').value, resources }); LL.toast('Lesson added'); close(); LL.pages.manageCourse(cid); }
      catch (e) { LL.toast(e.message, 'err'); }
    });
  });
};

LL.addQuiz = function (cid) {
  let qCount = 0;
  const qBlock = () => `<div class="card card-pad q-block" style="margin-bottom:12px">
    <div class="field"><label>Question</label><input class="input q-text"></div>
    ${[0, 1, 2, 3].map((i) => `<div class="field" style="margin-bottom:8px"><label style="display:flex;gap:8px;align-items:center"><input type="radio" name="correct-${qCount}" value="${i}" class="q-correct" ${i === 0 ? 'checked' : ''}> Option ${i + 1} ${i === 0 ? '(mark correct)' : ''}</label><input class="input q-opt" placeholder="Option ${i + 1}"></div>`).join('')}
  </div>`;
  LL.modal('Add Quiz', `
    <div class="field"><label>Quiz Title <span class="req">*</span></label><input class="input" id="aq-title"></div>
    <div class="field"><label>Passing %</label><input class="input" id="aq-pass" type="number" value="60"></div>
    <div id="aq-questions"></div>
    <button class="btn btn-ghost btn-sm" id="aq-addq" style="margin-bottom:14px"><i data-lucide="plus"></i>Add question</button>
    <button class="btn btn-gold btn-block" id="aq-save">Create quiz</button>`, (root, close) => {
    const wrap = LL.$('#aq-questions', root);
    const addQ = () => { wrap.insertAdjacentHTML('beforeend', qBlock()); qCount++; LL.icons(); };
    addQ();
    LL.$('#aq-addq', root).addEventListener('click', addQ);
    LL.$('#aq-save', root).addEventListener('click', async () => {
      const questions = [...wrap.querySelectorAll('.q-block')].map((b, idx) => {
        const opts = [...b.querySelectorAll('.q-opt')].map((o) => o.value).filter(Boolean);
        const correct = b.querySelector('.q-correct:checked');
        return { question: b.querySelector('.q-text').value, options: opts, correct_index: correct ? +correct.value : 0 };
      }).filter((q) => q.question && q.options.length >= 2);
      if (!questions.length) { LL.toast('Add at least one question with 2+ options', 'err'); return; }
      try { await LL.post(`/instructor/courses/${cid}/quizzes`, { title: LL.$('#aq-title').value || 'Quiz', passing_percentage: +LL.$('#aq-pass').value || 60, questions }); LL.toast('Quiz created'); close(); LL.pages.manageCourse(cid); }
      catch (e) { LL.toast(e.message, 'err'); }
    });
  });
};

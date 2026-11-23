var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.profileSetup = async function () {
  const meta = await LL.loadMeta();
  await LL.loadMe();
  if (LL.state.profile && LL.state.profile.profile_completed) { location.hash = '#/dashboard'; return; }

  const st = { identity: null, langs: new Set(), areas: new Set(), courts: new Set() };

  function idStep() {
    const cards = [
      ['general_public', 'user', 'General Public', 'Learn and browse the legal world.'],
      ['law_student', 'graduation-cap', 'Law Student', 'Track courses, progress & certificates.'],
      ['lawyer', 'gavel', 'Lawyer', 'Networking, jobs & professional tools.'],
      ['organization', 'building-2', 'Law Firm / Organization', 'Post jobs & manage applications.'],
    ];
    LL.render(`<div style="max-width:820px;margin:0 auto;padding:60px 24px">
      <a class="brand" href="#/" style="margin-bottom:26px;display:inline-flex"><img class="mark" src="${LL.ASSETS.emblem}">Legal<b>Lens</b></a>
      <div class="stepper"><div class="step on"></div><div class="step"></div></div>
      <span class="eyebrow">Step 1 of 2</span>
      <h1 style="font-size:36px;margin:10px 0 8px">Choose your identity</h1>
      <p class="muted" style="margin-bottom:28px">This decides your profile fields. It cannot be changed later.</p>
      <div class="grid g2" id="id-cards">
        ${cards.map((c) => `<div class="card identity-card" data-id="${c[0]}"><i data-lucide="${c[1]}"></i><h3 style="font-size:20px">${c[2]}</h3><p class="muted" style="font-size:14px">${c[3]}</p></div>`).join('')}
      </div>
      <button class="btn btn-gold" id="id-next" style="margin-top:26px" disabled>Continue <i data-lucide="arrow-right"></i></button>
    </div>`);
    document.querySelectorAll('.identity-card').forEach((c) => c.addEventListener('click', () => {
      document.querySelectorAll('.identity-card').forEach((x) => x.classList.remove('sel'));
      c.classList.add('sel'); st.identity = c.getAttribute('data-id'); LL.$('#id-next').disabled = false;
    }));
    LL.$('#id-next').addEventListener('click', formStep);
  }

  function chipset(items, set) {
    return `<div class="chips">${items.map((i) => `<span class="chip" data-chip="${LL.esc(i)}">${LL.esc(i)}</span>`).join('')}</div>`;
  }
  function wireChips(container, set, max) {
    container.querySelectorAll('[data-chip]').forEach((ch) => ch.addEventListener('click', () => {
      const v = ch.getAttribute('data-chip');
      if (set.has(v)) { set.delete(v); ch.classList.remove('on'); }
      else { if (max && set.size >= max) { LL.toast(`Max ${max} selections`, 'err'); return; } set.add(v); ch.classList.add('on'); }
    }));
  }

  function commonFields() {
    return `
      <div class="grid g2" style="gap:14px">
        <div class="field"><label>Date of Birth</label><input class="input" type="date" id="dob"></div>
        <div class="field"><label>Gender</label><select class="select" id="gender"><option value="">Select</option>${meta.genders.map((g) => `<option>${g}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Bio</label><textarea class="input" id="bio" maxlength="500" placeholder="Tell us about yourself (max 500 chars)"></textarea></div>
      <div class="field"><label>Languages <span class="faint">(max 10)</span></label><div id="langs">${chipset(meta.languages)}</div></div>
      <div class="grid g3" style="gap:14px">
        <div class="field"><label>Country</label><input class="input" id="country" placeholder="India" value="India"></div>
        <div class="field"><label>State</label><input class="input" id="state" placeholder="Maharashtra"></div>
        <div class="field"><label>City</label><input class="input" id="city" placeholder="Mumbai"></div>
      </div>`;
  }

  function roleFields() {
    if (st.identity === 'law_student') {
      return `<div class="card card-pad" style="margin:22px 0"><h3 style="font-size:19px;margin-bottom:16px">Student details</h3>
        <div class="field"><label>College / University <span class="req">*</span></label><input class="input" id="college" placeholder="National Law University Delhi"></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Course <span class="req">*</span></label><select class="select" id="course">${meta.student_courses.map((c) => `<option>${c}</option>`).join('')}</select></div>
          <div class="field"><label>Current Year <span class="req">*</span></label><select class="select" id="current_year">${meta.student_years.map((y) => `<option>${y}</option>`).join('')}</select></div>
        </div>
        <div class="field" id="course-other-wrap" style="display:none"><label>Specify Course</label><input class="input" id="course_other" placeholder="Your course"></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Roll Number</label><input class="input" id="roll_number" maxlength="30"></div>
          <div class="field"><label>Student ID</label><input class="input" id="student_id" maxlength="30"></div>
        </div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Graduation Year</label><input class="input" id="graduation_year" type="number" placeholder="2026"></div>
          <div class="field"><label>LinkedIn</label><input class="input" id="linkedin" placeholder="https://linkedin.com/in/..."></div>
        </div></div>`;
    }
    if (st.identity === 'lawyer') {
      return `<div class="card card-pad" style="margin:22px 0"><h3 style="font-size:19px;margin-bottom:16px">Professional details</h3>
        <div class="field"><label>State Bar Council <span class="req">*</span></label>
          <select class="select" id="state_bar_council"><option value="">Select bar council</option>${meta.state_bar_councils.map((c) => `<option value="${LL.esc(c.name)}" data-prefix="${c.prefix}">${LL.esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Enrollment Number <span class="req">*</span></label>
          <div class="prefix-box"><span class="prefix" id="enr-prefix">—</span><input class="input" id="enrollment_remainder" placeholder="1234/2022" disabled></div>
          <div class="hint">Select a bar council first. Prefix is auto-filled and locked.</div></div>
        <div class="field"><label>Practice Status <span class="req">*</span></label><select class="select" id="practice_status">${meta.practice_status.map((p) => `<option>${p}</option>`).join('')}</select></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Experience (years)</label><input class="input" id="experience" type="number" min="0" max="60"></div>
          <div class="field"><label>Chamber</label><input class="input" id="chamber" placeholder="Chamber / firm name"></div>
        </div>
        <div class="field"><label>Practice Areas <span class="faint">(max 10)</span></label><div id="areas">${chipset(meta.practice_areas)}</div></div>
        <div class="field"><label>Courts</label><div id="courts">${chipset(meta.courts)}</div></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Website</label><input class="input" id="website" placeholder="https://..."></div>
          <div class="field"><label>LinkedIn</label><input class="input" id="linkedin" placeholder="https://linkedin.com/in/..."></div>
        </div></div>`;
    }
    if (st.identity === 'organization') {
      return `<div class="card card-pad" style="margin:22px 0"><h3 style="font-size:19px;margin-bottom:16px">Organization details</h3>
        <div class="field"><label>Organization Name <span class="req">*</span></label><input class="input" id="org_name" placeholder="Sharma & Associates LLP"></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Organization Type <span class="req">*</span></label><select class="select" id="org_type">${meta.org_types.map((t) => `<option>${t}</option>`).join('')}</select></div>
          <div class="field"><label>Representative Designation <span class="req">*</span></label><input class="input" id="rep_designation" maxlength="80" placeholder="Managing Partner"></div>
        </div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Identifier Type <span class="req">*</span></label><select class="select" id="identifier_type">${meta.identifier_types.map((t) => `<option>${t}</option>`).join('')}</select></div>
          <div class="field"><label>Registration Number <span class="req">*</span></label><input class="input" id="registration_number" placeholder="U74140DL2023PTC123456" style="text-transform:uppercase"><div class="hint" id="id-hint"></div></div>
        </div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Website</label><input class="input" id="website" placeholder="https://..."></div>
          <div class="field"><label>City</label><input class="input" id="org_city" placeholder="New Delhi"></div>
        </div>
        <div class="field"><label>Address</label><textarea class="input" id="address" maxlength="250" placeholder="Registered address"></textarea></div>
        </div>`;
    }
    return '';
  }

  function formStep() {
    LL.render(`<div style="max-width:760px;margin:0 auto;padding:50px 24px">
      <div class="stepper"><div class="step on"></div><div class="step on"></div></div>
      <span class="eyebrow">Step 2 of 2 · ${LL.identityLabel(st.identity)}</span>
      <h1 style="font-size:34px;margin:10px 0 22px">Complete your profile</h1>
      <div class="card card-pad"><h3 style="font-size:19px;margin-bottom:16px">Basic information</h3>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Full Name <span class="req">*</span></label><input class="input" id="full_name" value="${LL.esc(LL.state.profile.full_name)}"></div>
          <div class="field"><label>Username <span class="req">*</span></label><input class="input" value="${LL.esc(LL.state.profile.username)}" disabled></div>
        </div>
        ${commonFields()}
      </div>
      ${roleFields()}
      <button class="btn btn-gold btn-block" id="save-profile" style="margin-top:8px" data-testid="profile-save">Save & continue to dashboard</button>
      <div style="height:40px"></div>
    </div>`);

    wireChips(LL.$('#langs'), st.langs, 10);
    if (st.identity === 'lawyer') {
      wireChips(LL.$('#areas'), st.areas, 10);
      wireChips(LL.$('#courts'), st.courts);
      const sel = LL.$('#state_bar_council');
      sel.addEventListener('change', () => {
        const opt = sel.options[sel.selectedIndex];
        const pfx = opt.getAttribute('data-prefix');
        LL.$('#enr-prefix').textContent = pfx ? pfx + '/' : '—';
        LL.$('#enrollment_remainder').disabled = !pfx;
      });
    }
    if (st.identity === 'law_student') {
      LL.$('#course').addEventListener('change', (e) => { LL.$('#course-other-wrap').style.display = e.target.value === 'Other' ? 'block' : 'none'; });
    }
    if (st.identity === 'organization') {
      const hints = { CIN: 'e.g. U74140DL2023PTC123456 · 21 chars', LLPIN: 'e.g. AAB-1234', GSTIN: 'e.g. 27ABCDE1234F1Z5 · 15 chars' };
      const it = LL.$('#identifier_type');
      const upd = () => { LL.$('#id-hint').textContent = hints[it.value]; };
      it.addEventListener('change', upd); upd();
      LL.$('#registration_number').addEventListener('input', (e) => e.target.value = e.target.value.toUpperCase());
    }
    LL.$('#save-profile').addEventListener('click', save);
  }

  async function save() {
    const btn = LL.$('#save-profile'); btn.disabled = true;
    const val = (id) => { const el = LL.$('#' + id); return el ? el.value.trim() : undefined; };
    const body = {
      identity: st.identity, full_name: val('full_name'),
      dob: val('dob') || undefined, gender: val('gender') || undefined, bio: val('bio') || undefined,
      languages: [...st.langs], country: val('country'), state: val('state'), city: val('city'),
    };
    if (st.identity === 'law_student') Object.assign(body, {
      college: val('college'), course: val('course'), course_other: val('course_other'), current_year: val('current_year'),
      roll_number: val('roll_number') || undefined, student_id: val('student_id') || undefined,
      graduation_year: val('graduation_year') || undefined, linkedin: val('linkedin') || undefined,
    });
    if (st.identity === 'lawyer') Object.assign(body, {
      state_bar_council: val('state_bar_council'), enrollment_remainder: val('enrollment_remainder'),
      practice_status: val('practice_status'), experience: val('experience') || undefined, chamber: val('chamber') || undefined,
      practice_areas: [...st.areas], courts: [...st.courts], website: val('website') || undefined, linkedin: val('linkedin') || undefined,
    });
    if (st.identity === 'organization') Object.assign(body, {
      org_name: val('org_name'), org_type: val('org_type'), identifier_type: val('identifier_type'),
      registration_number: val('registration_number'), rep_designation: val('rep_designation'),
      website: val('website') || undefined, address: val('address') || undefined, city: val('org_city') || undefined,
    });
    try {
      await LL.post('/profile/setup', body);
      LL.toast('Profile saved');
      LL.state.profile = null;
      location.hash = '#/dashboard';
    } catch (err) { LL.toast(err.message, 'err'); btn.disabled = false; }
  }

  idStep();
};

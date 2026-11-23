var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.settings = async function () {
  const meta = await LL.loadMeta();
  const d = await LL.loadMe();
  const p = d.profile, det = d.details || {};

  const langChips = meta.languages.map((l) => `<span class="chip ${(p.languages || []).includes(l) ? 'on' : ''}" data-chip="${l}">${l}</span>`).join('');
  const areasChips = p.identity === 'lawyer' ? meta.practice_areas.map((a) => `<span class="chip ${(det.practice_areas || []).includes(a) ? 'on' : ''}" data-chip="${a}">${a}</span>`).join('') : '';

  const roleEditable = () => {
    if (p.identity === 'lawyer') return `
      <div class="grid g2" style="gap:14px">
        <div class="field"><label>Experience (years)</label><input class="input" id="experience" type="number" value="${det.experience ?? ''}"></div>
        <div class="field"><label>Website</label><input class="input" id="website" value="${LL.esc(det.website || '')}"></div>
      </div>
      <div class="field"><label>Practice Areas</label><div id="areas">${areasChips}</div></div>
      <div class="kv"><span>State Bar Council</span><b>${LL.esc(det.state_bar_council || '—')}</b></div>
      <div class="kv"><span>Enrollment Number <span class="faint">(locked)</span></span><b>${LL.esc(det.enrollment_number || '—')}</b></div>`;
    if (p.identity === 'organization') return `
      <div class="grid g2" style="gap:14px">
        <div class="field"><label>Website</label><input class="input" id="website" value="${LL.esc(det.website || '')}"></div>
        <div class="field"><label>City</label><input class="input" id="org_city" value="${LL.esc(det.city || '')}"></div>
      </div>
      <div class="field"><label>Address</label><textarea class="input" id="address" maxlength="250">${LL.esc(det.address || '')}</textarea></div>
      <div class="kv"><span>Organization</span><b>${LL.esc(det.org_name || '—')}</b></div>
      <div class="kv"><span>${LL.esc(det.identifier_type || 'Identifier')} <span class="faint">(locked)</span></span><b>${LL.esc(det.registration_number || '—')}</b></div>`;
    if (p.identity === 'law_student') return `
      <div class="kv"><span>College</span><b>${LL.esc(det.college || '—')}</b></div>
      <div class="kv"><span>Course</span><b>${LL.esc(det.course || '—')} · ${LL.esc(det.current_year || '')}</b></div>`;
    return '';
  };

  LL.shell('settings', `
    <div class="tabs"><div class="tab active" data-tab="profile">Profile</div><div class="tab" data-tab="account">Account & Security</div></div>

    <div data-panel="profile">
      <div class="card card-pad" style="margin-bottom:22px;display:flex;gap:20px;align-items:center;flex-wrap:wrap">
        ${LL.avatarFor(p).replace('avatar', 'avatar avatar-lg')}
        <div>
          <input type="file" id="avatar-file" accept="image/*" style="display:none">
          <button class="btn btn-ghost btn-sm" onclick="document.getElementById('avatar-file').click()"><i data-lucide="camera"></i>Change photo</button>
          <div class="hint">JPG, PNG, WEBP · max 5MB · 1:1 recommended</div>
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="font-size:19px;margin-bottom:16px">Basic information</h3>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Full Name</label><input class="input" id="full_name" value="${LL.esc(p.full_name)}"></div>
          <div class="field"><label>Username <span class="faint">(restricted)</span></label><input class="input" value="${LL.esc(p.username)}" disabled></div>
        </div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Email <span class="faint">(locked)</span></label><input class="input" value="${LL.esc(d.email || p.email)}" disabled></div>
          <div class="field"><label>Phone <span class="faint">(locked)</span></label><input class="input" value="${LL.esc(p.phone)}" disabled></div>
        </div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label>Date of Birth</label><input class="input" type="date" id="dob" value="${p.dob || ''}"></div>
          <div class="field"><label>Gender</label><select class="select" id="gender"><option value="">Select</option>${meta.genders.map((g) => `<option ${p.gender === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Bio</label><textarea class="input" id="bio" maxlength="500">${LL.esc(p.bio || '')}</textarea></div>
        <div class="field"><label>Languages</label><div id="langs">${langChips}</div></div>
        <div class="grid g3" style="gap:14px">
          <div class="field"><label>Country</label><input class="input" id="country" value="${LL.esc(p.country || '')}"></div>
          <div class="field"><label>State</label><input class="input" id="state" value="${LL.esc(p.state || '')}"></div>
          <div class="field"><label>City</label><input class="input" id="city" value="${LL.esc(p.city || '')}"></div>
        </div>
        <h3 style="font-size:19px;margin:20px 0 12px">${LL.identityLabel(p.identity)} details</h3>
        ${roleEditable()}
        <button class="btn btn-gold" id="save-btn" style="margin-top:18px">Save changes</button>
      </div>
    </div>

    <div data-panel="account" style="display:none">
      <div class="card card-pad" style="margin-bottom:22px">
        <h3 style="font-size:19px;margin-bottom:6px">Identity</h3>
        <div class="kv"><span>Identity <span class="faint">(locked)</span></span><b>${LL.identityLabel(p.identity)}</b></div>
        <div class="kv"><span>Instructor</span><b>${LL.isInstructor() ? 'Approved' : (p.instructor_status !== 'none' ? p.instructor_status : 'Not applied')}</b></div>
      </div>
      <div class="card card-pad" style="border-color:rgba(209,67,67,.3)">
        <h3 style="font-size:19px;color:#ef8f8f;margin-bottom:6px">Danger zone</h3>
        <p class="muted" style="font-size:14px;margin-bottom:14px">Account deletion is immediate and final. Sensitive data is removed; content others depend on is anonymized and retained.</p>
        <button class="btn btn-ghost btn-sm" style="border-color:rgba(209,67,67,.4);color:#ef8f8f" onclick="LL.confirmDelete()">Delete my account</button>
      </div>
    </div>
  `, `<h1>Settings</h1>`);

  // tabs
  const langSet = new Set(p.languages || []);
  const areaSet = new Set(det.practice_areas || []);
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active')); t.classList.add('active');
    document.querySelectorAll('[data-panel]').forEach((pn) => pn.style.display = pn.getAttribute('data-panel') === t.getAttribute('data-tab') ? 'block' : 'none');
  }));
  const bindChips = (sel, set, max) => LL.$(sel) && LL.$(sel).querySelectorAll('[data-chip]').forEach((ch) => ch.addEventListener('click', () => {
    const v = ch.getAttribute('data-chip');
    if (set.has(v)) { set.delete(v); ch.classList.remove('on'); } else { if (max && set.size >= max) return; set.add(v); ch.classList.add('on'); }
  }));
  bindChips('#langs', langSet, 10); bindChips('#areas', areaSet, 10);

  LL.$('#avatar-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fd = new FormData(); fd.append('photo', f);
    try { await LL.post('/profile/avatar', fd, true); LL.toast('Photo updated'); LL.state.profile = null; LL.pages.settings(); }
    catch (err) { LL.toast(err.message, 'err'); }
  });

  LL.$('#save-btn').addEventListener('click', async () => {
    const v = (id) => { const el = LL.$('#' + id); return el ? el.value.trim() : undefined; };
    const body = { full_name: v('full_name'), dob: v('dob') || undefined, gender: v('gender') || undefined, bio: v('bio'), languages: [...langSet], country: v('country'), state: v('state'), city: v('city') };
    if (p.identity === 'lawyer') Object.assign(body, { experience: v('experience') || undefined, website: v('website') || undefined, practice_areas: [...areaSet] });
    if (p.identity === 'organization') Object.assign(body, { website: v('website') || undefined, city: v('org_city') || undefined, address: v('address') || undefined });
    try { await LL.put('/profile', body); LL.toast('Profile updated'); LL.state.profile = null; }
    catch (err) { LL.toast(err.message, 'err'); }
  });
};

LL.confirmDelete = function () {
  LL.modal('Delete account', `<p class="muted">This is permanent and cannot be undone. Type <b>DELETE</b> to confirm.</p>
    <input class="input" id="del-confirm" placeholder="DELETE" style="margin:16px 0">
    <button class="btn btn-block" id="del-go" style="background:#D14343;color:#fff">Permanently delete</button>`, (root, close) => {
    LL.$('#del-go', root).addEventListener('click', async () => {
      if (LL.$('#del-confirm', root).value !== 'DELETE') { LL.toast('Type DELETE to confirm', 'err'); return; }
      try { await LL.del('/profile'); LL.setToken(null); close(); LL.toast('Account deleted'); location.hash = '#/'; }
      catch (err) { LL.toast(err.message, 'err'); }
    });
  });
};

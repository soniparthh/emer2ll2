var LL = (window.LL = window.LL || {});
LL.pages = LL.pages || {};

// ============================================================
// LegalConnect — display + interaction layer over existing profiles.
// ============================================================

const LC_TABS = [
  ['feed', 'Feed', 'newspaper'],
  ['directory', 'Directory', 'users'],
  ['network', 'My Network', 'user-plus'],
  ['jobs', 'Jobs', 'briefcase'],
  ['applications', 'My Applications', 'file-text'],
  ['messages', 'Messages', 'message-square'],
];

function lcTabs(active) {
  return `<div class="lc-tabs" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px;border-bottom:1px solid var(--line);padding-bottom:2px">
    ${LC_TABS.map(([k, label, icon]) => `<div class="tab ${active === k ? 'active' : ''}" data-testid="lc-tab-${k}" onclick="LL.go('#/connect/${k}')" style="cursor:pointer;padding:10px 16px;border-radius:10px 10px 0 0;display:flex;align-items:center;gap:8px;font-weight:600;${active === k ? 'color:var(--gold-bright);border-bottom:2px solid var(--gold-bright)' : 'color:var(--muted)'}"><i data-lucide="${icon}" style="width:16px;height:16px"></i>${label}</div>`).join('')}
  </div>`;
}

function lcRender(active, sidebarActive, inner, top) {
  LL.shell('connect/' + sidebarActive, lcTabs(active) + `<div class="lc-body">${inner}</div>`, top || `<h2 style="margin:0">LegalConnect</h2>`);
}

function lcStatusBadge(s) {
  const map = { applied: '#6b7280', under_review: '#b8860b', shortlisted: '#2563eb', rejected: '#b91c1c', accepted: '#15803d', pending: '#b8860b', confirmed: '#15803d', cancelled: '#6b7280' };
  const c = map[s] || '#6b7280';
  return `<span class="badge" data-testid="status-badge" style="background:${c}22;color:${c};text-transform:capitalize">${LL.esc((s || '').replace(/_/g, ' '))}</span>`;
}
function lcVerified(v) { return v ? `<span class="badge badge-verified" style="gap:4px"><i data-lucide="badge-check" style="width:12px;height:12px"></i>Verified</span>` : ''; }
const lcEligLabel = (e) => ({ lawyer_only: 'Lawyers only', student_only: 'Students only', both: 'Lawyers & Students' }[e] || e);

// Render a rich link-preview card (og:title/description/image + site).
function lcLinkCard(lp) {
  if (!lp) return '';
  return `<a href="${LL.esc(lp.url)}" target="_blank" rel="noopener" data-testid="link-preview" style="display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;text-decoration:none;color:inherit;margin-bottom:10px;background:var(--surface-2)">
    ${lp.image ? `<img src="${LL.esc(lp.image)}" style="width:140px;height:112px;object-fit:cover;flex-shrink:0" onerror="this.style.display='none'">` : ''}
    <div style="padding:12px;min-width:0">
      <div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.5px">${LL.esc(lp.site || '')}</div>
      <b style="display:block;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${LL.esc(lp.title || lp.url)}</b>
      ${lp.description ? `<div class="muted" style="font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${LL.esc(lp.description)}</div>` : ''}
    </div>
  </a>`;
}

// Escape text, then turn http(s) URLs into clickable links.
function lcLinkify(text) {
  return LL.esc(text).replace(/(https?:\/\/[^\s<]+)/g, (m) => `<a href="${m}" target="_blank" rel="noopener" style="color:var(--gold-bright);text-decoration:underline;word-break:break-all">${m}</a>`);
}
// Render a 1-5 image gallery for a feed post.
function lcGallery(urls) {
  if (!urls || !urls.length) return '';
  if (urls.length === 1) return `<img src="${LL.esc(urls[0])}" style="width:100%;border-radius:10px;margin-bottom:10px;cursor:pointer" onclick="LL.viewer('${LL.esc(urls[0])}','Image','image')">`;
  const cols = urls.length === 2 ? 2 : (urls.length >= 4 ? 2 : 3);
  return `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;margin-bottom:10px">${urls.map((u) => `<img src="${LL.esc(u)}" style="width:100%;height:180px;object-fit:cover;border-radius:8px;cursor:pointer" onclick="LL.viewer('${LL.esc(u)}','Image','image')">`).join('')}</div>`;
}

// ------------------------------------------------------------
// Router
// ------------------------------------------------------------
LL.pages.connect = async function (parts) {
  const sub = parts[0] || 'feed';
  // stop any live-thread polling when navigating anywhere within the module
  if (LL.connect && LL.connect._pollTimer) { clearInterval(LL.connect._pollTimer); LL.connect._pollTimer = null; }
  try {
    if (sub === 'profile') return lcProfile(parts[1]);
    if (sub === 'job') return lcJobDetail(parts[1]);
    if (sub === 'thread') return lcThread(parts[1]);
    if (sub === 'directory') return lcDirectory();
    if (sub === 'network') return lcNetwork();
    if (sub === 'jobs') return lcJobs(parts[1]);
    if (sub === 'applications') return lcApplications();
    if (sub === 'messages') return lcMessages();
    return lcFeed();
  } catch (e) {
    LL.toast(e.message || 'Something went wrong', 'err');
    lcRender('feed', 'feed', `<div class="card">Could not load this section.</div>`);
  }
};

// ------------------------------------------------------------
// Directory
// ------------------------------------------------------------
async function lcDirectory() {
  lcRender('directory', 'directory', `<div class="spinner"></div>`);
  const state = { search: '', identity: '' };
  const load = async () => {
    const qs = new URLSearchParams();
    if (state.search) qs.set('search', state.search);
    if (state.identity) qs.set('identity', state.identity);
    const { people } = await LL.get('/connect/directory?' + qs.toString());
    const cards = people.map((p) => `
      <div class="card" data-testid="directory-card" style="cursor:pointer" onclick="LL.go('#/connect/profile/${p.id}')">
        <div style="display:flex;gap:14px;align-items:center">
          ${LL.avatarFor(p)}
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b>${LL.esc(p.full_name)}</b>${lcVerified(p.verified)}</div>
            <div class="muted" style="font-size:13px">${LL.esc(LL.identityLabel(p.identity))}${p.city ? ' · ' + LL.esc(p.city) : ''}</div>
          </div>
        </div>
        <div style="margin-top:12px" onclick="event.stopPropagation()">${lcConnBtn(p)}</div>
      </div>`).join('');
    LL.$('#lc-dir-grid').innerHTML = people.length ? cards : `<div class="card muted">No people found.</div>`;
    LL.icons();
  };
  lcRender('directory', 'directory', `
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:18px">
      <input class="input" id="lc-dir-search" placeholder="Search by name…" data-testid="directory-search" style="max-width:280px">
      <select class="select" id="lc-dir-identity" data-testid="directory-identity" style="max-width:220px">
        <option value="">All members</option>
        <option value="lawyer">Lawyers</option>
        <option value="law_student">Law Students</option>
        <option value="organization">Law Firms / Organizations</option>
        <option value="general_public">General Public</option>
      </select>
    </div>
    <div id="lc-dir-grid" class="grid-cards" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px"></div>`);
  const si = LL.$('#lc-dir-search'); let t;
  si.addEventListener('input', (e) => { state.search = e.target.value; clearTimeout(t); t = setTimeout(load, 250); });
  LL.$('#lc-dir-identity').addEventListener('change', (e) => { state.identity = e.target.value; load(); });
  load();
}

function lcConnBtn(p) {
  const c = p.connection || { status: 'none' };
  if (c.status === 'accepted') return `<button class="btn btn-ghost btn-sm" disabled data-testid="conn-status"><i data-lucide="check"></i>Connected</button>`;
  if (c.incoming) return `<div style="display:flex;gap:6px"><button class="btn btn-gold btn-sm" data-testid="conn-accept" onclick="LL.connect.respond('${c.id}','accept')">Accept</button><button class="btn btn-ghost btn-sm" onclick="LL.connect.respond('${c.id}','reject')">Reject</button></div>`;
  if (c.outgoing) return `<button class="btn btn-ghost btn-sm" disabled data-testid="conn-status">Request sent</button>`;
  return `<button class="btn btn-gold btn-sm" data-testid="conn-send" onclick="LL.connect.send('${p.id}')"><i data-lucide="user-plus"></i>Connect</button>`;
}

// ------------------------------------------------------------
// Public profile
// ------------------------------------------------------------
async function lcProfile(id) {
  lcRender('directory', 'directory', `<div class="spinner"></div>`);
  const d = await LL.get('/connect/profiles/' + id);
  const p = d.profile;
  const chip = (t) => `<span class="badge" style="background:var(--surface-2);color:var(--text)">${LL.esc(t)}</span>`;
  const section = (title, body) => body ? `<div class="card" style="margin-top:16px"><h3 style="margin:0 0 10px">${title}</h3>${body}</div>` : '';

  const skills = (p.skills && p.skills.length) ? `<div style="display:flex;gap:8px;flex-wrap:wrap">${p.skills.map(chip).join('')}</div>` : '';
  const edu = p.education ? `<div>${LL.esc(p.education.college || '')}${p.education.course ? ' · ' + LL.esc(p.education.course) : ''}${p.education.current_year ? ' · Year ' + LL.esc(p.education.current_year) : ''}${p.education.graduation_year ? ' · Class of ' + LL.esc(p.education.graduation_year) : ''}</div>` : '';
  let exp = '';
  if (p.experience) {
    const e = p.experience; const bits = [];
    if (e.years != null) bits.push(`${LL.esc(e.years)} yrs experience`);
    if (e.state_bar_council) bits.push(LL.esc(e.state_bar_council));
    if (e.courts && e.courts.length) bits.push('Courts: ' + e.courts.map(LL.esc).join(', '));
    if (e.rep_designation) bits.push(LL.esc(e.rep_designation));
    if (e.city) bits.push(LL.esc(e.city));
    if (e.website) bits.push(`<a href="${LL.esc(e.website)}" target="_blank" style="color:var(--gold-bright)">${LL.esc(e.website)}</a>`);
    exp = bits.length ? bits.join(' · ') : '';
  }
  const affs = (p.affiliations && p.affiliations.length)
    ? `<div style="display:flex;flex-direction:column;gap:8px">${p.affiliations.map((a) => `<div style="display:flex;align-items:center;gap:10px;cursor:pointer" onclick="LL.go('#/connect/profile/${a.profile.id}')">${LL.avatarFor(a.profile)}<span>${LL.esc(a.profile.full_name)}</span><span class="muted" style="font-size:12px">${a.role === 'member_of' ? 'affiliated firm' : 'affiliated lawyer'}</span></div>`).join('')}</div>`
    : '';

  // action buttons
  let actions = '';
  if (!d.is_self) {
    actions += lcConnBtn({ id: p.id, connection: d.connection });
    if (d.can_message) actions += `<button class="btn btn-ghost" data-testid="profile-message" onclick="LL.go('#/connect/thread/${p.id}')"><i data-lucide="message-square"></i>Message</button>`;
    const me = LL.state.profile;
    if (me.identity === 'lawyer' && p.identity === 'organization') actions += `<button class="btn btn-ghost" data-testid="profile-affiliate" onclick="LL.connect.affiliate('${p.id}')"><i data-lucide="building-2"></i>Request Affiliation</button>`;
    actions += d.is_blocked
      ? `<button class="btn btn-ghost" data-testid="profile-unblock" onclick="LL.connect.unblock('${p.id}')"><i data-lucide="shield-off"></i>Unblock</button>`
      : `<button class="btn btn-ghost" data-testid="profile-block" onclick="LL.connect.block('${p.id}')"><i data-lucide="ban"></i>Block</button>`;
  }

  lcRender('directory', 'directory', `
    <div class="card" data-testid="public-profile">
      <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
        ${LL.avatarFor(p)}
        <div style="flex:1;min-width:200px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">${LL.esc(p.full_name)}</h2>${lcVerified(p.verified)}</div>
          <div class="muted">${LL.esc(p.professional_title || LL.identityLabel(p.identity))}</div>
          ${(p.city || p.state) ? `<div class="muted" style="font-size:13px;margin-top:4px"><i data-lucide="map-pin" style="width:13px;height:13px"></i> ${LL.esc([p.city, p.state, p.country].filter(Boolean).join(', '))}</div>` : ''}
        </div>
      </div>
      ${actions ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">${actions}</div>` : ''}
    </div>
    ${section('About', p.bio ? `<p style="margin:0;white-space:pre-wrap">${LL.esc(p.bio)}</p>` : '')}
    ${section('Skills & Practice Areas', skills)}
    ${section('Education', edu)}
    ${section('Experience', exp)}
    ${section('Affiliations', affs)}
  `, `<h2 style="margin:0">Profile</h2>`);
}

// ------------------------------------------------------------
// My Network
// ------------------------------------------------------------
async function lcNetwork() {
  lcRender('network', 'network', `<div class="spinner"></div>`);
  const [conns, affs, blocks] = await Promise.all([
    LL.get('/connect/connections'), LL.get('/connect/affiliations'), LL.get('/connect/blocks'),
  ]);
  const personRow = (p, right) => `<div class="card" style="display:flex;align-items:center;gap:12px;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:12px;cursor:pointer" onclick="LL.go('#/connect/profile/${p.id}')">${LL.avatarFor(p)}<div><b>${LL.esc(p.full_name)}</b><div class="muted" style="font-size:12px">${LL.esc(LL.identityLabel(p.identity || ''))}</div></div></div>
    <div style="display:flex;gap:6px">${right}</div></div>`;

  const incoming = conns.incoming.map((c) => personRow(c.profile, `<button class="btn btn-gold btn-sm" data-testid="net-accept" onclick="LL.connect.respond('${c.connection_id}','accept')">Accept</button><button class="btn btn-ghost btn-sm" onclick="LL.connect.respond('${c.connection_id}','reject')">Reject</button>`)).join('');
  const accepted = conns.accepted.map((c) => personRow(c.profile, `<button class="btn btn-ghost btn-sm" data-testid="net-message" onclick="LL.go('#/connect/thread/${c.profile.id}')"><i data-lucide="message-square"></i></button><button class="btn btn-ghost btn-sm" data-testid="net-remove" onclick="LL.connect.remove('${c.connection_id}')"><i data-lucide="user-minus"></i></button>`)).join('');
  const outgoing = conns.outgoing.map((c) => personRow(c.profile, `<span class="badge">Pending</span>`)).join('');

  const affFirm = (affs.as_firm || []).filter((a) => a.status === 'pending').map((a) => personRow(a.profiles, `<button class="btn btn-gold btn-sm" data-testid="aff-confirm" onclick="LL.connect.affRespond('${a.id}','confirm')">Confirm</button><button class="btn btn-ghost btn-sm" onclick="LL.connect.affRespond('${a.id}','reject')">Reject</button>`)).join('');
  const affMine = (affs.as_lawyer || []).map((a) => personRow(a.profiles, lcStatusBadge(a.status))).join('');
  const blocked = (blocks.blocks || []).map((b) => personRow(b.profiles, `<button class="btn btn-ghost btn-sm" onclick="LL.connect.unblock('${b.blocked_id}')">Unblock</button>`)).join('');

  const block = (title, body, empty) => `<div style="margin-bottom:26px"><h3 style="margin:0 0 12px">${title}</h3>${body || `<div class="card muted">${empty}</div>`}</div>`;
  lcRender('network', 'network', `
    ${conns.incoming.length ? block(`Incoming Requests (${conns.incoming.length})`, incoming) : ''}
    ${block('Your Connections', accepted, 'No connections yet. Find people in the Directory.')}
    ${conns.outgoing.length ? block('Sent Requests', outgoing) : ''}
    ${affFirm ? block('Affiliation Requests to Confirm', affFirm) : ''}
    ${affMine ? block('My Affiliations', affMine) : ''}
    ${blocked ? block('Blocked Users', blocked) : ''}
  `, `<h2 style="margin:0">My Network</h2>`);
}

// ------------------------------------------------------------
// Jobs
// ------------------------------------------------------------
async function lcJobs(subview) {
  lcRender('jobs', 'jobs', `<div class="spinner"></div>`);
  const elig = await LL.get('/connect/jobs/eligibility');
  const view = subview === 'mine' ? 'mine' : 'browse';
  const subtabs = `<div style="display:flex;gap:8px;margin-bottom:18px;align-items:center;justify-content:space-between;flex-wrap:wrap">
    <div style="display:flex;gap:8px">
      <button class="btn ${view === 'browse' ? 'btn-gold' : 'btn-ghost'} btn-sm" onclick="LL.go('#/connect/jobs')">Browse Jobs</button>
      ${elig.can_post ? `<button class="btn ${view === 'mine' ? 'btn-gold' : 'btn-ghost'} btn-sm" data-testid="jobs-mine-tab" onclick="LL.go('#/connect/jobs/mine')">My Postings</button>` : ''}
    </div>
    ${elig.can_post ? `<button class="btn btn-gold btn-sm" data-testid="post-job-btn" onclick="LL.connect.jobForm()"><i data-lucide="plus"></i>Post a Job</button>` : ''}
  </div>`;

  if (view === 'mine') {
    const { jobs } = await LL.get('/connect/jobs/mine');
    const rows = jobs.map((j) => `<div class="card" data-testid="my-job-card">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div><b style="cursor:pointer" onclick="LL.go('#/connect/job/${j.id}')">${LL.esc(j.title)}</b> ${lcStatusBadge(j.status)}<div class="muted" style="font-size:12px;margin-top:4px">${lcEligLabel(j.eligible_applicants)} · ${j.application_count} application(s)${j.deadline ? ' · deadline ' + LL.esc(j.deadline) : ''}</div></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="LL.go('#/connect/job/${j.id}')" data-testid="view-applicants">View</button>
          ${j.status === 'draft' ? `<button class="btn btn-gold btn-sm" onclick="LL.connect.jobStatus('${j.id}','published')">Publish</button>` : ''}
          ${j.status === 'published' ? `<button class="btn btn-ghost btn-sm" onclick="LL.connect.jobStatus('${j.id}','closed')">Close</button>` : ''}
          <button class="btn btn-ghost btn-sm" onclick="LL.connect.jobDelete('${j.id}')"><i data-lucide="trash-2"></i></button>
        </div>
      </div></div>`).join('');
    return lcRender('jobs', 'jobs', subtabs + (jobs.length ? rows : `<div class="card muted">You haven't posted any jobs yet.</div>`), `<h2 style="margin:0">Jobs</h2>`);
  }

  // browse
  const { jobs } = await LL.get('/connect/jobs');
  const rows = jobs.map((j) => `<div class="card" data-testid="job-card">
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <div style="flex:1;min-width:0">
        <b style="font-size:16px;cursor:pointer" onclick="LL.go('#/connect/job/${j.id}')">${LL.esc(j.title)}</b>
        <div class="muted" style="font-size:13px;margin-top:4px">${j.poster ? LL.esc(j.poster.full_name) : ''} ${j.poster && j.poster.verified ? '· ✓' : ''} ${j.location ? '· ' + LL.esc(j.location) : ''} ${j.employment_type ? '· ' + LL.esc(j.employment_type.replace(/_/g, ' ')) : ''}</div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><span class="badge">${lcEligLabel(j.eligible_applicants)}</span>${j.deadline ? `<span class="badge">Apply by ${LL.esc(j.deadline)}</span>` : ''}${j.my_application_status ? lcStatusBadge(j.my_application_status) : ''}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
        <button class="btn btn-ghost btn-sm" data-testid="job-bookmark" onclick="LL.connect.bookmark('${j.id}',this)"><i data-lucide="${j.bookmarked ? 'bookmark-check' : 'bookmark'}"></i></button>
        <button class="btn btn-gold btn-sm" data-testid="job-view" onclick="LL.go('#/connect/job/${j.id}')">View</button>
      </div>
    </div></div>`).join('');
  lcRender('jobs', 'jobs', subtabs + (jobs.length ? rows : `<div class="card muted">No open jobs right now.</div>`), `<h2 style="margin:0">Jobs</h2>`);
}

async function lcJobDetail(id) {
  lcRender('jobs', 'jobs', `<div class="spinner"></div>`);
  const d = await LL.get('/connect/jobs/' + id);
  const j = d.job;
  let apps = '';
  if (d.is_poster && d.applications) {
    apps = `<div class="card" style="margin-top:16px"><h3 style="margin:0 0 12px">Applications (${d.applications.length})</h3>${d.applications.length ? d.applications.map((a) => `
      <div style="border:1px solid var(--line);border-radius:10px;padding:14px;margin-bottom:10px" data-testid="application-row">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:10px;cursor:pointer" onclick="LL.go('#/connect/profile/${a.applicant.id}')">${LL.avatarFor(a.applicant)}<div><b>${LL.esc(a.applicant.full_name)}</b> ${lcVerified(a.applicant.verified)}<div class="muted" style="font-size:12px">${LL.esc(LL.identityLabel(a.applicant.identity))}</div></div></div>
          ${lcStatusBadge(a.status)}
        </div>
        ${a.description ? `<p style="margin:10px 0;white-space:pre-wrap">${LL.esc(a.description)}</p>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          ${a.resume_url ? `<button class="btn btn-ghost btn-sm" data-testid="view-resume" onclick="LL.viewer('${LL.esc(a.resume_url)}','Resume')"><i data-lucide="file-text"></i>Resume</button>` : '<span class="muted" style="font-size:12px">No resume attached</span>'}
          <button class="btn btn-ghost btn-sm" onclick="LL.go('#/connect/thread/${a.applicant.id}')"><i data-lucide="message-square"></i>Message</button>
          <select class="select" style="max-width:170px" data-testid="app-status-select" onchange="LL.connect.appStatus('${a.id}',this.value)">
            ${['applied', 'under_review', 'shortlisted', 'rejected', 'accepted'].map((s) => `<option value="${s}" ${a.status === s ? 'selected' : ''}>${s.replace(/_/g, ' ')}</option>`).join('')}
          </select>
        </div>
      </div>`).join('') : `<div class="muted">No applications yet.</div>`}</div>`;
  }

  let cta = '';
  if (d.my_application) cta = `<div class="card" style="margin-top:16px" data-testid="my-app-status">You applied to this job. Status: ${lcStatusBadge(d.my_application.status)}</div>`;
  else if (d.can_apply) cta = `<button class="btn btn-gold" style="margin-top:16px" data-testid="apply-btn" onclick="LL.connect.applyForm('${j.id}')"><i data-lucide="send"></i>Apply Now</button>`;
  else if (!d.is_poster) cta = `<div class="card muted" style="margin-top:16px">You are not eligible to apply to this job (${lcEligLabel(j.eligible_applicants)}).</div>`;

  lcRender('jobs', 'jobs', `
    <div class="card" data-testid="job-detail">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div><h2 style="margin:0">${LL.esc(j.title)}</h2><div class="muted" style="margin-top:6px">${j.poster ? LL.esc(j.poster.full_name) : ''} ${j.poster ? lcVerified(j.poster.verified) : ''}</div></div>
        <button class="btn btn-ghost btn-sm" data-testid="job-bookmark" onclick="LL.connect.bookmark('${j.id}',this)"><i data-lucide="${d.bookmarked ? 'bookmark-check' : 'bookmark'}"></i></button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0">
        <span class="badge">${lcEligLabel(j.eligible_applicants)}</span>
        ${lcStatusBadge(j.status)}
        ${j.location ? `<span class="badge">${LL.esc(j.location)}</span>` : ''}
        ${j.employment_type ? `<span class="badge">${LL.esc(j.employment_type.replace(/_/g, ' '))}</span>` : ''}
        ${j.deadline ? `<span class="badge">Apply by ${LL.esc(j.deadline)}</span>` : ''}
      </div>
      ${j.description ? `<h4 style="margin:14px 0 6px">Description</h4><p style="margin:0;white-space:pre-wrap">${LL.esc(j.description)}</p>` : ''}
      ${j.requirements ? `<h4 style="margin:14px 0 6px">Requirements</h4><p style="margin:0;white-space:pre-wrap">${LL.esc(j.requirements)}</p>` : ''}
      ${cta}
    </div>
    ${apps}
  `, `<h2 style="margin:0">Job</h2>`);
}

// ------------------------------------------------------------
// My Applications
// ------------------------------------------------------------
async function lcApplications() {
  lcRender('applications', 'jobs', `<div class="spinner"></div>`);
  const { applications } = await LL.get('/connect/jobs/my-applications');
  const rows = applications.map((a) => `<div class="card" data-testid="my-application">
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
      <div>
        <b ${a.job ? `style="cursor:pointer" onclick="LL.go('#/connect/job/${a.job.id}')"` : ''}>${LL.esc(a.job_title)}</b>
        ${a.job_gone ? `<span class="badge" style="margin-left:6px">Job no longer available</span>` : ''}
        <div class="muted" style="font-size:12px;margin-top:4px">Applied ${new Date(a.created_at).toLocaleDateString()}${a.job && a.job.location ? ' · ' + LL.esc(a.job.location) : ''}</div>
      </div>
      ${lcStatusBadge(a.status)}
    </div></div>`).join('');
  lcRender('applications', 'jobs', applications.length ? rows : `<div class="card muted">You haven't applied to any jobs yet.</div>`, `<h2 style="margin:0">My Applications</h2>`);
}

// ------------------------------------------------------------
// Messages
// ------------------------------------------------------------
async function lcMessages() {
  lcRender('messages', 'messages', `<div class="spinner"></div>`);
  const { threads } = await LL.get('/connect/threads');
  const rows = threads.map((t) => `<div class="card" data-testid="thread-row" style="cursor:pointer;display:flex;align-items:center;gap:12px;justify-content:space-between" onclick="LL.go('#/connect/thread/${t.profile.id}')">
    <div style="display:flex;align-items:center;gap:12px;min-width:0">${LL.avatarFor(t.profile)}<div style="min-width:0"><b>${LL.esc(t.profile.full_name)}</b><div class="muted" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:360px">${LL.esc(t.last_message)}</div></div></div>
    ${t.unread ? `<span class="badge badge-verified">${t.unread}</span>` : ''}
  </div>`).join('');
  lcRender('messages', 'messages', threads.length ? rows : `<div class="card muted">No conversations yet. Connect with people or apply to jobs to start messaging.</div>`, `<h2 style="margin:0">Messages</h2>`);
}

function lcBubbles(messages, me) {
  return messages.map((m) => {
    const mine = m.sender_id === me;
    return `<div style="display:flex;justify-content:${mine ? 'flex-end' : 'flex-start'};margin-bottom:8px"><div style="max-width:70%;padding:10px 14px;border-radius:14px;background:${mine ? 'var(--gold)' : 'var(--surface-2)'};color:${mine ? '#1a1205' : 'var(--text)'}">${lcLinkify(m.body)}<div style="font-size:10px;opacity:.6;margin-top:4px">${new Date(m.created_at).toLocaleString()}</div></div></div>`;
  }).join('');
}

// Live update: poll the open thread and append only when new messages arrive (no full re-render, keeps input focus/scroll).
async function lcPollThread(otherId) {
  if (!location.hash.includes('connect/thread/' + otherId)) { if (LL.connect._pollTimer) { clearInterval(LL.connect._pollTimer); LL.connect._pollTimer = null; } return; }
  let d; try { d = await LL.get('/connect/threads/' + otherId); } catch (e) { return; }
  const box = LL.$('[data-testid="thread-messages"]'); if (!box) return;
  if ((d.messages || []).length === (LL.connect._lastCount || 0)) return; // nothing new
  LL.connect._lastCount = d.messages.length;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.innerHTML = d.messages.length ? lcBubbles(d.messages, LL.state.profile.id) : '<div class="muted">No messages yet.</div>';
  LL.icons();
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

async function lcThread(otherId) {
  lcRender('messages', 'messages', `<div class="spinner"></div>`);
  const d = await LL.get('/connect/threads/' + otherId);
  const me = LL.state.profile.id;
  LL.connect._lastCount = d.messages.length;
  const bubbles = lcBubbles(d.messages, me);

  let composer;
  if (d.can_send) {
    composer = `<div style="display:flex;gap:8px;margin-top:12px">
      <input class="input" id="lc-msg-input" data-testid="message-input" placeholder="Write a message…" style="flex:1" onkeydown="if(event.key==='Enter')LL.connect.sendMsg('${otherId}')">
      <button class="btn btn-gold" data-testid="message-send" onclick="LL.connect.sendMsg('${otherId}')"><i data-lucide="send"></i></button>
    </div>`;
  } else {
    const msg = d.reason === 'blocked' ? 'Messaging is disabled (blocked). Unblock to resume.' : 'You can only message accepted connections, or a job poster/applicant you have an active application with. This is read-only history.';
    composer = `<div class="card muted" data-testid="composer-disabled" style="margin-top:12px">${msg}</div>`;
  }
  lcRender('messages', 'messages', `
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:10px;cursor:pointer" onclick="LL.go('#/connect/profile/${d.profile.id}')">${LL.avatarFor(d.profile)}<b>${LL.esc(d.profile.full_name)}</b></div>
      ${d.i_blocked ? `<button class="btn btn-ghost btn-sm" onclick="LL.connect.unblock('${d.profile.id}')">Unblock</button>` : `<button class="btn btn-ghost btn-sm" onclick="LL.connect.block('${d.profile.id}')"><i data-lucide="ban"></i>Block</button>`}
    </div>
    <div class="card" style="min-height:300px;max-height:56vh;overflow-y:auto" data-testid="thread-messages">${d.messages.length ? bubbles : '<div class="muted">No messages yet.</div>'}</div>
    ${composer}
  `, `<h2 style="margin:0">Conversation</h2>`);
  const inp = LL.$('#lc-msg-input'); if (inp) inp.focus();
  const box = LL.$('[data-testid="thread-messages"]'); if (box) box.scrollTop = box.scrollHeight;
  // live updates: poll every 4s while this thread is open
  if (LL.connect._pollTimer) clearInterval(LL.connect._pollTimer);
  LL.connect._pollTimer = setInterval(() => lcPollThread(otherId), 4000);
}

// ------------------------------------------------------------
// Feed
// ------------------------------------------------------------
async function lcFeed() {
  lcRender('feed', 'feed', `<div class="spinner"></div>`);
  const { posts } = await LL.get('/connect/feed');
  const composer = `<div class="card" style="margin-bottom:18px">
    <textarea class="input" id="lc-post-body" data-testid="post-body" placeholder="Share something with the community…" rows="3" style="width:100%;resize:vertical"></textarea>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:10px">
      <label class="btn btn-ghost btn-sm" style="cursor:pointer"><i data-lucide="image"></i>Photos<input type="file" id="lc-post-image" accept="image/*" multiple style="display:none" onchange="LL.connect._imgs=Array.from(this.files).slice(0,5);document.getElementById('lc-post-imgcount').textContent=LL.connect._imgs.length?LL.connect._imgs.length+' image(s) attached':''"></label>
      <span id="lc-post-imgcount" class="muted" style="font-size:12px;flex:1"></span>
      <button class="btn btn-gold btn-sm" data-testid="post-submit" onclick="LL.connect.createPost()"><i data-lucide="send"></i>Post</button>
    </div></div>`;
  const cards = posts.map((p) => `<div class="card" data-testid="feed-post" style="margin-bottom:16px">
    <div style="display:flex;justify-content:space-between">
      <div style="display:flex;align-items:center;gap:10px;cursor:pointer" onclick="LL.go('#/connect/profile/${p.author.id}')">${LL.avatarFor(p.author)}<div><b>${LL.esc(p.author.full_name || 'Member')}</b><div class="muted" style="font-size:12px">${new Date(p.created_at).toLocaleString()}</div></div></div>
      ${p.is_mine ? `<button class="btn btn-ghost btn-sm" onclick="LL.connect.deletePost('${p.id}')"><i data-lucide="trash-2"></i></button>` : ''}
    </div>
    ${p.body ? `<p style="margin:12px 0;white-space:pre-wrap">${lcLinkify(p.body)}</p>` : ''}
    ${lcGallery(p.image_urls)}
    ${(!p.image_urls || !p.image_urls.length) ? lcLinkCard(p.link_preview) : ''}
    <div style="display:flex;gap:16px;border-top:1px solid var(--line);padding-top:10px">
      <button class="btn btn-ghost btn-sm" data-testid="post-like" onclick="LL.connect.like('${p.id}',this)"><i data-lucide="heart" style="${p.liked ? 'fill:var(--gold);color:var(--gold)' : ''}"></i> <span data-like-count>${p.like_count}</span></button>
      <button class="btn btn-ghost btn-sm" data-testid="post-comment-toggle" onclick="LL.connect.toggleComments('${p.id}')"><i data-lucide="message-circle"></i> ${p.comment_count}</button>
    </div>
    <div id="lc-comments-${p.id}" style="display:none;margin-top:10px"></div>
  </div>`).join('');
  lcRender('feed', 'feed', composer + (posts.length ? cards : `<div class="card muted">No posts yet. Be the first to share!</div>`), `<h2 style="margin:0">Community Feed</h2>`);
}

// ============================================================
// Actions
// ============================================================
LL.connect = {
  _imgs: [],
  async send(id) { try { await LL.post('/connect/connections', { addressee_id: id }); LL.toast('Request sent'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async respond(cid, action) { try { const r = await LL.post(`/connect/connections/${cid}/respond`, { action }); LL.toast(r || 'Done'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async remove(cid) { if (!confirm('Remove this connection? Your message history stays as read-only.')) return; try { await LL.del('/connect/connections/' + cid); LL.toast('Connection removed'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async block(id) { if (!confirm('Block this user? Messaging will be disabled both ways.')) return; try { await LL.post('/connect/block', { user_id: id }); LL.toast('User blocked'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async unblock(id) { try { await LL.post('/connect/unblock', { user_id: id }); LL.toast('User unblocked'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async affiliate(firmId) { try { await LL.post('/connect/affiliations', { firm_id: firmId }); LL.toast('Affiliation requested — awaiting firm confirmation'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async affRespond(id, action) { try { await LL.post(`/connect/affiliations/${id}/respond`, { action }); LL.toast('Done'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },

  async bookmark(id, btn) { try { await LL.post('/bookmarks/toggle', { item_type: 'job', item_id: id }); const i = btn.querySelector('i'); const on = i.getAttribute('data-lucide') === 'bookmark-check'; i.setAttribute('data-lucide', on ? 'bookmark' : 'bookmark-check'); LL.icons(); LL.toast(on ? 'Removed bookmark' : 'Job bookmarked'); } catch (e) { LL.toast(e.message, 'err'); } },

  jobForm() {
    LL.modal('Post a Job', `
      <div style="display:flex;flex-direction:column;gap:12px">
        <input class="input" id="jf-title" placeholder="Job title *" data-testid="jf-title">
        <textarea class="input" id="jf-desc" placeholder="Description" rows="3"></textarea>
        <textarea class="input" id="jf-req" placeholder="Requirements" rows="2"></textarea>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <input class="input" id="jf-loc" placeholder="Location" style="flex:1">
          <select class="select" id="jf-emp" style="flex:1"><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="internship">Internship</option><option value="contract">Contract</option><option value="remote">Remote</option></select>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <select class="select" id="jf-elig" data-testid="jf-elig" style="flex:1"><option value="both">Lawyers & Students</option><option value="lawyer_only">Lawyers only</option><option value="student_only">Students only</option></select>
          <input class="input" id="jf-deadline" type="date" style="flex:1">
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button class="btn btn-ghost" onclick="LL.connect.submitJob('draft')">Save Draft</button>
          <button class="btn btn-gold" data-testid="jf-publish" onclick="LL.connect.submitJob('published')">Publish</button>
        </div>
      </div>`);
  },
  async submitJob(status) {
    const g = (id) => (LL.$('#' + id) || {}).value || '';
    if (!g('jf-title').trim()) return LL.toast('Title is required', 'err');
    try {
      await LL.post('/connect/jobs', { title: g('jf-title'), description: g('jf-desc'), requirements: g('jf-req'), location: g('jf-loc'), employment_type: g('jf-emp'), eligible_applicants: g('jf-elig'), deadline: g('jf-deadline') || null, status });
      LL.closeModal(); LL.toast(status === 'published' ? 'Job published' : 'Draft saved'); LL.go('#/connect/jobs/mine'); LL.router();
    } catch (e) { LL.toast(e.message, 'err'); }
  },
  async jobStatus(id, status) { try { await LL.post(`/connect/jobs/${id}/status`, { status }); LL.toast('Job ' + status); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },
  async jobDelete(id) { if (!confirm('Delete this job? Applicants keep their application records.')) return; try { await LL.del('/connect/jobs/' + id); LL.toast('Job deleted'); LL.router(); } catch (e) { LL.toast(e.message, 'err'); } },

  applyForm(jobId) {
    LL.modal('Apply to Job', `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div class="muted" style="font-size:13px">Applying as <b>${LL.esc(LL.state.profile.full_name)}</b> (${LL.esc(LL.identityLabel(LL.state.profile.identity))}). Your profile is shared automatically.</div>
        <textarea class="input" id="ap-desc" data-testid="apply-desc" placeholder="Why are you a good fit? (max 200 words)" rows="4" oninput="LL.connect._wc(this)"></textarea>
        <div class="muted" style="font-size:12px"><span id="ap-wc">0</span>/200 words</div>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer;align-self:flex-start"><i data-lucide="upload"></i>Attach Resume<input type="file" id="ap-resume" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" style="display:none" onchange="LL.connect._resume=this.files[0];document.getElementById('ap-fname').textContent=this.files[0]?this.files[0].name:''"></label>
        <div class="muted" id="ap-fname" style="font-size:12px"></div>
        <button class="btn btn-gold" data-testid="apply-submit" onclick="LL.connect.submitApply('${jobId}')"><i data-lucide="send"></i>Submit Application</button>
      </div>`, () => LL.icons());
    LL.connect._resume = null;
  },
  _wc(el) { const n = el.value.trim() ? el.value.trim().split(/\s+/).length : 0; const c = LL.$('#ap-wc'); if (c) { c.textContent = n; c.style.color = n > 200 ? 'var(--danger,#b91c1c)' : ''; } },
  async submitApply(jobId) {
    const desc = (LL.$('#ap-desc') || {}).value || '';
    if (desc.trim() && desc.trim().split(/\s+/).length > 200) return LL.toast('Description must be 200 words or fewer', 'err');
    const fd = new FormData();
    fd.append('description', desc);
    if (LL.connect._resume) fd.append('resume', LL.connect._resume);
    try { await LL.post(`/connect/jobs/${jobId}/apply`, fd, true); LL.closeModal(); LL.toast('Application submitted'); LL.router(); }
    catch (e) { LL.toast(e.message, 'err'); }
  },
  async appStatus(appId, status) { try { await LL.post(`/connect/applications/${appId}/status`, { status }); LL.toast('Application updated'); } catch (e) { LL.toast(e.message, 'err'); LL.router(); } },

  async sendMsg(otherId) {
    const inp = LL.$('#lc-msg-input'); const body = (inp.value || '').trim();
    if (!body) return;
    try { await LL.post('/connect/messages', { recipient_id: otherId, body }); inp.value = ''; await lcPollThread(otherId); }
    catch (e) { LL.toast(e.message, 'err'); }
  },

  async createPost() {
    const body = (LL.$('#lc-post-body') || {}).value || '';
    const imgs = LL.connect._imgs || [];
    if (!body.trim() && !imgs.length) return LL.toast('Write something or attach an image', 'err');
    const fd = new FormData(); fd.append('body', body); imgs.forEach((f) => fd.append('images', f));
    try { await LL.post('/connect/posts', fd, true); LL.connect._imgs = []; LL.toast('Posted'); lcFeed(); }
    catch (e) { LL.toast(e.message, 'err'); }
  },
  async deletePost(id) { if (!confirm('Delete this post?')) return; try { await LL.del('/connect/posts/' + id); LL.toast('Deleted'); lcFeed(); } catch (e) { LL.toast(e.message, 'err'); } },
  async like(id, btn) {
    try { const r = await LL.post(`/connect/posts/${id}/like`); const i = btn.querySelector('i'); const c = btn.querySelector('[data-like-count]'); let n = parseInt(c.textContent, 10) || 0; if (r.liked) { i.style.cssText = 'fill:var(--gold);color:var(--gold)'; c.textContent = n + 1; } else { i.style.cssText = ''; c.textContent = Math.max(0, n - 1); } }
    catch (e) { LL.toast(e.message, 'err'); }
  },
  async toggleComments(id) {
    const box = LL.$('#lc-comments-' + id);
    if (box.style.display === 'block') { box.style.display = 'none'; return; }
    box.style.display = 'block';
    box.innerHTML = '<div class="muted">Loading…</div>';
    const { comments } = await LL.get(`/connect/posts/${id}/comments`);
    box.innerHTML = comments.map((c) => `<div style="display:flex;gap:8px;margin-bottom:8px;align-items:flex-start">${LL.avatarFor(c.user)}<div style="background:var(--surface-2);padding:8px 12px;border-radius:10px"><b style="font-size:13px">${LL.esc(c.user.full_name || 'Member')}</b><div>${LL.esc(c.body)}</div></div></div>`).join('')
      + `<div style="display:flex;gap:8px;margin-top:8px"><input class="input" id="lc-cmt-${id}" data-testid="comment-input" placeholder="Write a comment…" style="flex:1" onkeydown="if(event.key==='Enter')LL.connect.comment('${id}')"><button class="btn btn-gold btn-sm" data-testid="comment-submit" onclick="LL.connect.comment('${id}')">Send</button></div>`;
    LL.icons();
  },
  async comment(id) {
    const inp = LL.$('#lc-cmt-' + id); const body = (inp.value || '').trim(); if (!body) return;
    try { await LL.post(`/connect/posts/${id}/comments`, { body }); LL.connect.toggleComments(id); LL.connect.toggleComments(id); } catch (e) { LL.toast(e.message, 'err'); }
  },
};

var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.dashboard = async function () {
  await LL.loadMe();
  const p = LL.state.profile;
  let data = {};
  try { data = await LL.get('/dashboard'); } catch (e) {}
  const s = data.stats || {};
  const cont = data.continue_learning || [];
  const inst = LL.isInstructor();

  const statCard = (icon, val, label, color) => `<div class="card card-pad">
    <div class="mod-icon" style="width:44px;height:44px;background:${color}22;color:${color};margin:0 0 12px"><i data-lucide="${icon}" style="width:20px;height:20px"></i></div>
    <div style="font-family:var(--serif);font-size:32px;color:var(--gold-bright)">${val ?? 0}</div>
    <div class="muted" style="font-size:13px">${label}</div></div>`;

  const verifyPrompt = ['lawyer', 'organization'].includes(p.identity) && !LL.isVerified()
    ? `<div class="card card-pad" style="border-color:var(--line);background:linear-gradient(135deg,rgba(201,162,39,.08),transparent);margin-bottom:24px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
          <div><b class="gold">Get professionally verified</b><p class="muted" style="font-size:14px;margin-top:4px">You have full access already — verification just adds a trust badge to your profile.</p></div>
          <button class="btn btn-gold btn-sm" onclick="LL.go('#/verification')">Start verification</button>
        </div></div>` : '';

  const modTiles = [
    ['desk', 'scale', 'LegalDesk', 'Ask LawAdvisor · AI legal research', 'var(--desk)', true],
    ['learn', 'graduation-cap', 'LegalLearn', 'Courses & certificates', 'var(--learn)', true],
    ['library', 'library', 'Library', 'Legal resources', 'var(--learn)', true],
    ['certificates', 'award', 'Certificates', 'Your achievements', 'var(--gold)', true],
    ['instructor', 'presentation', inst ? 'Instructor Studio' : 'Become an Instructor', inst ? 'Manage your courses' : 'Teach on LegalLens', 'var(--connect)', true],
  ];

  const connectTiles = [
    ['connect/feed', 'newspaper', 'Community Feed', 'Posts, updates & discussions', 'var(--connect)'],
    ['connect/directory', 'users', 'Directory', 'Find lawyers, firms & students', 'var(--connect)'],
    ['connect/jobs', 'briefcase', 'Jobs', 'Openings & your applications', 'var(--connect)'],
    ['connect/messages', 'message-square', 'Messages', 'Your conversations', 'var(--connect)'],
  ];

  LL.shell('dashboard', `
    ${verifyPrompt}
    <div class="grid g4" style="margin-bottom:26px">
      ${statCard('book-open-check', s.enrolled, 'Courses enrolled', 'var(--learn)')}
      ${statCard('award', s.certificates, 'Certificates earned', 'var(--gold)')}
      ${inst ? statCard('presentation', s.my_courses, 'Courses created', 'var(--connect)') : statCard('bell', s.unread, 'Unread notifications', 'var(--eyes)')}
      ${inst ? statCard('users', s.total_students, 'Total students', 'var(--desk)') : statCard('badge-check', LL.isVerified() ? 'Yes' : '—', 'Verified status', 'var(--green-bright)')}
    </div>

    <h2 style="font-size:24px;margin-bottom:14px">Continue learning</h2>
    ${cont.length ? `<div class="grid g3" style="margin-bottom:34px">${cont.map((e) => {
      const c = e.courses || {};
      return `<div class="card" onclick="LL.go('#/course/${e.course_id}')" style="cursor:pointer">
        <img class="card-thumb" src="${LL.esc(c.thumbnail_url || LL.ASSETS.hero)}">
        <div class="card-pad"><b>${LL.esc(c.title || 'Course')}</b>
        <div class="progress" style="margin:12px 0 6px"><i style="width:${e.progress || 0}%"></i></div>
        <span class="muted" style="font-size:12px">${e.progress || 0}% complete</span></div></div>`;
    }).join('')}</div>` : `<div class="card card-pad muted" style="margin-bottom:34px">No courses in progress yet. <a class="gold" href="#/learn">Browse courses →</a></div>`}

    <h2 style="font-size:24px;margin-bottom:6px">LegalConnect</h2>
    <p class="muted" style="margin:0 0 14px">Network with the legal community, find jobs and share updates.</p>
    <div class="grid g4" style="margin-bottom:34px">
      ${connectTiles.map((m) => `<div class="card mod-card" data-testid="dashboard-connect-tile" style="cursor:pointer;padding:22px" onclick="LL.go('#/${m[0]}')">
        <div class="mod-icon" style="background:${m[4]}22;color:${m[4]}"><i data-lucide="${m[1]}"></i></div>
        <h3 style="font-size:19px">${m[2]}</h3><p class="muted" style="font-size:13.5px">${m[3]}</p></div>`).join('')}
    </div>

    <h2 style="font-size:24px;margin-bottom:14px">Explore</h2>
    <div class="grid g4">
      ${modTiles.map((m) => `<div class="card mod-card" style="cursor:pointer;padding:22px" onclick="LL.go('#/${m[0]}')">
        <div class="mod-icon" style="background:${m[4]}22;color:${m[4]}"><i data-lucide="${m[1]}"></i></div>
        <h3 style="font-size:19px">${m[2]}</h3><p class="muted" style="font-size:13.5px">${m[3]}</p></div>`).join('')}
    </div>
  `, `<h1>Welcome, ${LL.esc((p.full_name || '').split(' ')[0])} ${LL.badgeVerify()}</h1><p class="muted">${LL.identityLabel(p.identity)}${inst ? ' · Instructor' : ''}</p>`);
};

LL.pages.notifications = async function () {
  await LL.loadMe();
  let d = { notifications: [], unread: 0 };
  try { d = await LL.get('/notifications'); } catch (e) {}
  LL.state.unread = d.unread;
  LL.shell('', `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px">
      <h2 style="font-size:24px">Notifications</h2>
      <button class="btn btn-ghost btn-sm" onclick="LL.markAllRead()">Mark all read</button>
    </div>
    ${d.notifications.length ? d.notifications.map((n) => `<div class="card card-pad" style="margin-bottom:12px;border-left:3px solid ${n.read ? 'var(--line-soft)' : 'var(--gold)'}">
      <div style="display:flex;justify-content:space-between"><b>${LL.esc(n.title)}</b><span class="faint" style="font-size:12px">${new Date(n.created_at).toLocaleDateString()}</span></div>
      <p class="muted" style="font-size:14px;margin-top:4px">${LL.esc(n.body || '')}</p></div>`).join('')
      : `<div class="empty"><i data-lucide="bell-off"></i><p>No notifications yet</p></div>`}
  `, `<h1>Notifications</h1>`);
};
LL.markAllRead = async function () { try { await LL.post('/notifications/all/read', {}); LL.pages.notifications(); } catch (e) {} };

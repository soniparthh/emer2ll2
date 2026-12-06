var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.landing = function () {
  const modules = [
    { key: 'learn', icon: 'graduation-cap', color: 'var(--learn)', name: 'LegalLearn', desc: 'Courses, Library & Instructor Studio — structured legal education with certificates.', live: true },
    { key: 'connect', icon: 'users', color: 'var(--connect)', name: 'LegalConnect', desc: 'Professional networking, feed, connections, messaging and legal job postings.', live: true },
    { key: 'eyes', icon: 'newspaper', color: 'var(--eyes)', name: 'LegalEyes', desc: 'Live legal news & updates — judgments, legislation, tax, IP and more.', live: false },
    { key: 'desk', icon: 'scale', color: 'var(--desk)', name: 'LegalDesk', desc: 'AI legal intelligence — research, document summaries, grounded answers.', live: true },
  ];
  const faqs = [
    ['Is LegalLens really one account for everything?', 'Yes. You register once and set up a single profile. That identity carries across every module — LegalLearn, LegalConnect, LegalEyes and LegalDesk.'],
    ['Who can join LegalLens?', 'Four identities are supported: General Public, Law Student, Lawyer, and Law Firm / Organization. Each unlocks role-specific profile fields and features.'],
    ['Do I need to be a verified lawyer to use the platform?', 'No. Lawyers and organizations get full normal access immediately. Professional verification only adds a trust badge and a few badge-gated features on top.'],
    ['How do certificates work?', 'Complete all lessons of a course and pass its quizzes — LegalLens automatically issues a certificate with a unique ID under LegalLearn.'],
    ['Is my data secure?', 'Every table enforces row-level security with a default-deny posture. Ownership is always established server-side; your private data is never exposed to other users.'],
  ];
  const html = `
  ${LL.navbar('home')}
  <header class="hero"><div class="container hero-grid">
    <div>
      <span class="eyebrow">One Identity · Five Modules · Zero Friction</span>
      <h1>Where the practice of law <em>meets</em> the future.</h1>
      <p class="lead">LegalLens unites legal education, professional networking, live legal intelligence and AI research into a single, elegant ecosystem — built for students, lawyers, firms and the curious public.</p>
      <div style="display:flex;gap:14px;flex-wrap:wrap">
        <a href="#/register" class="btn btn-gold">Create your account <i data-lucide="arrow-right"></i></a>
        <a href="#modules" class="btn btn-ghost">Explore modules</a>
      </div>
      <div class="stat-row">
        <div class="stat"><b>4</b><span>Identities</span></div>
        <div class="stat"><b>5</b><span>Integrated modules</span></div>
        <div class="stat"><b>RLS</b><span>Default-deny security</span></div>
      </div>
    </div>
    <div class="hero-media float"><img src="${LL.ASSETS.hero}" alt="Lady Justice"></div>
  </div></header>

  <section class="section" id="modules"><div class="container">
    <div class="center reveal" style="margin-bottom:44px">
      <span class="eyebrow">The Ecosystem</span>
      <h2 style="font-size:44px;margin-top:10px">Five modules, one seamless experience</h2>
      <p class="muted" style="max-width:620px;margin:12px auto 0">LegalLearn, LegalConnect and LegalDesk are live now. LegalEyes is on the way.</p>
    </div>
    <div class="grid g4">
      ${modules.map((m) => `
        <div class="card mod-card reveal" data-testid="landing-module-${m.key}" ${m.live ? `style="cursor:pointer" onclick="LL.go(LL.token() ? '#/${({ learn: 'learn', connect: 'connect/feed', desk: 'desk' })[m.key]}' : '#/register')"` : ''}>
          ${m.live ? '<span class="pill soon" style="background:rgba(23,165,116,.15);color:#4fd7a6">Live now</span>' : '<span class="badge badge-gray soon">Coming soon</span>'}
          <div class="mod-icon" style="background:${m.color}22;color:${m.color}"><i data-lucide="${m.icon}"></i></div>
          <h3>${m.name}</h3>
          <p class="muted" style="font-size:14.5px">${m.desc}</p>
        </div>`).join('')}
    </div>
  </div></section>

  <section class="section" id="about" style="background:var(--bg-2)"><div class="container hero-grid">
    <div class="hero-media reveal"><img src="${LL.ASSETS.authSide}" style="aspect-ratio:4/3" alt=""></div>
    <div class="reveal">
      <span class="eyebrow">About LegalLens</span>
      <h2 style="font-size:40px;margin:10px 0 16px">Rigor beneath a refined surface</h2>
      <p class="muted">LegalLens is a unified legal-tech platform engineered to a genuinely professional standard — centralized authentication, one shared profile, role-based permissions, and row-level security on every table.</p>
      <div style="margin-top:22px;display:grid;gap:14px">
        ${[['shield-check', 'Default-deny security', 'Nothing is readable until an explicit policy grants it.'], ['fingerprint', 'One shared identity', 'Register once; your profile powers every module.'], ['layers', 'Permission layers', 'Instructor, Verified and Admin stack on top of your identity.']].map((x) => `
          <div style="display:flex;gap:14px;align-items:flex-start">
            <div class="mod-icon" style="width:44px;height:44px;background:var(--gold-soft);color:var(--gold-bright);margin:0"><i data-lucide="${x[0]}" style="width:20px;height:20px"></i></div>
            <div><b>${x[1]}</b><div class="muted" style="font-size:14px">${x[2]}</div></div>
          </div>`).join('')}
      </div>
    </div>
  </div></section>

  <section class="section" id="faq"><div class="container" style="max-width:820px">
    <div class="center reveal" style="margin-bottom:36px"><span class="eyebrow">Answers</span><h2 style="font-size:42px;margin-top:10px">Frequently asked</h2></div>
    <div class="reveal">
    ${faqs.map((f) => `<div class="faq-item"><div class="faq-q">${f[0]}<i data-lucide="plus"></i></div><div class="faq-a">${f[1]}</div></div>`).join('')}
    </div>
  </div></section>

  <section class="section"><div class="container"><div class="cta-band reveal">
    <span class="eyebrow">Begin today</span>
    <h2>Your legal journey, unified.</h2>
    <p class="muted" style="max-width:520px;margin:0 auto 26px">Join LegalLens and step into a world-class legal ecosystem built for the way you learn, connect and practice.</p>
    <a href="#/register" class="btn btn-gold">Get started free <i data-lucide="arrow-right"></i></a>
  </div></div></section>

  <footer><div class="container">
    <div class="foot-grid">
      <div>
        <a class="brand" href="#/"><img class="mark" src="${LL.ASSETS.emblem}" alt="">Legal<b>Lens</b></a>
        <p class="muted" style="margin-top:14px;font-size:14px;max-width:280px">A unified legal-tech ecosystem — education, networking, intelligence and news under one refined identity.</p>
      </div>
      <div><b class="gold">Modules</b><div class="muted" style="margin-top:12px;display:grid;gap:8px;font-size:14px"><span>LegalLearn</span><span>LegalConnect</span><span>LegalEyes</span><span>LegalDesk</span></div></div>
      <div><b class="gold">Platform</b><div class="muted" style="margin-top:12px;display:grid;gap:8px;font-size:14px"><a href="#about">About</a><a href="#faq">FAQ</a><a href="#/register">Sign up</a></div></div>
      <div><b class="gold">Legal</b><div class="muted" style="margin-top:12px;display:grid;gap:8px;font-size:14px"><span>Privacy</span><span>Terms</span><span>Security</span></div></div>
    </div>
    <div class="muted center" style="margin-top:40px;font-size:13px;border-top:1px solid var(--line-soft);padding-top:24px">© ${new Date().getFullYear()} LegalLens. An academic legal-tech project. Not legal advice.</div>
  </div></footer>`;
  LL.render(html);
  LL.reveal();
  document.querySelectorAll('.faq-q').forEach((q) => q.addEventListener('click', () => q.parentElement.classList.toggle('open')));
};

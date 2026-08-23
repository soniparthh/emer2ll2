var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

function authLayout(title, subtitle, formHtml) {
  return `<div style="display:grid;grid-template-columns:1fr 1fr;min-height:100vh">
    <div style="position:relative;overflow:hidden;display:none" class="auth-side-panel">
      <img src="${LL.ASSETS.authSide}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
      <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,11,9,.55),rgba(6,11,9,.9))"></div>
      <div style="position:relative;padding:56px;height:100%;display:flex;flex-direction:column;justify-content:space-between;z-index:1">
        <a class="brand" href="#/"><img class="mark" src="${LL.ASSETS.emblem}">Legal<b>Lens</b></a>
        <div>
          <h2 style="font-size:38px;line-height:1.1">Justice, elevated by design.</h2>
          <p class="muted" style="margin-top:14px;max-width:360px">One identity across education, networking, intelligence and legal news.</p>
        </div>
      </div>
    </div>
    <div style="display:flex;align-items:center;justify-content:center;padding:40px 24px">
      <div style="width:100%;max-width:420px">
        <a class="brand" href="#/" style="margin-bottom:26px;display:inline-flex"><img class="mark" src="${LL.ASSETS.emblem}">Legal<b>Lens</b></a>
        <h1 style="font-size:34px;margin-bottom:6px">${title}</h1>
        <p class="muted" style="margin-bottom:26px">${subtitle}</p>
        ${formHtml}
      </div>
    </div>
  </div>
  <style>@media(min-width:900px){.auth-side-panel{display:block !important;}}</style>`;
}

function pwField(id, label = 'Password', withMeter = false) {
  return `<div class="field"><label>${label} <span class="req">*</span></label>
    <div class="input-group">
      <input class="input" type="password" id="${id}" placeholder="••••••••" autocomplete="new-password">
      <span class="toggle" data-toggle="${id}"><i data-lucide="eye"></i></span>
    </div>
    ${withMeter ? `<div class="strength"><i id="${id}-meter"></i></div><div class="hint" id="${id}-hint">8–64 chars with upper, lower, number & special character.</div>` : ''}
  </div>`;
}

function wireToggles() {
  document.querySelectorAll('[data-toggle]').forEach((t) => t.addEventListener('click', () => {
    const inp = document.getElementById(t.getAttribute('data-toggle'));
    inp.type = inp.type === 'password' ? 'text' : 'password';
    t.innerHTML = `<i data-lucide="${inp.type === 'password' ? 'eye' : 'eye-off'}"></i>`; LL.icons();
  }));
}
function pwStrength(v) {
  let s = 0;
  if (v.length >= 8) s++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
  if (/[0-9]/.test(v)) s++;
  if (/[!@#$%^&*()_\-+=?/.,]/.test(v)) s++;
  return s;
}
function wireMeter(id) {
  const inp = document.getElementById(id); if (!inp) return;
  inp.addEventListener('input', () => {
    const s = pwStrength(inp.value);
    const meter = document.getElementById(id + '-meter');
    const colors = ['#D14343', '#D98A2B', '#E7C65A', '#17A574'];
    const labels = ['Weak', 'Fair', 'Good', 'Strong'];
    meter.style.width = (s / 4 * 100) + '%';
    meter.style.background = colors[Math.max(0, s - 1)] || colors[0];
    const hint = document.getElementById(id + '-hint');
    if (inp.value) hint.textContent = labels[Math.max(0, s - 1)] + ' password';
  });
}

LL.pages.login = function () {
  LL.render(authLayout('Welcome back', 'Log in to continue to your dashboard.', `
    <form id="login-form">
      <div class="field"><label>Email <span class="req">*</span></label><input class="input" type="email" id="email" placeholder="you@example.com" autocomplete="email"></div>
      ${pwField('password', 'Password')}
      <div style="text-align:right;margin:-6px 0 18px"><a href="#/forgot-password" class="muted" style="font-size:13px">Forgot password?</a></div>
      <button class="btn btn-gold btn-block" type="submit" data-testid="login-submit">Log in</button>
    </form>
    <p class="muted center" style="margin-top:22px;font-size:14px">New here? <a href="#/register" class="gold">Create an account</a></p>`));
  wireToggles();
  LL.$('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const d = await LL.post('/auth/login', { email: LL.$('#email').value.trim(), password: LL.$('#password').value });
      LL.setToken(d.access_token);
      LL.toast('Login successful');
      location.hash = d.needs_profile_setup ? '#/profile-setup' : (d.is_superadmin ? '#/admin' : '#/dashboard');
    } catch (err) { LL.toast(err.message, 'err'); btn.disabled = false; }
  });
};

LL.pages.register = function () {
  LL.render(authLayout('Create your account', 'Join LegalLens in under a minute.', `
    <form id="reg-form">
      <div class="field"><label>Full Name <span class="req">*</span></label><input class="input" id="full_name" placeholder="Aarav Sharma"></div>
      <div class="grid g2" style="gap:14px">
        <div class="field"><label>Username <span class="req">*</span></label><input class="input" id="username" placeholder="aarav.sharma"></div>
        <div class="field"><label>Phone <span class="req">*</span></label><input class="input" id="phone" placeholder="9876543210" maxlength="10"></div>
      </div>
      <div class="field"><label>Email <span class="req">*</span></label><input class="input" type="email" id="email" placeholder="you@example.com"></div>
      ${pwField('password', 'Password', true)}
      ${pwField('confirm_password', 'Confirm Password')}
      <button class="btn btn-gold btn-block" type="submit" style="margin-top:6px" data-testid="register-submit">Create account</button>
    </form>
    <p class="muted center" style="margin-top:22px;font-size:14px">Already have an account? <a href="#/login" class="gold">Log in</a></p>`));
  wireToggles(); wireMeter('password');
  LL.$('#phone').addEventListener('input', (e) => e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10));
  LL.$('#username').addEventListener('input', (e) => e.target.value = e.target.value.toLowerCase());
  LL.$('#reg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    const body = {
      full_name: LL.$('#full_name').value, username: LL.$('#username').value.trim(),
      email: LL.$('#email').value.trim(), phone: LL.$('#phone').value.trim(),
      password: LL.$('#password').value, confirm_password: LL.$('#confirm_password').value,
    };
    try {
      const d = await LL.post('/auth/register', body);
      LL.setToken(d.access_token);
      LL.toast('Registration successful');
      location.hash = '#/profile-setup';
    } catch (err) { LL.toast(err.message, 'err'); btn.disabled = false; }
  });
};

LL.pages.forgot = function () {
  LL.render(authLayout('Reset your password', 'Enter your registered email to get a reset link.', `
    <form id="forgot-form">
      <div class="field"><label>Email <span class="req">*</span></label><input class="input" type="email" id="email" placeholder="you@example.com"></div>
      <button class="btn btn-gold btn-block" type="submit" data-testid="forgot-submit">Send reset link</button>
    </form>
    <div id="forgot-result" style="margin-top:18px"></div>
    <p class="muted center" style="margin-top:22px;font-size:14px"><a href="#/login" class="gold">Back to login</a></p>`));
  LL.$('#forgot-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = e.submitter; btn.disabled = true;
    try {
      const d = await LL.post('/auth/forgot-password', { email: LL.$('#email').value.trim() });
      LL.$('#forgot-result').innerHTML = `<div class="card card-pad" style="border-color:var(--line)">
        <b class="gold">Reset link generated</b>
        <p class="muted" style="font-size:13.5px;margin:8px 0 12px">Demo mode (no email service). Use this link to reset:</p>
        <a class="btn btn-green btn-sm btn-block" href="#/reset-password?token=${encodeURIComponent(d.reset_token)}">Open reset page</a></div>`;
      btn.disabled = false;
    } catch (err) { LL.toast(err.message, 'err'); btn.disabled = false; }
  });
};

LL.pages.reset = function (query) {
  const token = new URLSearchParams(query || '').get('token') || '';
  LL.render(authLayout('Set a new password', 'Choose a strong new password for your account.', `
    <form id="reset-form">
      ${pwField('new_password', 'New Password', true)}
      ${pwField('confirm_password', 'Confirm Password')}
      <button class="btn btn-gold btn-block" type="submit" data-testid="reset-submit">Change password</button>
    </form>
    <p class="muted center" style="margin-top:22px;font-size:14px"><a href="#/login" class="gold">Back to login</a></p>`));
  wireToggles(); wireMeter('new_password');
  LL.$('#reset-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = e.submitter; btn.disabled = true;
    try {
      await LL.post('/auth/reset-password', { token, new_password: LL.$('#new_password').value, confirm_password: LL.$('#confirm_password').value });
      LL.toast('Password changed — please log in');
      location.hash = '#/login';
    } catch (err) { LL.toast(err.message, 'err'); btn.disabled = false; }
  });
};

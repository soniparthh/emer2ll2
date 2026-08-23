var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

// Public certificate verification page (no auth required).
LL.pages.verify = function (arg, query) {
  const preId = arg || new URLSearchParams(query || '').get('id') || '';

  LL.render(`
    ${LL.navbar('')}
    <section class="section"><div class="container" style="max-width:720px">
      <div class="center" style="margin-bottom:30px">
        <span class="eyebrow">Certificate Verification</span>
        <h1 style="font-size:40px;margin-top:10px">Verify a LegalLearn certificate</h1>
        <p class="muted" style="margin-top:8px">Enter a certificate ID to confirm its authenticity.</p>
      </div>
      <div style="display:flex;gap:10px;margin-bottom:24px">
        <input class="input" id="verify-id" placeholder="e.g. LL-CONST1-2026" value="${LL.esc(preId)}" data-testid="verify-input">
        <button class="btn btn-gold" id="verify-btn" data-testid="verify-btn">Verify</button>
      </div>
      <div id="verify-result"></div>
    </div></section>`);

  const run = async () => {
    const id = LL.$('#verify-id').value.trim();
    if (!id) { LL.toast('Enter a certificate ID', 'err'); return; }
    const box = LL.$('#verify-result');
    box.innerHTML = `<div class="spinner"></div>`;
    try {
      const d = await LL.get('/public/certificates/' + encodeURIComponent(id));
      if (!d.valid) {
        box.innerHTML = `<div class="card card-pad center" style="border-color:rgba(209,67,67,.4)" data-testid="verify-invalid">
          <i data-lucide="shield-x" style="width:42px;height:42px;color:#ef8f8f"></i>
          <h3 style="margin:12px 0 4px;color:#ef8f8f">Not found</h3>
          <p class="muted">No certificate matches the ID <b>${LL.esc(id)}</b>.</p></div>`;
      } else {
        box.innerHTML = `<div class="card card-pad" style="border-color:rgba(23,165,116,.4)" data-testid="verify-valid">
          <div class="center" style="margin-bottom:16px"><span class="badge badge-verified"><i data-lucide="shield-check" style="width:14px;height:14px"></i> Authentic certificate</span></div>
          <div class="kv"><span>Recipient</span><b>${LL.esc(d.student_name)}</b></div>
          <div class="kv"><span>Course</span><b>${LL.esc(d.course_title)}</b></div>
          <div class="kv"><span>Instructor</span><b>${LL.esc(d.instructor_name || 'LegalLens')}</b></div>
          <div class="kv"><span>Completed</span><b>${new Date(d.completion_date).toLocaleDateString()}</b></div>
          <div class="kv"><span>Certificate ID</span><b class="gold">${LL.esc(d.cert_id)}</b></div>
        </div>`;
      }
      LL.icons();
    } catch (e) {
      box.innerHTML = `<div class="card card-pad muted">${LL.esc(e.message)}</div>`;
    }
  };
  LL.$('#verify-btn').addEventListener('click', run);
  LL.$('#verify-id').addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  if (preId) run();
};

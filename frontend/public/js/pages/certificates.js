window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.certificates = async function () {
  await LL.loadMe();
  let certs = [];
  try { certs = (await LL.get('/certificates')).certificates; } catch (e) {}
  LL.shell('certificates', certs.length ? `<div class="grid g2">${certs.map((c) => `
    <div class="cert">
      <div class="eyebrow">Certificate of Completion</div>
      <h2 style="margin:8px 0">LegalLearn</h2>
      <p class="muted">This certifies that</p>
      <div class="recip">${LL.esc(c.student_name)}</div>
      <p class="muted">has successfully completed</p>
      <b style="font-size:18px;display:block;margin:6px 0">${LL.esc(c.course_title)}</b>
      <div style="display:flex;justify-content:space-between;margin-top:22px;font-size:12px" class="muted">
        <span>ID: ${LL.esc(c.cert_id)}</span><span>${new Date(c.completion_date).toLocaleDateString()}</span>
      </div>
    </div>`).join('')}</div>`
    : `<div class="empty"><i data-lucide="award"></i><p>No certificates yet. Complete a course to earn one!</p><button class="btn btn-gold btn-sm" style="margin-top:12px" onclick="LL.go('#/learn')">Browse courses</button></div>`,
  `<h1>My Certificates</h1><p class="muted">Automatically issued on course completion</p>`);
};

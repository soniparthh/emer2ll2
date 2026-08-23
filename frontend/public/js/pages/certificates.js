var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};
LL._certs = [];

LL.pages.certificates = async function () {
  await LL.loadMe();
  let certs = [];
  try { certs = (await LL.get('/certificates')).certificates; } catch (e) {}
  LL._certs = certs;
  LL.shell('certificates', certs.length ? `<div class="grid g2">${certs.map((c, i) => `
    <div>
      <div class="cert" id="cert-${i}">
        <div class="eyebrow">Certificate of Completion</div>
        <h2 style="margin:8px 0">LegalLearn</h2>
        <p class="muted">This certifies that</p>
        <div class="recip">${LL.esc(c.student_name)}</div>
        <p class="muted">has successfully completed</p>
        <b style="font-size:18px;display:block;margin:6px 0">${LL.esc(c.course_title)}</b>
        <div style="display:flex;justify-content:space-between;margin-top:22px;font-size:12px" class="muted">
          <span>ID: ${LL.esc(c.cert_id)}</span><span>${new Date(c.completion_date).toLocaleDateString()}</span>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:12px">
        <button class="btn btn-gold btn-sm" onclick="LL.certPDF(LL._certs[${i}])" data-testid="download-cert-${i}"><i data-lucide="download"></i>Download PDF</button>
        <button class="btn btn-ghost btn-sm" onclick="LL.copyVerify('${LL.esc(c.cert_id)}')"><i data-lucide="link"></i>Copy verify link</button>
        <a class="btn btn-ghost btn-sm" href="#/verify/${LL.esc(c.cert_id)}" target="_blank"><i data-lucide="shield-check"></i>Verify</a>
      </div>
    </div>`).join('')}</div>`
    : `<div class="empty"><i data-lucide="award"></i><p>No certificates yet. Complete a course to earn one!</p><button class="btn btn-gold btn-sm" style="margin-top:12px" onclick="LL.go('#/learn')">Browse courses</button></div>`,
  `<h1>My Certificates</h1><p class="muted">Automatically issued on course completion</p>`);
};

LL.copyVerify = function (certId) {
  const url = location.origin + '/#/verify/' + certId;
  navigator.clipboard.writeText(url).then(() => LL.toast('Verify link copied')).catch(() => LL.toast(url));
};

LL.certPDF = function (cert) {
  if (!window.jspdf) { LL.toast('PDF engine loading, try again', 'err'); return; }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297, H = 210;
  // background
  doc.setFillColor(8, 15, 12); doc.rect(0, 0, W, H, 'F');
  doc.setFillColor(11, 23, 18); doc.rect(16, 16, W - 32, H - 32, 'F');
  // borders
  doc.setDrawColor(201, 162, 39); doc.setLineWidth(1.6); doc.rect(12, 12, W - 24, H - 24);
  doc.setLineWidth(0.4); doc.rect(17, 17, W - 34, H - 34);
  // header
  doc.setTextColor(201, 162, 39); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text('L E G A L L E N S   ·   L E G A L L E A R N', W / 2, 34, { align: 'center' });
  doc.setFont('times', 'bold'); doc.setFontSize(32); doc.setTextColor(231, 198, 90);
  doc.text('Certificate of Completion', W / 2, 54, { align: 'center' });
  doc.setDrawColor(201, 162, 39); doc.setLineWidth(0.5); doc.line(W / 2 - 40, 60, W / 2 + 40, 60);
  // body
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(157, 177, 166);
  doc.text('This is proudly presented to', W / 2, 76, { align: 'center' });
  doc.setFont('times', 'bolditalic'); doc.setFontSize(40); doc.setTextColor(234, 242, 237);
  doc.text(String(cert.student_name), W / 2, 96, { align: 'center' });
  doc.setDrawColor(201, 162, 39); doc.setLineWidth(0.6); doc.line(W / 2 - 55, 103, W / 2 + 55, 103);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(157, 177, 166);
  doc.text('for successfully completing the course', W / 2, 116, { align: 'center' });
  doc.setFont('times', 'bold'); doc.setFontSize(20); doc.setTextColor(23, 165, 116);
  doc.text(String(cert.course_title), W / 2, 128, { align: 'center' });
  // footer
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(157, 177, 166);
  doc.text('Instructor: ' + (cert.instructor_name || 'LegalLens'), 34, 172);
  doc.text('Date: ' + new Date(cert.completion_date).toLocaleDateString(), W - 34, 172, { align: 'right' });
  doc.setTextColor(234, 242, 237); doc.setFontSize(11);
  doc.text('Certificate ID:  ' + cert.cert_id, W / 2, 182, { align: 'center' });
  const verifyUrl = location.origin + '/#/verify/' + cert.cert_id;
  doc.setTextColor(201, 162, 39); doc.setFontSize(9);
  doc.text('Verify authenticity at:  ' + verifyUrl, W / 2, 190, { align: 'center' });
  doc.save('LegalLens-Certificate-' + cert.cert_id + '.pdf');
  LL.toast('Certificate downloaded');
};

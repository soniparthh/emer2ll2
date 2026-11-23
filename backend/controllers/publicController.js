const { admin } = require('../config/supabase');
const { ok } = require('../utils/response');

// Public certificate verification — no auth. Returns only safe, non-sensitive fields.
async function verifyCertificate(req, res) {
  const certId = String(req.params.certId || '').trim();
  const { data: cert } = await admin.from('certificates').select('cert_id,student_name,course_title,instructor_name,completion_date,created_at').eq('cert_id', certId).maybeSingle();
  if (!cert) return ok(res, { valid: false });
  return ok(res, {
    valid: true,
    cert_id: cert.cert_id,
    student_name: cert.student_name,
    course_title: cert.course_title,
    instructor_name: cert.instructor_name,
    completion_date: cert.completion_date,
    issued_at: cert.created_at,
  });
}

module.exports = { verifyCertificate };

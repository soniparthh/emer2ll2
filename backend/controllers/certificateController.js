const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');

async function myCertificates(req, res) {
  const { data } = await admin.from('certificates').select('*, courses(thumbnail_url)').eq('user_id', req.userId).order('created_at', { ascending: false });
  return ok(res, { certificates: data || [] });
}

async function getCertificate(req, res) {
  const { data: cert } = await admin.from('certificates').select('*').eq('cert_id', req.params.certId).maybeSingle();
  if (!cert) return fail(res, 404, 'Certificate not found');
  if (cert.user_id !== req.userId && !req.profile.is_superadmin) return fail(res, 403, 'Not authorized');
  return ok(res, { certificate: cert });
}

module.exports = { myCertificates, getCertificate };

const { admin } = require('../config/supabase');

async function uploadFile(bucket, key, file, isPublic) {
  const { error } = await admin.storage.from(bucket).upload(key, file.buffer, {
    contentType: file.mimetype, upsert: true,
  });
  if (error) throw new Error(error.message);
  if (isPublic) {
    return admin.storage.from(bucket).getPublicUrl(key).data.publicUrl;
  }
  const { data, error: sErr } = await admin.storage.from(bucket).createSignedUrl(key, 60 * 60 * 24 * 365);
  if (sErr) throw new Error(sErr.message);
  return data.signedUrl;
}

const IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const DOC_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'];

module.exports = { uploadFile, IMAGE_TYPES, DOC_TYPES };

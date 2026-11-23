const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const V = require('../utils/validate');
const { uploadFile, IMAGE_TYPES } = require('../utils/storage');
const { fetchLinkPreview, firstUrl } = require('../utils/linkPreview');

// Public feed — posts from anyone, newest first.
async function listFeed(req, res) {
  const uid = req.userId;
  const { data: posts } = await admin.from('posts').select('*').order('created_at', { ascending: false }).limit(100);
  const out = [];
  for (const p of posts || []) {
    const { data: author } = await admin.from('profiles').select('id, full_name, avatar_url, identity').eq('id', p.author_id).maybeSingle();
    const { count: likeCount } = await admin.from('post_likes').select('id', { count: 'exact', head: true }).eq('post_id', p.id);
    const { count: commentCount } = await admin.from('post_comments').select('id', { count: 'exact', head: true }).eq('post_id', p.id);
    const { data: mine } = await admin.from('post_likes').select('id').eq('post_id', p.id).eq('user_id', uid).maybeSingle();
    out.push({ ...p, image_urls: (p.image_urls && p.image_urls.length) ? p.image_urls : (p.image_url ? [p.image_url] : []), author: author || { id: p.author_id }, like_count: likeCount || 0, comment_count: commentCount || 0, liked: !!mine, is_mine: p.author_id === uid });
  }
  return ok(res, { posts: out });
}

async function createPost(req, res) {
  const uid = req.userId;
  const body = V.sanitizeText(req.body.body || '');
  if (V.isUnsafe(body)) return fail(res, 400, 'Post contains invalid content');
  const image_urls = [];
  const files = req.files || (req.file ? [req.file] : []);
  for (const f of files.slice(0, 5)) {
    if (!IMAGE_TYPES.includes(f.mimetype)) return fail(res, 400, 'Images must be JPG, PNG or WEBP');
    const ext = (f.originalname.split('.').pop() || 'png').toLowerCase();
    try { image_urls.push(await uploadFile('course-content', `feed/${uid}/${Date.now()}-${image_urls.length}.${ext}`, f, true)); }
    catch (e) { return fail(res, 500, 'Image upload failed', e.message); }
  }
  if (!body && !image_urls.length) return fail(res, 400, 'Post must have text or an image');
  // Best-effort rich preview for the first link in the post body.
  let link_preview = null;
  const link = firstUrl(body);
  if (link) link_preview = await fetchLinkPreview(link);
  const { data, error } = await admin.from('posts').insert({ author_id: uid, body, image_url: image_urls[0] || null, image_urls, link_preview }).select().single();
  if (error) return fail(res, 500, 'Could not create post', error.message);
  return ok(res, { post: data }, 'Posted');
}

async function deletePost(req, res) {
  const uid = req.userId;
  const { data: p } = await admin.from('posts').select('author_id').eq('id', req.params.id).maybeSingle();
  if (!p) return fail(res, 404, 'Post not found');
  if (p.author_id !== uid && !req.profile.is_superadmin) return fail(res, 403, 'Not authorized');
  await admin.from('posts').delete().eq('id', req.params.id);
  return ok(res, null, 'Post deleted');
}

async function toggleLike(req, res) {
  const uid = req.userId;
  const { data: existing } = await admin.from('post_likes').select('id').eq('post_id', req.params.id).eq('user_id', uid).maybeSingle();
  if (existing) { await admin.from('post_likes').delete().eq('id', existing.id); return ok(res, { liked: false }, 'Unliked'); }
  const { error } = await admin.from('post_likes').insert({ post_id: req.params.id, user_id: uid });
  if (error) return fail(res, 500, 'Could not like', error.message);
  return ok(res, { liked: true }, 'Liked');
}

async function listComments(req, res) {
  const { data: comments } = await admin.from('post_comments').select('*').eq('post_id', req.params.id).order('created_at', { ascending: true });
  const out = [];
  for (const c of comments || []) {
    const { data: u } = await admin.from('profiles').select('id, full_name, avatar_url').eq('id', c.user_id).maybeSingle();
    out.push({ ...c, user: u || { id: c.user_id } });
  }
  return ok(res, { comments: out });
}

async function addComment(req, res) {
  const uid = req.userId;
  const body = V.sanitizeText(req.body.body || '');
  if (!body) return fail(res, 400, 'Comment cannot be empty');
  if (V.isUnsafe(body)) return fail(res, 400, 'Comment contains invalid content');
  if (body.length > 1000) return fail(res, 400, 'Comment too long');
  const { data: post } = await admin.from('posts').select('id, author_id').eq('id', req.params.id).maybeSingle();
  if (!post) return fail(res, 404, 'Post not found');
  const { data, error } = await admin.from('post_comments').insert({ post_id: req.params.id, user_id: uid, body }).select().single();
  if (error) return fail(res, 500, 'Could not comment', error.message);
  return ok(res, { comment: data }, 'Comment added');
}

module.exports = { listFeed, createPost, deletePost, toggleLike, listComments, addComment };

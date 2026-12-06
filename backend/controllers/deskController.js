// LegalDesk (LawAdvisor). Service-role client bypasses RLS, so EVERY query filters by user_id = req.userId.
const path = require('path');
const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const G = require('../utils/gemini');
const DI = require('../utils/deskIndexer');
const SYSTEM_PROMPT = require('../utils/lawAdvisorPrompt');

const DAILY_LIMIT = parseInt(process.env.DESK_DAILY_LIMIT || '20', 10);
const MAX_UPLOAD = parseInt(process.env.DESK_MAX_UPLOAD_MB || '10', 10) * 1024 * 1024;
const MAX_Q = 2000;
const CONTEXT_CAP = 12000;
const MIN_SIM_PLATFORM = 0.6;
const MIN_SIM_DOC = 0.5;
const OPEN_TYPES = ['legal_ref', 'book'];
const GENERIC_ERR = "LegalDesk couldn't answer right now. Please try again.";
const UNSAFE_RE = /(<\s*\/?\s*[a-z!][^>]*>|javascript:|onerror\s*=|onload\s*=)/i;
const DOC_INTENT_RE = /\b(summar|explain|overview|clause|this (document|file|agreement|contract|deed|notice)|the (document|file|agreement|contract|deed|notice)|uploaded|attached)/i;

const nowIso = () => new Date().toISOString();

async function ownedChat(uid, id) {
  const { data } = await admin.from('desk_chats').select('*').eq('id', id).eq('user_id', uid).maybeSingle();
  return data;
}

async function usageToday(uid) {
  const day = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const { data } = await admin.from('desk_usage').select('count').eq('user_id', uid).eq('day', day).maybeSingle();
  const used = data ? data.count : 0;
  return { limit: DAILY_LIMIT, used, remaining: Math.max(DAILY_LIMIT - used, 0) };
}

// ---------- Chats ----------
async function listChats(req, res) {
  const { data } = await admin.from('desk_chats').select('id, title, created_at, updated_at').eq('user_id', req.userId).order('updated_at', { ascending: false }).limit(200);
  return ok(res, { chats: data || [] });
}

async function createChat(req, res) {
  const title = String(req.body.title || 'New chat').trim().slice(0, 80) || 'New chat';
  if (UNSAFE_RE.test(title)) return fail(res, 400, 'Title contains invalid content');
  const { data, error } = await admin.from('desk_chats').insert({ user_id: req.userId, title }).select().single();
  if (error) return fail(res, 500, 'Could not create chat');
  return ok(res, { chat: data }, 'Chat created');
}

async function renameChat(req, res) {
  const chat = await ownedChat(req.userId, req.params.id);
  if (!chat) return fail(res, 404, 'Chat not found');
  const title = String(req.body.title || '').trim().slice(0, 80);
  if (!title) return fail(res, 400, 'Title is required');
  if (UNSAFE_RE.test(title)) return fail(res, 400, 'Title contains invalid content');
  await admin.from('desk_chats').update({ title, updated_at: nowIso() }).eq('id', chat.id).eq('user_id', req.userId);
  return ok(res, null, 'Chat renamed');
}

async function deleteChat(req, res) {
  const chat = await ownedChat(req.userId, req.params.id);
  if (!chat) return fail(res, 404, 'Chat not found');
  await admin.from('desk_chats').delete().eq('id', chat.id).eq('user_id', req.userId);
  return ok(res, null, 'Chat deleted');
}

async function attachedDocs(uid, chatId) {
  const { data: links } = await admin.from('desk_chat_documents').select('document_id').eq('chat_id', chatId).eq('user_id', uid);
  const ids = (links || []).map((l) => l.document_id);
  if (!ids.length) return [];
  const { data } = await admin.from('desk_documents').select('id, filename, status').eq('user_id', uid).in('id', ids);
  return data || [];
}

async function getChat(req, res) {
  const chat = await ownedChat(req.userId, req.params.id);
  if (!chat) return fail(res, 404, 'Chat not found');
  const { data: messages } = await admin.from('desk_messages').select('id, role, content, meta, created_at').eq('chat_id', chat.id).eq('user_id', req.userId).order('created_at', { ascending: true });
  return ok(res, { chat, messages: messages || [], documents: await attachedDocs(req.userId, chat.id) });
}

// ---------- Retrieval (authorization computed from the live DB BEFORE searching) ----------
async function allowedCourseIds(uid) {
  const { data: pub } = await admin.from('courses').select('id, access_type, instructor_id').eq('status', 'published');
  const { data: enr } = await admin.from('enrollments').select('course_id').eq('user_id', uid);
  const enrolled = new Set((enr || []).map((e) => e.course_id));
  return (pub || []).filter((c) => c.access_type === 'free_open' || enrolled.has(c.id) || c.instructor_id === uid).map((c) => c.id);
}

async function buildContext(uid, chatId, question) {
  const [courseIds, docs] = await Promise.all([allowedCourseIds(uid), attachedDocs(uid, chatId)]);
  const readyDocs = docs.filter((d) => d.status === 'ready');
  const docIds = readyDocs.map((d) => d.id);
  const docName = Object.fromEntries(readyDocs.map((d) => [d.id, d.filename]));
  const [qVec] = await G.embed([question], 'RETRIEVAL_QUERY');
  const vec = G.toVector(qVec);

  const blocks = [];
  let used = 0;
  const push = (label, text) => {
    if (used >= CONTEXT_CAP) return;
    const t = text.slice(0, CONTEXT_CAP - used);
    blocks.push(`[${label}]\n${t}`); used += t.length;
  };

  if (docIds.length) {
    if (DOC_INTENT_RE.test(question)) {
      const { data: ordered } = await admin.from('desk_doc_chunks').select('document_id, chunk_index, content').eq('user_id', uid).in('document_id', docIds).order('document_id').order('chunk_index').limit(40);
      (ordered || []).forEach((c) => push(`User document "${docName[c.document_id]}" part ${c.chunk_index + 1}`, c.content));
    } else {
      const { data: hits } = await admin.rpc('desk_match_doc_chunks', { query_embedding: vec, owner_id: uid, allowed_doc_ids: docIds, match_count: 6, min_similarity: MIN_SIM_DOC });
      (hits || []).forEach((c) => push(`User document "${docName[c.document_id]}" part ${c.chunk_index + 1}`, c.content));
    }
  }
  const { data: kHits, error: kErr } = await admin.rpc('desk_match_knowledge', { query_embedding: vec, allowed_course_ids: courseIds, open_types: OPEN_TYPES, match_count: 6, min_similarity: MIN_SIM_PLATFORM });
  if (kErr) throw new Error('Knowledge search failed: ' + kErr.message);
  (kHits || []).forEach((k) => push(k.source_type === 'legal_ref' ? `LegalLens legal reference: ${k.title}` : k.title, k.content));
  const courseHits = [...new Set((kHits || []).filter((k) => k.course_id && k.similarity >= 0.65).map((k) => k.course_id))];

  return { blocks, courseHits, docs: readyDocs.map((d) => d.filename), unreadable: docs.filter((d) => d.status !== 'ready').map((d) => d.filename) };
}

function profileLine(profile) {
  const who = { law_student: 'a law student', lawyer: 'a lawyer', organization: 'a law firm / organisation', general_public: 'a member of the public' }[profile.identity] || 'a LegalLens user';
  return `The current user is ${who}.`;
}

const LANGS = ['en', 'hi', 'hinglish'];
const LANG_RULE = {
  en: 'Answer language: the user has chosen English for every answer. Reply in English.',
  hi: 'Answer language: the user has chosen Hindi for every answer. Reply in Hindi using Devanagari script, keeping Act names, section numbers and case names in English.',
  hinglish: 'Answer language: the user has chosen Hinglish for every answer. Reply in Hinglish (Hindi written in Roman script, naturally mixed with English), keeping Act names, section numbers and case names in English.',
};
const COURSE_INTENT_RE = /(course|courses|learn|study|lesson|legallearn|सीख|कोर्स|padh|seekh)/i;

async function getLang(uid) {
  const { data } = await admin.from('desk_prefs').select('language').eq('user_id', uid).maybeSingle();
  return data && LANGS.includes(data.language) ? data.language : 'en';
}

async function publishedCatalog() {
  const { data } = await admin.from('courses').select('id, title, description, thumbnail_url, access_type').eq('status', 'published').order('created_at', { ascending: false }).limit(40);
  return data || [];
}

// Course cards: published courses named in the answer, plus strongly matching courses when the user asked about learning.
async function courseCards(uid, question, text, catalog, hitIds) {
  const lower = text.toLowerCase();
  const picked = catalog.filter((c) => c.title.length >= 6 && lower.includes(c.title.toLowerCase()));
  if (COURSE_INTENT_RE.test(question)) hitIds.forEach((id) => { const c = catalog.find((x) => x.id === id); if (c && !picked.includes(c)) picked.push(c); });
  if (!picked.length) return [];
  const top = picked.slice(0, 3);
  const { data: enr } = await admin.from('enrollments').select('course_id').eq('user_id', uid).in('course_id', top.map((c) => c.id));
  const en = new Set((enr || []).map((e) => e.course_id));
  return top.map((c) => ({ id: c.id, title: c.title, description: (c.description || '').slice(0, 140), thumbnail_url: c.thumbnail_url, access_type: c.access_type, enrolled: en.has(c.id) }));
}

async function answer(uid, profile, chatId, question, history) {
  const [ctx, lang, catalog] = await Promise.all([buildContext(uid, chatId, question), getLang(uid), publishedCatalog()]);
  const refText = ctx.blocks.length
    ? `<<<REFERENCE_MATERIAL>>>\n${ctx.blocks.join('\n\n')}\n<<<END_REFERENCE_MATERIAL>>>`
    : '<<<REFERENCE_MATERIAL>>>\n(No matching LegalLens reference material was found for this question.)\n<<<END_REFERENCE_MATERIAL>>>';
  let attachNote = ctx.docs.length ? `Documents attached to this chat: ${ctx.docs.join(', ')}.` : 'No readable documents are attached to this chat.';
  if (ctx.unreadable.length) attachNote += ` These attached documents could not be read or are still processing, so their content is NOT available: ${ctx.unreadable.join(', ')}. If the user asks about them, say so clearly and do not describe other reference material as if it were that document.`;
  const catalogText = catalog.length
    ? `LegalLearn catalog (published courses; recommend only these, by exact title, and never invent course names): ${catalog.map((c) => `"${c.title}" (${c.access_type === 'free_open' ? 'Free' : 'Restricted'})`).join('; ')}.`
    : 'There are currently no published LegalLearn courses. Do not recommend any LegalLearn course by name.';
  const contents = history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  contents.push({ role: 'user', parts: [{ text: `${profileLine(profile)} ${attachNote}\n${catalogText}\n${LANG_RULE[lang]}\n\n${refText}\n\nUser question:\n${question}` }] });
  const text = await G.generate({ system: SYSTEM_PROMPT, contents });
  const clean = text.replace(/<[^>]+>/g, '').replace(/^#{1,6}\s*/gm, '').trim().slice(0, 12000);
  if (!clean) throw new Error('Empty after validation');
  let courses = [];
  try { courses = await courseCards(uid, question, clean, catalog, ctx.courseHits); } catch (e) { console.error('[legaldesk-courses]', e.message); }
  return { text: clean, courses };
}

function validateQuestion(raw) {
  if (typeof raw !== 'string') return { err: 'Please type a question' };
  const q = raw.normalize('NFC').replace(/\r/g, '').trim();
  if (!q) return { err: 'Please type a question' };
  if (q.length > MAX_Q) return { err: `Questions can be at most ${MAX_Q} characters` };
  if (UNSAFE_RE.test(q)) return { err: 'Your message contains content that is not allowed (HTML or scripts)' };
  return { q };
}

async function consumeOrReject(uid, res) {
  const { data: n, error } = await admin.rpc('desk_consume', { p_user: uid, p_limit: DAILY_LIMIT });
  if (error) { fail(res, 500, 'Could not check your daily limit'); return false; }
  if (n === -1) { fail(res, 429, `You've used all ${DAILY_LIMIT} LegalDesk questions for today. Your limit resets at midnight (IST).`, { remaining: 0, limit: DAILY_LIMIT }); return false; }
  return true;
}

const refund = (uid) => admin.rpc('desk_refund', { p_user: uid });

async function recentHistory(uid, chatId, beforeIso) {
  let q = admin.from('desk_messages').select('role, content, created_at').eq('chat_id', chatId).eq('user_id', uid).order('created_at', { ascending: false }).limit(10);
  if (beforeIso) q = q.lt('created_at', beforeIso);
  const { data } = await q;
  return (data || []).reverse();
}

// ---------- Ask: auth -> authorize -> validate -> cap -> sources -> retrieve -> Gemini -> validate -> save ----------
async function ask(req, res) {
  const uid = req.userId;
  const chat = await ownedChat(uid, req.params.id);
  if (!chat) return fail(res, 404, 'Chat not found');
  const { q, err } = validateQuestion(req.body.message);
  if (err) return fail(res, 400, err);
  if (!(await consumeOrReject(uid, res))) return;

  let out;
  try { out = await answer(uid, req.profile, chat.id, q, await recentHistory(uid, chat.id)); }
  catch (e) { console.error('[legaldesk-ask]', e.message); await refund(uid); return fail(res, 502, GENERIC_ERR); }

  const t0 = Date.now();
  const { data: userMsg } = await admin.from('desk_messages').insert({ chat_id: chat.id, user_id: uid, role: 'user', content: q, created_at: new Date(t0).toISOString() }).select('id, role, content, meta, created_at').single();
  const { data: botMsg } = await admin.from('desk_messages').insert({ chat_id: chat.id, user_id: uid, role: 'assistant', content: out.text, meta: out.courses.length ? { courses: out.courses } : null, created_at: new Date(t0 + 1).toISOString() }).select('id, role, content, meta, created_at').single();
  const upd = { updated_at: nowIso() };
  if (chat.title === 'New chat') upd.title = q.replace(/\s+/g, ' ').slice(0, 60);
  await admin.from('desk_chats').update(upd).eq('id', chat.id).eq('user_id', uid);
  return ok(res, { user_message: userMsg, assistant_message: botMsg, title: upd.title || chat.title, usage: await usageToday(uid) });
}

async function regenerate(req, res) {
  const uid = req.userId;
  const chat = await ownedChat(uid, req.params.id);
  if (!chat) return fail(res, 404, 'Chat not found');
  const { data: last } = await admin.from('desk_messages').select('*').eq('chat_id', chat.id).eq('user_id', uid).order('created_at', { ascending: false }).limit(2);
  const [bot, user] = last || [];
  if (!bot || bot.role !== 'assistant' || !user || user.role !== 'user') return fail(res, 400, 'Nothing to regenerate yet');
  if (!(await consumeOrReject(uid, res))) return;

  let out;
  try { out = await answer(uid, req.profile, chat.id, user.content, await recentHistory(uid, chat.id, user.created_at)); }
  catch (e) { console.error('[legaldesk-regen]', e.message); await refund(uid); return fail(res, 502, GENERIC_ERR); }

  const { data: botMsg } = await admin.from('desk_messages').update({ content: out.text, meta: out.courses.length ? { courses: out.courses } : null }).eq('id', bot.id).eq('user_id', uid).select('id, role, content, meta, created_at').single();
  await admin.from('desk_chats').update({ updated_at: nowIso() }).eq('id', chat.id).eq('user_id', uid);
  return ok(res, { assistant_message: botMsg, usage: await usageToday(uid) });
}

async function usage(req, res) { return ok(res, await usageToday(req.userId)); }

async function getPrefs(req, res) { return ok(res, { language: await getLang(req.userId) }); }

async function setPrefs(req, res) {
  const language = req.body.language;
  if (!LANGS.includes(language)) return fail(res, 400, 'Language must be en, hi or hinglish');
  const { error } = await admin.from('desk_prefs').upsert({ user_id: req.userId, language, updated_at: nowIso() });
  if (error) return fail(res, 500, 'Could not save preference');
  return ok(res, { language }, 'Language updated');
}

// ---------- Documents ----------
async function listDocuments(req, res) {
  const { data } = await admin.from('desk_documents').select('id, filename, mime, size_bytes, status, error, created_at').eq('user_id', req.userId).order('created_at', { ascending: false });
  return ok(res, { documents: data || [] });
}

async function uploadDocument(req, res) {
  const uid = req.userId;
  const f = req.file;
  if (!f) return fail(res, 400, 'Please choose a file');
  if (f.size > MAX_UPLOAD) return fail(res, 400, `File must be ${MAX_UPLOAD / 1024 / 1024} MB or smaller`);
  const ext = path.extname(f.originalname || '').slice(1).toLowerCase();
  if (!DI.DOC_TYPES[ext] || !DI.DOC_TYPES[ext].includes(f.mimetype)) return fail(res, 400, 'Only PDF, DOC, DOCX, JPG, JPEG or PNG files are allowed');
  const safeName = (path.basename(f.originalname, path.extname(f.originalname)).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80) || 'document') + '.' + ext;

  const { data: doc, error } = await admin.from('desk_documents').insert({ user_id: uid, filename: safeName, mime: f.mimetype, size_bytes: f.size, status: 'processing' }).select().single();
  if (error) return fail(res, 500, 'Could not save document');
  const storage_path = `${uid}/${doc.id}/${safeName}`;
  const { error: upErr } = await admin.storage.from(DI.DOC_BUCKET).upload(storage_path, f.buffer, { contentType: f.mimetype, upsert: true });
  if (upErr) {
    await admin.from('desk_documents').update({ status: 'failed', error: 'Upload failed. Please try again.' }).eq('id', doc.id).eq('user_id', uid);
    return fail(res, 500, 'Upload failed. Please try again.');
  }
  await admin.from('desk_documents').update({ storage_path }).eq('id', doc.id).eq('user_id', uid);
  const result = await DI.processDocument({ ...doc, storage_path }, f.buffer, ext);
  return ok(res, { document: { id: doc.id, filename: safeName, mime: f.mimetype, size_bytes: f.size, status: result.status, error: result.error, created_at: doc.created_at } }, result.status === 'ready' ? 'Document ready' : 'Document could not be processed');
}

async function deleteDocument(req, res) {
  const uid = req.userId;
  const { data: doc } = await admin.from('desk_documents').select('id, storage_path').eq('id', req.params.id).eq('user_id', uid).maybeSingle();
  if (!doc) return fail(res, 404, 'Document not found');
  await admin.from('desk_doc_chunks').delete().eq('document_id', doc.id).eq('user_id', uid);
  if (doc.storage_path) await admin.storage.from(DI.DOC_BUCKET).remove([doc.storage_path]);
  await admin.from('desk_documents').delete().eq('id', doc.id).eq('user_id', uid);
  return ok(res, null, 'Document deleted');
}

async function setChatDocuments(req, res) {
  const uid = req.userId;
  const chat = await ownedChat(uid, req.params.id);
  if (!chat) return fail(res, 404, 'Chat not found');
  const ids = Array.isArray(req.body.document_ids) ? [...new Set(req.body.document_ids.map(String))] : null;
  if (!ids) return fail(res, 400, 'document_ids must be a list');
  if (ids.length > 10) return fail(res, 400, 'You can attach up to 10 documents to a chat');
  if (ids.length) {
    const { data: owned } = await admin.from('desk_documents').select('id').eq('user_id', uid).in('id', ids);
    if ((owned || []).length !== ids.length) return fail(res, 404, 'Document not found');
  }
  await admin.from('desk_chat_documents').delete().eq('chat_id', chat.id).eq('user_id', uid);
  if (ids.length) await admin.from('desk_chat_documents').insert(ids.map((d) => ({ chat_id: chat.id, document_id: d, user_id: uid })));
  return ok(res, { documents: await attachedDocs(uid, chat.id) }, 'Attachments updated');
}

module.exports = { listChats, createChat, renameChat, deleteChat, getChat, ask, regenerate, usage, getPrefs, setPrefs, listDocuments, uploadDocument, deleteDocument, setChatDocuments };

// LegalDesk indexing: platform knowledge (text fields only) + user document processing.
const { admin } = require('../config/supabase');
const G = require('./gemini');

const DOC_BUCKET = 'legaldesk-docs';
const MAX_TEXT = 200000;

function chunkText(text, size = 1000, overlap = 150) {
  const clean = String(text || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  const chunks = [];
  for (let i = 0; i < clean.length; i += size - overlap) {
    chunks.push(clean.slice(i, i + size));
    if (i + size >= clean.length) break;
  }
  return chunks;
}

// ---------- Platform knowledge ----------
async function upsertKnowledge(source_type, source_id, course_id, title, content) {
  await admin.from('desk_knowledge').delete().eq('source_type', source_type).eq('source_id', String(source_id));
  const chunks = chunkText(content);
  if (!chunks.length) return 0;
  const vectors = await G.embed(chunks.map((c) => `${title}\n${c}`));
  const rows = chunks.map((c, i) => ({ source_type, source_id: String(source_id), course_id, chunk_index: i, title, content: c, embedding: G.toVector(vectors[i]), updated_at: new Date().toISOString() }));
  const { error } = await admin.from('desk_knowledge').insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

async function removeKnowledge(source_type, source_id) {
  await admin.from('desk_knowledge').delete().eq('source_type', source_type).eq('source_id', String(source_id));
}

// Only published courses are indexed; anything else is removed. Access is still re-checked at query time.
async function indexCourse(courseId) {
  const { data: c } = await admin.from('courses').select('id, title, description, status').eq('id', courseId).maybeSingle();
  if (!c || c.status !== 'published') return removeCourse(courseId);
  await upsertKnowledge('course', c.id, c.id, `LegalLearn course: ${c.title}`, `${c.title}. ${c.description || ''}`);
  const { data: lessons } = await admin.from('lessons').select('id').eq('course_id', c.id);
  for (const l of lessons || []) await indexLesson(l.id);
}

async function indexLesson(lessonId) {
  const { data: l } = await admin.from('lessons').select('id, title, notes, course_id, courses(title, status)').eq('id', lessonId).maybeSingle();
  if (!l) return removeKnowledge('lesson', lessonId);
  if (!l.courses || l.courses.status !== 'published') return removeKnowledge('lesson', lessonId);
  await upsertKnowledge('lesson', l.id, l.course_id, `LegalLearn lesson: ${l.title} (course: ${l.courses.title})`, `${l.title}. ${l.notes || ''}`);
}

const removeLesson = (id) => removeKnowledge('lesson', id);
async function removeCourse(courseId) { await admin.from('desk_knowledge').delete().eq('course_id', courseId); }

async function indexBook(bookId) {
  const { data: b } = await admin.from('library_books').select('id, title, author, description').eq('id', bookId).maybeSingle();
  if (!b) return removeKnowledge('book', bookId);
  await upsertKnowledge('book', b.id, null, `LegalLens library book: ${b.title}`, `${b.title}${b.author ? ' by ' + b.author : ''}. ${b.description || ''}`);
}
const removeBook = (id) => removeKnowledge('book', id);

// Full backfill (used by scripts/index_knowledge.js and the SuperAdmin re-index button).
async function indexAll() {
  const LEGAL_REFS = require('./deskLegalRefs');
  let legal = 0;
  for (const [id, title, content] of LEGAL_REFS) legal += await upsertKnowledge('legal_ref', id, null, title, content);
  const { data: courses } = await admin.from('courses').select('id, status');
  for (const c of courses || []) await indexCourse(c.id);
  const { data: books } = await admin.from('library_books').select('id');
  for (const b of books || []) await indexBook(b.id);
  const { count } = await admin.from('desk_knowledge').select('id', { count: 'exact', head: true });
  return { legal_ref_chunks: legal, courses: (courses || []).length, published_courses: (courses || []).filter((c) => c.status === 'published').length, books: (books || []).length, rows: count || 0 };
}

// Hook wrapper: indexing failures must never break the original save.
async function safe(label, fn) {
  try { await fn(); } catch (e) { console.error('[legaldesk-index]', label, e.message); }
}

// ---------- User documents ----------
const DOC_TYPES = {
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  jpg: ['image/jpeg', 'image/jpg'],
  jpeg: ['image/jpeg', 'image/jpg'],
  png: ['image/png'],
};

async function extractText(buffer, ext, mime) {
  if (ext === 'pdf') { const pdf = require('pdf-parse/lib/pdf-parse.js'); return (await pdf(buffer)).text; }
  if (ext === 'docx') { const mammoth = require('mammoth'); return (await mammoth.extractRawText({ buffer })).value; }
  if (ext === 'doc') { const WordExtractor = require('word-extractor'); return (await new WordExtractor().extract(buffer)).getBody(); }
  return G.ocrImage(buffer, mime === 'image/jpg' ? 'image/jpeg' : mime);
}

async function storeChunks(docId, userId, text) {
  const chunks = chunkText(String(text || '').slice(0, MAX_TEXT));
  if (!chunks.length) throw new Error('No readable text found in this document');
  const vectors = await G.embed(chunks);
  const rows = chunks.map((c, i) => ({ document_id: docId, user_id: userId, chunk_index: i, content: c, embedding: G.toVector(vectors[i]) }));
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await admin.from('desk_doc_chunks').insert(rows.slice(i, i + 100));
    if (error) throw new Error(error.message);
  }
  return rows.length;
}

async function processDocument(doc, buffer, ext) {
  try {
    const text = await extractText(buffer, ext, doc.mime);
    await storeChunks(doc.id, doc.user_id, text);
    await admin.from('desk_documents').update({ status: 'ready', error: null }).eq('id', doc.id).eq('user_id', doc.user_id);
    return { status: 'ready', error: null };
  } catch (e) {
    console.error('[legaldesk-doc]', doc.id, e.message);
    const msg = /readable text/.test(e.message) ? e.message : 'We could not read this file. Try a clearer or text-based copy.';
    await admin.from('desk_documents').update({ status: 'failed', error: msg }).eq('id', doc.id).eq('user_id', doc.user_id);
    return { status: 'failed', error: msg };
  }
}

// Account deletion: remove the user's storage objects (DB rows cascade with the profile).
async function removeUserDocs(userId) {
  const { data } = await admin.from('desk_documents').select('storage_path').eq('user_id', userId);
  const paths = (data || []).map((d) => d.storage_path).filter(Boolean);
  if (paths.length) await admin.storage.from(DOC_BUCKET).remove(paths);
}

module.exports = {
  DOC_BUCKET, DOC_TYPES, chunkText, upsertKnowledge, removeKnowledge,
  indexCourse, indexLesson, removeLesson, removeCourse, indexBook, removeBook, indexAll, safe,
  processDocument, storeChunks, removeUserDocs,
};

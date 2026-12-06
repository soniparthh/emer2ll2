const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');
const DI = require('../utils/deskIndexer');

function badUrl(u) { return u && !/^https?:\/\//i.test(String(u)); }

async function listCategories(req, res) {
  const { data } = await admin.from('library_categories').select('*').order('name');
  return ok(res, { categories: data || [] });
}

async function listBooks(req, res) {
  let q = admin.from('library_books').select('*, library_categories(name,color)');
  if (req.query.category) q = q.eq('category_id', req.query.category);
  const { data } = await q.order('created_at', { ascending: false });
  let books = data || [];
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    books = books.filter((b) => b.title.toLowerCase().includes(s) || (b.author || '').toLowerCase().includes(s));
  }
  return ok(res, { books });
}

async function getBook(req, res) {
  const { data: book } = await admin.from('library_books').select('*, library_categories(name,color)').eq('id', req.params.id).maybeSingle();
  if (!book) return fail(res, 404, 'Book not found');
  return ok(res, { book });
}

// Placeholder: uploads are SuperAdmin-only (full admin UI is a later phase).
async function adminCreateBook(req, res) {
  const { title, author, description, category_id, cover_url, file_url } = req.body;
  if (!title) return fail(res, 400, 'Title required');
  if (badUrl(cover_url) || badUrl(file_url)) return fail(res, 400, 'URLs must start with http:// or https://');
  const { data, error } = await admin.from('library_books').insert({ title, author, description, category_id: category_id || null, cover_url, file_url }).select().single();
  if (error) return fail(res, 500, 'Could not add book', error.message);
  await admin.from('admin_audit').insert({ actor_id: req.userId, action: 'library_add_book', target_type: 'book', target_id: data.id });
  await DI.safe('book', () => DI.indexBook(data.id));
  return ok(res, { book: data }, 'Book added');
}

module.exports = { listCategories, listBooks, getBook, adminCreateBook, adminUpdateBook, adminDeleteBook };

async function adminUpdateBook(req, res) {
  const { title, author, description, category_id, cover_url, file_url } = req.body;
  if (badUrl(cover_url) || badUrl(file_url)) return fail(res, 400, 'URLs must start with http:// or https://');
  const upd = {};
  if (title !== undefined) upd.title = title;
  if (author !== undefined) upd.author = author;
  if (description !== undefined) upd.description = description;
  if (category_id !== undefined) upd.category_id = category_id || null;
  if (cover_url !== undefined) upd.cover_url = cover_url;
  if (file_url !== undefined) upd.file_url = file_url;
  const { data, error } = await admin.from('library_books').update(upd).eq('id', req.params.id).select().single();
  if (error) return fail(res, 500, 'Could not update book', error.message);
  await admin.from('admin_audit').insert({ actor_id: req.userId, action: 'library_update_book', target_type: 'book', target_id: req.params.id });
  await DI.safe('book', () => DI.indexBook(req.params.id));
  return ok(res, { book: data }, 'Book updated');
}

async function adminDeleteBook(req, res) {
  await admin.from('library_books').delete().eq('id', req.params.id);
  await admin.from('admin_audit').insert({ actor_id: req.userId, action: 'library_delete_book', target_type: 'book', target_id: req.params.id });
  await DI.safe('book', () => DI.removeBook(req.params.id));
  return ok(res, null, 'Book deleted');
}

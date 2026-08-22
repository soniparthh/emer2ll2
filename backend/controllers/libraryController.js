const { admin } = require('../config/supabase');
const { ok, fail } = require('../utils/response');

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
  const { data, error } = await admin.from('library_books').insert({ title, author, description, category_id: category_id || null, cover_url, file_url }).select().single();
  if (error) return fail(res, 500, 'Could not add book', error.message);
  await admin.from('admin_audit').insert({ actor_id: req.userId, action: 'library_add_book', target_type: 'book', target_id: data.id });
  return ok(res, { book: data }, 'Book added');
}

module.exports = { listCategories, listBooks, getBook, adminCreateBook };

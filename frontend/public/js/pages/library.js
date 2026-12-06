var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.library = async function () {
  await LL.loadMe();
  let cats = [], books = [];
  try { cats = (await LL.get('/library/categories')).categories; } catch (e) {}
  try { books = (await LL.get('/library/books')).books; } catch (e) {}
  const isAdmin = LL.state.profile && LL.state.profile.is_superadmin;
  const state = { cat: '', q: '' };

  const bookCard = (b) => {
    const cat = b.library_categories || {};
    return `<div class="card" style="cursor:pointer" onclick="LL.go('#/book/${b.id}')">
      <img class="card-thumb" style="aspect-ratio:3/4" src="${LL.esc(b.cover_url || LL.ASSETS.authSide)}">
      <div class="card-pad">
        ${cat.name ? `<span class="pill" style="margin-bottom:8px">${LL.esc(cat.name)}</span>` : ''}
        <b style="display:block;line-height:1.3">${LL.esc(b.title)}</b>
        <span class="muted" style="font-size:13px">${LL.esc(b.author || 'Unknown')}</span>
      </div></div>`;
  };

  LL.shell('library', `
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:22px;align-items:center">
      <input class="input" id="b-search" placeholder="Search books & authors..." style="flex:1;min-width:220px">
      <select class="select" id="b-cat" style="max-width:220px"><option value="">All categories</option>${cats.map((c) => `<option value="${c.id}">${LL.esc(c.name)}</option>`).join('')}</select>
      ${isAdmin ? `<button class="btn btn-gold btn-sm" onclick="LL.adminAddBook()"><i data-lucide="plus"></i>Add book</button>` : ''}
    </div>
    ${!isAdmin ? `<div class="card card-pad muted" style="margin-bottom:18px;font-size:13.5px"><i data-lucide="info" style="width:14px;height:14px;vertical-align:-2px"></i> Library uploads are SuperAdmin-only. This is the read-side experience.</div>` : ''}
    <div id="book-grid" class="grid g4"></div>
  `, `<h1>Library</h1><p class="muted">Curated legal resources & bare acts</p>`);

  const render = () => {
    let list = books;
    if (state.cat) list = list.filter((b) => b.category_id === state.cat);
    if (state.q) list = list.filter((b) => b.title.toLowerCase().includes(state.q) || (b.author || '').toLowerCase().includes(state.q));
    LL.$('#book-grid').innerHTML = list.length ? list.map(bookCard).join('') : `<div class="empty" style="grid-column:1/-1"><i data-lucide="book-x"></i><p>No books found</p></div>`;
    LL.icons();
  };
  render();
  LL.$('#b-search').addEventListener('input', (e) => { state.q = e.target.value.toLowerCase(); render(); });
  LL.$('#b-cat').addEventListener('change', (e) => { state.cat = e.target.value; render(); });
};

LL.pages.book = async function (id) {
  await LL.loadMe();
  let d;
  try { d = await LL.get('/library/books/' + id); } catch (e) { LL.shell('library', `<div class="empty"><i data-lucide="book-x"></i><p>${LL.esc(e.message)}</p></div>`, ''); return; }
  const b = d.book;
  LL.shell('library', `<div class="grid" style="grid-template-columns:300px 1fr;gap:30px;align-items:start">
    <img src="${LL.esc(b.cover_url || LL.ASSETS.authSide)}" style="width:100%;border-radius:16px;aspect-ratio:3/4;object-fit:cover">
    <div>
      ${b.library_categories ? `<span class="pill">${LL.esc(b.library_categories.name)}</span>` : ''}
      <h1 style="font-size:32px;margin:12px 0 6px">${LL.esc(b.title)}</h1>
      <p class="muted" style="margin-bottom:16px">by ${LL.esc(b.author || 'Unknown')}</p>
      <p class="muted">${LL.esc(b.description || 'No description available.')}</p>
      <div style="display:flex;gap:10px;margin-top:22px">
        ${b.file_url ? `<button class="btn btn-gold" onclick="LL.viewer('${LL.esc(b.file_url)}','${LL.esc(b.title)}','pdf')" data-testid="book-read-viewer"><i data-lucide="book-open"></i>Read</button><a class="btn btn-ghost" href="${LL.esc(b.file_url)}" target="_blank"><i data-lucide="download"></i>Download</a>` : `<button class="btn btn-ghost" disabled>Reader unavailable</button>`}
        <button class="btn btn-ghost" onclick="LL.toggleBookmark('book','${b.id}',this)"><i data-lucide="bookmark"></i>Bookmark</button>
        <button class="btn btn-ghost" data-testid="book-ask-desk" data-q="${LL.esc(`Give me an overview of "${b.title}"${b.author ? ' by ' + b.author : ''} from the LegalLens library: what it covers and why it matters for Indian law.`)}" onclick="LL.askDesk(this.dataset.q)"><i data-lucide="scale"></i>Ask LawAdvisor</button>
      </div>
    </div>
  </div>`, `<h1 style="font-size:20px"><a class="muted" href="#/library" style="font-size:14px"><i data-lucide="arrow-left" style="width:14px;height:14px;vertical-align:-1px"></i> Library</a></h1>`);
};

LL.toggleBookmark = async function (type, id, btn) {
  try { const r = await LL.post('/bookmarks/toggle', { item_type: type, item_id: id }); LL.toast(r.bookmarked ? 'Bookmarked' : 'Bookmark removed'); }
  catch (e) { LL.toast(e.message, 'err'); }
};

LL.adminAddBook = async function () {
  let cats = [];
  try { cats = (await LL.get('/library/categories')).categories; } catch (e) {}
  LL.modal('Add New Book', `
    <div class="field"><label>Title <span class="req">*</span></label><input class="input" id="ab-title"></div>
    <div class="field"><label>Author</label><input class="input" id="ab-author"></div>
    <div class="field"><label>Category</label><select class="select" id="ab-cat"><option value="">None</option>${cats.map((c) => `<option value="${c.id}">${LL.esc(c.name)}</option>`).join('')}</select></div>
    <div class="field"><label>Cover Image — upload <span class="faint">(JPG/PNG/WEBP)</span></label><input class="input" type="file" id="ab-cover" accept="image/*"></div>
    <div class="field"><label>…or Cover Image URL</label><input class="input" id="ab-cover-url" placeholder="https://..."></div>
    <div class="field"><label>Book PDF — upload</label><input class="input" type="file" id="ab-file" accept="application/pdf"></div>
    <div class="field"><label>…or Book PDF URL</label><input class="input" id="ab-file-url" placeholder="https://..."></div>
    <div class="field"><label>Description</label><textarea class="input" id="ab-desc"></textarea></div>
    <button class="btn btn-gold btn-block" id="ab-save">Add book</button>`, (root, close) => {
    LL.$('#ab-save', root).addEventListener('click', async () => {
      const btn = LL.$('#ab-save', root); btn.disabled = true; btn.textContent = 'Saving...';
      try {
        if (!LL.$('#ab-title').value.trim()) { LL.toast('Title required', 'err'); btn.disabled = false; btn.textContent = 'Add book'; return; }
        const cf = LL.$('#ab-cover').files[0]; const ff = LL.$('#ab-file').files[0];
        const cover_url = cf ? await LL.uploadAsset('cover', cf) : (LL.$('#ab-cover-url').value.trim() || null);
        const file_url = ff ? await LL.uploadAsset('book', ff) : (LL.$('#ab-file-url').value.trim() || null);
        await LL.post('/library/books', { title: LL.$('#ab-title').value, author: LL.$('#ab-author').value, category_id: LL.$('#ab-cat').value || null, cover_url, file_url, description: LL.$('#ab-desc').value });
        LL.toast('Book added'); close(); LL.router();
      } catch (e) { LL.toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Add book'; }
    });
  });
};

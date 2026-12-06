// Backfill LegalDesk platform knowledge: legal_ref entries, published courses + lessons (text only), library books.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const DI = require('../utils/deskIndexer');

(async () => {
  try {
    const r = await DI.indexAll();
    console.log('legal_ref chunks:', r.legal_ref_chunks);
    console.log('Courses indexed (published):', r.published_courses, '/', r.courses);
    console.log('Books indexed:', r.books);
    console.log('✓ desk_knowledge rows:', r.rows);
    process.exit(0);
  } catch (e) {
    console.error('INDEX FAIL:', e.message);
    process.exit(1);
  }
})();

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Client } = require('pg');

async function tryConn(label, cfg) {
  const c = new Client({ ...cfg, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });
  try { await c.connect(); const r = await c.query('select current_user'); console.log(`✓ ${label}:`, r.rows[0]); await c.end(); return true; }
  catch (e) { console.log(`✗ ${label}:`, e.message); try { await c.end(); } catch {} return false; }
}
(async () => {
  const pw = process.env.PGPASSWORD;
  await tryConn('pooler-transaction(6543)', { host: 'aws-0-ap-northeast-2.pooler.supabase.com', port: 6543, user: 'postgres.rbreaosryjxieocrvqrx', password: pw, database: 'postgres' });
  await tryConn('pooler-session(5432)', { host: 'aws-0-ap-northeast-2.pooler.supabase.com', port: 5432, user: 'postgres.rbreaosryjxieocrvqrx', password: pw, database: 'postgres' });
  await tryConn('direct(5432)', { host: 'db.rbreaosryjxieocrvqrx.supabase.co', port: 5432, user: 'postgres', password: pw, database: 'postgres' });
  process.exit(0);
})();

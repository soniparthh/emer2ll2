// LegalConnect migration runner.
// Uses the Supabase SESSION POOLER (public AWS host) because the direct db host
// is not resolvable from this pod. Password is taken from DATABASE_URL in .env.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

function poolerConfig() {
  const url = new URL(process.env.DATABASE_URL);
  const ref = url.hostname.split('.')[1]; // db.<ref>.supabase.co -> <ref>
  const password = decodeURIComponent(url.password);
  return {
    host: 'aws-0-ap-northeast-2.pooler.supabase.com',
    port: 5432,
    user: `postgres.${ref}`,
    password,
    database: 'postgres',
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  };
}

(async () => {
  const client = new Client(poolerConfig());
  try {
    await client.connect();
    const sql = fs.readFileSync(path.join(__dirname, 'legalconnect_schema.sql'), 'utf8');
    await client.query(sql);
    console.log('✓ LegalConnect schema + RLS applied');
    await client.end();
    process.exit(0);
  } catch (e) {
    console.error('LEGALCONNECT MIGRATE FAIL:', e.message);
    try { await client.end(); } catch {}
    process.exit(1);
  }
})();

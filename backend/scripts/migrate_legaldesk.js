// LegalDesk migration runner (same Supabase session-pooler approach as migrate_legalconnect.js).
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { admin } = require('../config/supabase');

function poolerConfig() {
  const url = new URL(process.env.DATABASE_URL);
  const ref = url.hostname.split('.')[1];
  return {
    host: 'aws-0-ap-northeast-2.pooler.supabase.com',
    port: 5432,
    user: `postgres.${ref}`,
    password: decodeURIComponent(url.password),
    database: 'postgres',
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  };
}

(async () => {
  const client = new Client(poolerConfig());
  try {
    await client.connect();
    await client.query(fs.readFileSync(path.join(__dirname, 'legaldesk_schema.sql'), 'utf8'));
    await client.query("notify pgrst, 'reload schema'");
    console.log('✓ LegalDesk schema + RLS applied');
    await client.end();
    const { data: buckets } = await admin.storage.listBuckets();
    if (!(buckets || []).some((b) => b.name === 'legaldesk-docs')) {
      const { error } = await admin.storage.createBucket('legaldesk-docs', { public: false });
      if (error) throw new Error('Bucket: ' + error.message);
      console.log('✓ Private bucket legaldesk-docs created');
    } else console.log('✓ Bucket legaldesk-docs exists');
    process.exit(0);
  } catch (e) {
    console.error('LEGALDESK MIGRATE FAIL:', e.message);
    try { await client.end(); } catch {}
    process.exit(1);
  }
})();

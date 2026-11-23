require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { admin } = require('../config/supabase');

const BUCKETS = [
  { id: 'avatars', public: true },
  { id: 'verification-docs', public: false },
  { id: 'resumes', public: false },
  { id: 'course-content', public: true },
  { id: 'library-books', public: true },
];

async function run() {
  const client = new Client({
    host: process.env.PGHOST, port: Number(process.env.PGPORT),
    user: process.env.PGUSER, password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE, ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await client.query(sql);
  console.log('✓ schema + RLS applied');
  await client.end();

  for (const b of BUCKETS) {
    const { error } = await admin.storage.createBucket(b.id, { public: b.public, fileSizeLimit: '20MB' });
    if (error && !/already exists/i.test(error.message)) console.log('bucket', b.id, error.message);
    else console.log('✓ bucket', b.id);
  }
  console.log('MIGRATION DONE');
  process.exit(0);
}
run().catch((e) => { console.error('MIGRATE FAIL:', e.message); process.exit(1); });

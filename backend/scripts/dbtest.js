require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Client } = require('pg');

(async () => {
  const client = new Client({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE,
    ssl: { rejectUnauthorized: false },
  });
  try {
    await client.connect();
    const r = await client.query('select now() as now, current_user');
    console.log('DB OK:', r.rows[0]);
  } catch (e) {
    console.error('DB FAIL:', e.message);
    process.exit(1);
  } finally {
    await client.end();
  }
})();

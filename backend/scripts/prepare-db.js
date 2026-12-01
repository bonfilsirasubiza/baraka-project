require('dotenv').config();
const { Client } = require('pg');

(async () => {
  const raw = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/baraka_shop';
  const url = new URL(raw);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const client = new Client({ connectionString: url.toString() });
  try {
    await client.connect();
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (!found.rowCount) await client.query('CREATE DATABASE "' + name.replace(/"/g, '""') + '"');
    console.log('Database ready:', name);
  } finally {
    await client.end();
  }
})().catch((error) => {
  console.error('Database prepare failed:', error.message);
  process.exit(1);
});

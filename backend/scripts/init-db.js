const fs = require('fs');
const path = require('path');
const { pool } = require('../lib/db');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Database schema and seed content ready.');
  await pool.end();
}

main().catch(async (error) => {
  console.error('Database init failed:', error.message);
  await pool.end();
  process.exit(1);
});

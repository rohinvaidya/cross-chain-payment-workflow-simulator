'use strict';
require('dotenv').config();
const mysql = require('mysql2/promise');

const migrations = [
  require('./migrations/001_create_payments'),
];

async function main() {
  const direction = process.argv[2] ?? 'up';
  if (direction !== 'up' && direction !== 'down') {
    console.error('Usage: node migrate.js [up|down]');
    process.exit(1);
  }

  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  try {
    const list = direction === 'down' ? [...migrations].reverse() : migrations;
    for (const m of list) {
      await m[direction](conn);
    }
    console.log(`[migrate] ${direction} complete`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });

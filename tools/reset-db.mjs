// Rebuilds a database from db/postgres/schema.sql and seed-content.sql. THIS DELETES ALL USER DATA
// in that database. Creates the database first if it doesn't exist.
//   npm run db:reset        the dev database (DATABASE_URL, default: local Docker menstrual_manager)
//   npm run db:reset:test   the test database (TEST_DATABASE_URL, default: menstrual_manager_test)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { DEFAULT_DATABASE_URL, TEST_DATABASE_URL } from '../server/db.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv.includes('--test') ? TEST_DATABASE_URL : (process.env.DATABASE_URL || DEFAULT_DATABASE_URL);
const target = new URL(url), name = decodeURIComponent(target.pathname.slice(1));

// Create the database if needed, by connecting to the built-in "postgres" database.
const admin = new URL(url); admin.pathname = '/postgres';
const a = new pg.Client({ connectionString: admin.href });
await a.connect();
const exists = (await a.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])).rowCount > 0;
if (!exists) { await a.query('CREATE DATABASE ' + pg.escapeIdentifier(name)); console.log('Created database ' + name); }
await a.end();

const c = new pg.Client({ connectionString: url });
await c.connect();
await c.query('SET client_min_messages = warning');
for (const file of ['schema.sql', 'seed-content.sql']) {
  await c.query(fs.readFileSync(path.join(root, 'db/postgres', file), 'utf8'));
  console.log('Ran ' + file + ' on ' + name);
}
await c.end();

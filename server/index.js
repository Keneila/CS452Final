/* Starts the server: `npm start`, then open http://localhost:5173.
   Needs the database running (docker start mm-postgres). */
import { createPool } from './db.js';
import { createApp } from './app.js';
import { SessionStore } from './sessions.js';
import { PostgresDAOFactory } from '../src/dao/postgres/PostgresDAOFactory.js';

const port = Number(process.env.PORT) || 5173;
const production = process.env.NODE_ENV === 'production';
// The built-in database address (with devpassword) is only for local development.
if (production && !process.env.DATABASE_URL) {
  console.error('NODE_ENV=production needs DATABASE_URL set to the real database. Not starting.');
  process.exit(1);
}
const pool = createPool();
const factory = new PostgresDAOFactory({ db: pool });
const sessions = new SessionStore(pool);

try {
  await factory.init();
  await sessions.sweep();
} catch (err) {
  console.error('Could not reach PostgreSQL: ' + err.message + '\nIs the container running? Try: docker start mm-postgres\nIf the tables are out of date, npm run db:reset rebuilds them (deleting all user data).');
  process.exit(1);
}

// The sign-in cookie is only sent over https in production (SECURE_COOKIES=0 turns that off), or
// anywhere with SECURE_COOKIES=1.
const secureCookies = process.env.SECURE_COOKIES ? process.env.SECURE_COOKIES === '1' : production;
const app = createApp(factory, sessions, { secureCookies, trustProxy: trustProxy(process.env.TRUST_PROXY) });

/** TRUST_PROXY=1 means one proxy in front (a number of hops); other values are passed to Express as-is. */
function trustProxy(v) { return !v ? false : /^\d+$/.test(v) ? Number(v) : v; }
const server = app.listen(port, () => console.log('Menstrual Manager on http://localhost:' + port));

function stop() { server.close(() => pool.end().then(() => process.exit(0))); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

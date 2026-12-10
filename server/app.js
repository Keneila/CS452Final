/* HTTP API over the Postgres DAOs, plus the app's own files, so the page and the API share one
   origin (no CORS). The browser's Api*DAO classes (src/dao/api) call these routes.
   createApp takes the DAO factory and session store so tests can pass their own. */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COOKIE, readCookie } from './sessions.js';
import { peopleRoutes, HttpError } from './routes/people.js';
import { checkinRoutes } from './routes/checkins.js';
import { habitRoutes } from './routes/habits.js';
import { painRoutes } from './routes/pain.js';
import { foodPreferenceRoutes } from './routes/foodPreferences.js';
import { sharedRoutes } from './routes/shared.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// PostgreSQL error codes that mean the request had bad data, not that the server broke.
const PG_CONFLICT = '23505', PG_BAD = ['22P02', '22007', '22008', '23502', '23503', '23514'];

/** @param {import('../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory
    @param {import('./sessions.js').SessionStore} sessions
    @param {{secureCookies?: boolean, trustProxy?: string|boolean, limiter?: object}} [options]
      secureCookies: send the cookie over https only. trustProxy: Express's 'trust proxy' setting, needed
      behind a host's proxy so attempt limits see each visitor's address. limiter: tests pass their own. */
export function createApp(factory, sessions, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (options.trustProxy) app.set('trust proxy', options.trustProxy);
  const api = express.Router();

  api.use(express.json({ limit: '200kb' }));
  // Changes must be sent as JSON. Plain HTML forms on other sites can't do that, which (with the
  // SameSite cookie) keeps other sites from acting as a signed-in person.
  api.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && !req.is('application/json')) return next(new HttpError(415, 'Send JSON.'));
    next();
  });
  // Who is asking: req.me is the signed-in account id, or null.
  api.use(async (req, res, next) => {
    try { req.me = await sessions.accountFor(readCookie(req, COOKIE)); next(); } catch (e) { next(e); }
  });

  api.get('/health', async (req, res) => {
    await factory.init();
    res.json({ ok: true });
  });

  // ContentDAO: the same for everyone, so browsers may cache it for a few minutes.
  const content = factory.getContentDAO();
  const cached = (res) => res.set('Cache-Control', 'public, max-age=300');
  api.get('/content/topics', async (req, res) => cached(res).json(await content.getTopics()));
  api.get('/content/library', async (req, res) => cached(res).json(await content.getLibrary()));
  api.get('/content/stages', async (req, res) => cached(res).json(await content.getStages()));
  api.get('/content/tip-links', async (req, res) => cached(res).json(await content.getTipLinks()));

  api.use(peopleRoutes(factory, sessions, options));
  api.use(checkinRoutes(factory));
  api.use(habitRoutes(factory));
  api.use(painRoutes(factory));
  api.use(foodPreferenceRoutes(factory));
  api.use(sharedRoutes(factory));

  api.use((req, res) => res.status(404).json({ error: 'No such API route: ' + req.method + ' ' + req.path }));
  // Express 5 sends errors thrown by async handlers here.
  api.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (err.code === PG_CONFLICT) return res.status(409).json({ error: 'That already exists.' });
    if (PG_BAD.includes(err.code)) return res.status(400).json({ error: 'Some of that data isn\'t valid.' });
    console.error(err);
    res.status(500).json({ error: 'The server had a problem. Try again.' });
  });
  app.use('/api', api);

  // Only the files the page needs: not server/, db/, tests/ or node_modules/.
  app.get(['/', '/index.html'], (req, res) => res.sendFile(path.join(root, 'index.html')));
  app.get('/style.css', (req, res) => res.sendFile(path.join(root, 'style.css')));
  // Keeps the app's files on the device for offline use. Never cached by the browser itself, so updates reach it.
  app.get('/sw.js', (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(root, 'sw.js')));
  app.use('/src', express.static(path.join(root, 'src')));
  app.use('/fonts', express.static(path.join(root, 'fonts'), { maxAge: '30d' })); // Figtree, so no font comes from Google
  return app;
}

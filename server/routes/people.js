/* Routes for accounts, sign-in, sign-up answers and connections. Every rule about who may see or
   change what lives here, because the browser can't be trusted to enforce it:
   - your own account and answers: you only
   - someone else's name: only people you have a connection (or request) with
   - someone else's answers and check-ins: nobody. Approved supporters get a summary instead
     (server/routes/shared.js, src/model/sharing.js)
   - a connection: only its two people, and each side may only change its own part */
import express from 'express';
import { verifyPassword, passwordProblem, needsRehash, ITERATIONS } from '../../src/util/passwords.js';
import { FailureLimiter, LIMITS, tooManyMessage } from '../limits.js';
import { normalizeUsername, usernameFormatProblem } from '../../src/util/usernames.js';
import { isTheme } from '../../src/model/appearance.js';
import { TRACKER_WHEN } from '../../src/model/pain.js';
import { COOKIE, readCookie, cookieOptions } from '../sessions.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
// Checked against when a username doesn't exist, so a wrong username takes as long as a wrong password.
const DUMMY = { hash: 'pbkdf2$' + ITERATIONS + '$' + '0'.repeat(64), salt: '0'.repeat(32) };

/** @param {import('../../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory
    @param {import('../sessions.js').SessionStore} sessions */
export function peopleRoutes(factory, sessions, { secureCookies = false, limiter = new FailureLimiter() } = {}) {
  const r = express.Router();
  const accounts = factory.getAccountDAO(), profiles = factory.getProfileDAO(), links = factory.getLinkDAO();

  const signedIn = (req) => req.me || fail(401, 'Please sign in.');
  // Refuses a password try when this username/account or this network address has had too many
  // wrong ones lately (server/limits.js). Checked before the password, so a paused account can't be probed.
  const guard = (res, key, req) => {
    const keys = [key, 'ip:' + req.ip], wait = limiter.waitSeconds([[keys[0], LIMITS.perUsername], [keys[1], LIMITS.perAddress]]);
    if (wait) { res.set('Retry-After', String(wait)); fail(429, tooManyMessage(wait)); }
    return keys;
  };
  const startSession = async (res, accountId) => res.cookie(COOKIE, await sessions.create(accountId), cookieOptions(secureCookies));
  const linkBetween = async (a, b) => (await links.get(a, b)) || (await links.get(b, a));
  // The owner's sharing choices are theirs: a supporter sees their connection without them.
  const forSupporter = (l) => { const { shared, ...rest } = l; return rest; };
  const approvedSupporter = async (supporter, owner) => { const l = await links.get(owner, supporter); return !!(l && l.status === 'approved'); };

  // ----- Sign-in -----
  r.get('/session', (req, res) => res.json({ accountId: req.me || null }));

  r.post('/session', async (req, res) => {
    const { username, password } = req.body || {};
    const name = normalizeUsername(username), keys = guard(res, 'user:' + name, req);
    const creds = await accounts.getCredentials(name);
    const ok = await verifyPassword(String(password || ''), creds ? creds.passwordHash : DUMMY.hash, creds ? creds.passwordSalt : DUMMY.salt);
    if (!creds || !ok) { limiter.fail(keys); fail(401, 'That username and password don\'t match.'); }
    limiter.clear(keys[0]);
    // Older hashes used fewer rounds; store a stronger one now that we have the password.
    if (needsRehash(creds.passwordHash)) await accounts.setPassword(creds.id, password);
    await sessions.end(readCookie(req, COOKIE));
    await startSession(res, creds.id);
    res.json({ accountId: creds.id });
  });

  r.delete('/session', async (req, res) => {
    await sessions.end(readCookie(req, COOKIE));
    res.clearCookie(COOKIE, { path: '/' }).json({ ok: true });
  });

  // Signs this account out everywhere except here (e.g. a lost phone or a shared computer).
  r.delete('/session/others', async (req, res) => {
    const me = signedIn(req);
    res.json({ ended: await sessions.endOthers(me, readCookie(req, COOKIE)) });
  });

  // ----- Accounts -----
  // Sign-up. Also signs the new account in.
  r.post('/accounts', async (req, res) => {
    const { account: a = {}, password } = req.body || {};
    if (!/^u[a-z0-9]{4,40}$/.test(String(a.id))) fail(400, 'Invalid account id.');
    if (a.type !== 'cycle' && a.type !== 'support') fail(400, 'Choose who this account is for.');
    if (!isText(a.name, 100)) fail(400, 'Please enter your name.');
    const username = normalizeUsername(a.username), problem = usernameFormatProblem(username);
    if (problem) fail(400, problem);
    const pwProblem = typeof password === 'string' ? passwordProblem(password, username) : 'Please choose a password.';
    if (pwProblem) fail(400, pwProblem);
    if (a.created != null && !DAY.test(a.created)) fail(400, 'Invalid date.');
    if (await accounts.usernameTaken(username)) fail(409, 'That username is taken. Try another one.');
    await accounts.create({ id: a.id, type: a.type, username, name: a.name.trim(), created: a.created || null, inviteCode: null, viewing: a.type === 'cycle' ? a.id : null }, password);
    await startSession(res, a.id);
    res.status(201).json({ id: a.id });
  });

  r.get('/accounts/:id', async (req, res) => {
    const me = signedIn(req), id = req.params.id;
    if (id === me) return res.json(await accounts.getById(id));
    const other = (await linkBetween(id, me)) && (await accounts.getById(id));
    if (!other) fail(404, 'Not found.');
    res.json({ id: other.id, name: other.name, type: other.type });
  });

  r.patch('/accounts/:id', async (req, res) => {
    const me = signedIn(req);
    if (req.params.id !== me) fail(403, 'You can only change your own account.');
    const c = req.body || {}, changes = {};
    if ('name' in c) { if (!isText(c.name, 100)) fail(400, 'Please enter your name.'); changes.name = c.name.trim(); }
    if ('theme' in c) { if (!isTheme(c.theme)) fail(400, 'Unknown theme.'); changes.theme = c.theme; }
    if ('inviteCode' in c) { if (c.inviteCode !== null && !/^[A-Z0-9]{6}$/.test(c.inviteCode)) fail(400, 'Invalid invite code.'); changes.inviteCode = c.inviteCode; }
    if ('painTracker' in c) {
      if (c.painTracker !== null && !TRACKER_WHEN.includes(c.painTracker)) fail(400, 'Unknown pain tracker setting.');
      changes.painTracker = c.painTracker;
    }
    if ('dismissedFlags' in c) {
      const v = c.dismissedFlags;
      if (!(Array.isArray(v) && v.length <= 50 && v.every((x) => isText(x, 80)))) fail(400, 'Invalid list.');
      changes.dismissedFlags = [...new Set(v)];
    }
    if ('sharedSymptoms' in c) {
      const v = c.sharedSymptoms;
      if (v !== null && !(Array.isArray(v) && v.length <= 60 && v.every((x) => isText(x, 100)))) fail(400, 'Invalid symptom list.');
      changes.sharedSymptoms = v === null ? null : [...new Set(v)];
    }
    if ('viewing' in c) {
      if (c.viewing !== null && c.viewing !== me && !(await approvedSupporter(me, c.viewing))) fail(403, 'You can only view people who approved you.');
      changes.viewing = c.viewing;
    }
    await accounts.update(me, changes);
    res.json({ ok: true });
  });

  // Delete your own account and everything stored for it. Needs the password again.
  r.delete('/accounts/:id', async (req, res) => {
    const me = signedIn(req);
    if (req.params.id !== me) fail(403, 'You can only delete your own account.');
    const keys = guard(res, 'account:' + me, req);
    if (!(await accounts.delete(me, (req.body || {}).password))) { limiter.fail(keys); fail(401, 'That password isn\'t right.'); }
    res.clearCookie(COOKIE, { path: '/' }).json({ ok: true });
  });

  // Used while signing up (before there's an account), so no sign-in needed. Gives a name only.
  r.get('/invite-codes/:code', async (req, res) => {
    const a = await accounts.findByInviteCode(String(req.params.code).trim().toUpperCase());
    if (!a) fail(404, 'No one has that code.');
    res.json(a);
  });

  r.get('/usernames/:username', async (req, res) => res.json({ taken: await accounts.usernameTaken(normalizeUsername(req.params.username)) }));

  // ----- Sign-up answers -----
  r.get('/profiles/:id', async (req, res) => {
    const me = signedIn(req);
    if (req.params.id !== me) fail(403, 'Sign-up answers are private. Close relationships get a summary instead.');
    res.json(await profiles.get(me));
  });

  r.put('/profiles/:id', async (req, res) => {
    const me = signedIn(req);
    if (req.params.id !== me) fail(403, 'You can only change your own answers.');
    const p = (req.body || {}).profile;
    if (!p || typeof p !== 'object' || Array.isArray(p)) fail(400, 'Missing answers.');
    if (p.lastPeriod && !DAY.test(p.lastPeriod)) fail(400, 'Invalid date.');
    await profiles.save(me, p);
    res.json({ ok: true });
  });

  // ----- Connections -----
  r.get('/links', async (req, res) => {
    const me = signedIn(req), { owner, supporter } = req.query;
    if (owner === me) return res.json(await links.getByOwner(me));
    if (supporter === me) return res.json((await links.getBySupporter(me)).map(forSupporter));
    fail(403, 'You can only list your own connections.');
  });

  r.get('/links/:owner/:supporter', async (req, res) => {
    const me = signedIn(req), { owner, supporter } = req.params;
    if (me !== owner && me !== supporter) fail(403, 'Not your connection.');
    const l = await links.get(owner, supporter);
    if (!l) fail(404, 'No such connection.');
    res.json(me === owner ? l : forSupporter(l));
  });

  // A supporter asks to connect.
  r.post('/links', async (req, res) => {
    const me = signedIn(req), l = (req.body || {}).link || {};
    if (l.supporter !== me) fail(403, 'You can only send requests for yourself.');
    if (l.status !== 'pending') fail(400, 'New requests start as pending.');
    if (!isText(l.rel || 'Other', 40)) fail(400, 'Invalid relationship.');
    if (l.at != null && !DAY.test(l.at)) fail(400, 'Invalid date.');
    const owner = await accounts.getById(l.owner);
    if (!owner || owner.type !== 'cycle' || owner.id === me) fail(400, 'That person can\'t be connected to.');
    await links.create({ owner: owner.id, supporter: me, rel: l.rel || 'Other', status: 'pending', at: l.at || null, seen: true });
    res.status(201).json({ ok: true });
  });

  // The owner answers (approve or decline); the supporter only marks an answer as seen.
  r.patch('/links/:owner/:supporter', async (req, res) => {
    const me = signedIn(req), { owner, supporter } = req.params, c = req.body || {};
    if (me !== owner && me !== supporter) fail(403, 'Not your connection.');
    if (!(await links.get(owner, supporter))) fail(404, 'No such connection.');
    const changes = {};
    if (me === owner) {
      if ('status' in c) { if (c.status !== 'approved' && c.status !== 'declined') fail(400, 'Invalid status.'); changes.status = c.status; }
      if ('answered' in c) { if (!DAY.test(String(c.answered))) fail(400, 'Invalid date.'); changes.answered = c.answered; }
      if ('seen' in c) changes.seen = !!c.seen;
      if ('shared' in c) {
        if (c.shared !== null && !(Array.isArray(c.shared) && c.shared.length <= 60 && c.shared.every((x) => isText(x, 100)))) fail(400, 'Invalid symptom list.');
        changes.shared = c.shared === null ? null : [...new Set(c.shared)];
      }
    } else {
      if (Object.keys(c).some((k) => k !== 'seen') || c.seen !== true) fail(403, 'Only the person you asked can answer this request.');
      changes.seen = true;
    }
    await links.update(owner, supporter, changes);
    res.json({ ok: true });
  });

  r.delete('/links/:owner/:supporter', async (req, res) => {
    const me = signedIn(req), { owner, supporter } = req.params;
    if (me !== owner && me !== supporter) fail(403, 'Not your connection.');
    await links.delete(owner, supporter);
    res.json({ ok: true });
  });

  return r;
}

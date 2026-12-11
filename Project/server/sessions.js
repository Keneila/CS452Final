/* Sign-in sessions, stored in the session table. The browser gets a random token in an HttpOnly
   cookie (scripts on the page can't read it); the table only keeps the token's SHA-256 hash. */
import crypto from 'node:crypto';

export const COOKIE = 'mm_session';
export const SESSION_DAYS = 30;

const hashOf = (token) => crypto.createHash('sha256').update(token).digest('hex');

export class SessionStore {
  constructor(db) { this.db = db; }

  /** Starts a session and returns its token (for the cookie). */
  async create(accountId) {
    const token = crypto.randomBytes(32).toString('base64url');
    await this.db.query("INSERT INTO session (token_hash, account_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [hashOf(token), accountId, SESSION_DAYS]);
    return token;
  }

  /** The account id for a token, or null when it's unknown or expired. */
  async accountFor(token) {
    if (!token) return null;
    const r = (await this.db.query('SELECT account_id FROM session WHERE token_hash = $1 AND expires_at > now()', [hashOf(token)])).rows[0];
    return r ? r.account_id : null;
  }

  async end(token) {
    if (token) await this.db.query('DELETE FROM session WHERE token_hash = $1', [hashOf(token)]);
  }

  /** Ends every session of this account except the one with this token. Returns how many ended. */
  async endOthers(accountId, keepToken) {
    const r = await this.db.query('DELETE FROM session WHERE account_id = $1 AND token_hash <> $2', [accountId, hashOf(keepToken || '')]);
    return r.rowCount;
  }

  /** Removes expired sessions. Called when the server starts. */
  async sweep() { await this.db.query('DELETE FROM session WHERE expires_at <= now()'); }
}

/** Reads one cookie from a request. */
export function readCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Cookie settings. SameSite=Lax stops other sites from sending it with their requests. */
export function cookieOptions(secure) {
  return { httpOnly: true, sameSite: 'lax', secure: !!secure, path: '/', maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 };
}

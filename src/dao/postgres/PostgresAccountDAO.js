/* AccountDAO backed by the account table. Runs on the server only. */
import { AccountDAO } from '../interfaces/AccountDAO.js';
import { hashPassword, verifyPassword } from '../../util/passwords.js';

const COLS = 'id, type, username, name, created_on, invite_code, viewing_id, theme, shared_symptoms, pain_tracker, dismissed_flags';
// Account fields that update() may change, and their columns.
const UPDATABLE = { name: 'name', viewing: 'viewing_id', theme: 'theme', inviteCode: 'invite_code', sharedSymptoms: 'shared_symptoms', painTracker: 'pain_tracker', dismissedFlags: 'dismissed_flags' };

function toAccount(r) {
  return r ? { id: r.id, type: r.type, username: r.username, name: r.name, created: r.created_on, inviteCode: r.invite_code, viewing: r.viewing_id, theme: r.theme, sharedSymptoms: r.shared_symptoms, painTracker: r.pain_tracker, dismissedFlags: r.dismissed_flags || [] } : null;
}

export class PostgresAccountDAO extends AccountDAO {
  constructor(db) { super(); this.db = db; }

  async _one(sql, params) { return toAccount((await this.db.query(sql, params)).rows[0]); }

  getById(id) { return this._one('SELECT ' + COLS + ' FROM account WHERE id = $1', [id]); }

  async findByInviteCode(code) {
    const a = await this._one('SELECT ' + COLS + ' FROM account WHERE invite_code = $1', [code]);
    return a ? { id: a.id, name: a.name, type: a.type } : null;
  }

  async usernameTaken(username) {
    return (await this.db.query('SELECT 1 FROM account WHERE username = $1', [username])).rowCount > 0;
  }

  /** The account with its password hash and salt. Server only: used to check a password at sign-in. */
  async getCredentials(username) {
    const r = (await this.db.query('SELECT id, password_hash, password_salt FROM account WHERE username = $1', [username])).rows[0];
    return r ? { id: r.id, passwordHash: r.password_hash, passwordSalt: r.password_salt } : null;
  }

  async create(account, password) {
    const pw = await hashPassword(password);
    await this.db.query(
      'INSERT INTO account (id, type, username, name, password_hash, password_salt, created_on, invite_code, viewing_id, theme) ' +
      "VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::date, CURRENT_DATE), $8, $9, COALESCE($10, 'warm'))",
      [account.id, account.type, account.username, account.name, pw.hash, pw.salt, account.created || null, account.inviteCode || null, account.viewing || null, account.theme || null]
    );
  }

  async update(id, changes) {
    const sets = [], params = [id];
    Object.keys(changes || {}).forEach((k) => {
      if (!UPDATABLE[k]) return;
      params.push(changes[k] === undefined ? null : changes[k]);
      sets.push(UPDATABLE[k] + ' = $' + params.length);
    });
    if (sets.length) await this.db.query('UPDATE account SET ' + sets.join(', ') + ' WHERE id = $1', params);
  }

  /** Stores a new hash for this password. Server only: used to upgrade older hashes at sign-in. */
  async setPassword(id, password) {
    const pw = await hashPassword(password);
    await this.db.query('UPDATE account SET password_hash = $2, password_salt = $3 WHERE id = $1', [id, pw.hash, pw.salt]);
  }

  /** The tables cascade from account (see schema.sql), so one DELETE removes everything:
      answers, check-ins, habits, hourly pain, food preferences, reminders, connections and sessions. */
  async delete(id, password) {
    const r = (await this.db.query('SELECT password_hash, password_salt FROM account WHERE id = $1', [id])).rows[0];
    if (!r || !(await verifyPassword(String(password || ''), r.password_hash, r.password_salt))) return false;
    await this.db.query('DELETE FROM account WHERE id = $1', [id]);
    return true;
  }
}

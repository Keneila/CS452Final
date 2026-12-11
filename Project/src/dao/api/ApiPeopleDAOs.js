/* Browser DAOs for accounts, sign-in, sign-up answers and connections. Each call goes to the server
   (server/routes/people.js), which checks who is signed in and what they may see. */
import { AccountDAO } from '../interfaces/AccountDAO.js';
import { SessionDAO } from '../interfaces/SessionDAO.js';
import { ProfileDAO } from '../interfaces/ProfileDAO.js';
import { LinkDAO } from '../interfaces/LinkDAO.js';
import { seg } from './http.js';

export class ApiAccountDAO extends AccountDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  getById(id) { return this.http.getOrNull('/accounts/' + seg(id)); }
  findByInviteCode(code) { return this.http.getOrNull('/invite-codes/' + seg(code)); }
  async usernameTaken(username) { return (await this.http.get('/usernames/' + seg(username))).taken; }
  /** The server also signs the new account in. */
  async create(account, password) { await this.http.post('/accounts', { account, password }); }
  async update(id, changes) { await this.http.patch('/accounts/' + seg(id), changes); }
  /** The server checks the password, deletes everything and ends the session. */
  async delete(id, password) {
    try { await this.http.delete('/accounts/' + seg(id), { password }); return true; } catch (e) { if (e.status === 401) return false; throw e; }
  }
}

export class ApiSessionDAO extends SessionDAO {
  constructor(http) { super(); this.http = http; }
  async getCurrentAccountId() { return (await this.http.get('/session')).accountId; }
  /** null for a wrong password. Too many wrong tries throws ApiError 429 with a message to show. */
  async signIn(username, password) {
    try { return (await this.http.post('/session', { username, password })).accountId; } catch (e) { if (e.status === 401) return null; throw e; }
  }
  async signOut() { await this.http.delete('/session'); }
  async signOutOthers() { return (await this.http.delete('/session/others')).ended; }
  /** POST /api/accounts already signed the new account in; this checks that it did. */
  async startNewSession(accountId) {
    if ((await this.getCurrentAccountId()) !== accountId) throw new Error('The server didn\'t sign the new account in.');
    return accountId;
  }
}

export class ApiProfileDAO extends ProfileDAO {
  constructor(http) { super(); this.http = http; }
  get(accountId) { return this.http.get('/profiles/' + seg(accountId)); }
  async save(accountId, profile) { await this.http.put('/profiles/' + seg(accountId), { profile }); }
}

export class ApiLinkDAO extends LinkDAO {
  constructor(http) { super(); this.http = http; }
  getByOwner(ownerId) { return this.http.get('/links?owner=' + seg(ownerId)); }
  getBySupporter(supporterId) { return this.http.get('/links?supporter=' + seg(supporterId)); }
  get(ownerId, supporterId) { return this.http.getOrNull('/links/' + seg(ownerId) + '/' + seg(supporterId)); }
  async create(link) { await this.http.post('/links', { link }); }
  async update(ownerId, supporterId, changes) { await this.http.patch('/links/' + seg(ownerId) + '/' + seg(supporterId), changes); }
  async delete(ownerId, supporterId) { await this.http.delete('/links/' + seg(ownerId) + '/' + seg(supporterId)); }
}

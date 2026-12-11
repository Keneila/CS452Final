import { AccountDAO } from '../interfaces/AccountDAO.js';
import { hashPassword, verifyPassword } from '../../util/passwords.js';
import { copy } from './LocalStore.js';

/** An account without its password hash, as DAOs hand it out. */
export function withoutSecrets(a) {
  if (!a) return null;
  const { passwordHash, passwordSalt, ...rest } = copy(a);
  return rest;
}

export class LocalAccountDAO extends AccountDAO {
  /** @param {import('./LocalStore.js').LocalStore} store */
  constructor(store) { super(); this.store = store; }

  async getById(id) { return withoutSecrets(this.store.read().accounts[id]); }
  async findByInviteCode(code) {
    const a = Object.values(this.store.read().accounts).filter((x) => x.inviteCode === code)[0];
    return a ? { id: a.id, name: a.name, type: a.type } : null;
  }
  /** The stored account, password hash included. Only LocalSessionDAO uses this. */
  findByUsername(username) { return Object.values(this.store.read().accounts).filter((x) => x.username === username)[0] || null; }
  async usernameTaken(username) { return !!this.findByUsername(username); }
  async create(account, password) {
    const pw = await hashPassword(password);
    this.store.write((d) => {
      if (d.accounts[account.id]) throw new Error('Account already exists: ' + account.id);
      if (Object.values(d.accounts).some((x) => x.username === account.username)) throw new Error('That username is taken.');
      d.accounts[account.id] = Object.assign(copy(account), { passwordHash: pw.hash, passwordSalt: pw.salt });
    });
  }
  async update(id, changes) {
    const { passwordHash, passwordSalt, username, ...safe } = changes || {};
    this.store.write((d) => { if (d.accounts[id]) Object.assign(d.accounts[id], copy(safe)); });
  }
  async delete(id, password) {
    const a = this.store.read().accounts[id];
    if (!a || !(await verifyPassword(String(password || ''), a.passwordHash, a.passwordSalt))) return false;
    this.store.write((d) => {
      delete d.accounts[id];
      ['profiles', 'checkins', 'habits', 'pain', 'reminders', 'foodPrefs'].forEach((t) => { delete d[t][id]; });
      d.links = d.links.filter((l) => l.owner !== id && l.supporter !== id);
      Object.values(d.accounts).forEach((x) => { if (x.viewing === id) x.viewing = null; });
      if (d.session === id) d.session = null;
    });
    return true;
  }
}

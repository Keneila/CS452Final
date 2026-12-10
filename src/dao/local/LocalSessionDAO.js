import { SessionDAO } from '../interfaces/SessionDAO.js';
import { verifyPassword, needsRehash, hashPassword } from '../../util/passwords.js';
import { LocalAccountDAO } from './LocalAccountDAO.js';

export class LocalSessionDAO extends SessionDAO {
  constructor(store) { super(); this.store = store; this.accounts = new LocalAccountDAO(store); }
  async getCurrentAccountId() { return this.store.read().session || null; }
  async signIn(username, password) {
    const a = this.accounts.findByUsername(username);
    if (!a || !(await verifyPassword(password, a.passwordHash, a.passwordSalt))) return null;
    const fresh = needsRehash(a.passwordHash) ? await hashPassword(password) : null; // older hashes used fewer rounds
    this.store.write((d) => {
      d.session = a.id;
      if (fresh) Object.assign(d.accounts[a.id], { passwordHash: fresh.hash, passwordSalt: fresh.salt });
    });
    return a.id;
  }
  async signOut() { this.store.write((d) => { d.session = null; }); }
  /** Browser-only mode has just this browser, so there's nothing else to sign out. */
  async signOutOthers() { return 0; }
  async startNewSession(accountId) {
    if (!this.store.read().accounts[accountId]) throw new Error('No such account: ' + accountId);
    this.store.write((d) => { d.session = accountId; });
    return accountId;
  }
}

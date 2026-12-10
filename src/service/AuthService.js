/* Signing in and out. Passwords are checked by the SessionDAO (on the server, when there is one). */
import { normalizeUsername } from '../util/usernames.js';

export class AuthService {
  constructor(f) {
    this.accounts = f.getAccountDAO();
    this.sessions = f.getSessionDAO();
  }

  async currentAccountId() {
    const id = await this.sessions.getCurrentAccountId();
    if (id && !(await this.accounts.getById(id))) { await this.sessions.signOut(); return null; }
    return id;
  }

  /** @param {'any'|'device'} [where] 'device': only accounts kept on this device (the password isn't sent anywhere)
      @returns {Promise<boolean>} whether the username and password matched */
  async signIn(username, password, where = 'any') {
    return !!(await this.sessions.signIn(normalizeUsername(username), password || '', where));
  }

  async signOut() { await this.sessions.signOut(); }

  /** Signs out every other device. Returns how many were signed out. */
  signOutOthers() { return this.sessions.signOutOthers(); }

  /** Signs in an account that was just created, without checking its password a second time. */
  startNewSession(id) { return this.sessions.startNewSession(id); }
}

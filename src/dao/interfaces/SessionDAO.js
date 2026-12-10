import { notImplemented } from './notImplemented.js';

/** Interface: who is signed in. Through the server this is a session cookie; browser-only, it's
    an id in localStorage. Passwords are checked here, so they never have to leave the server. */
export class SessionDAO {
  /** @returns {Promise<string|null>} the signed-in account id */
  getCurrentAccountId() { return notImplemented('SessionDAO', 'getCurrentAccountId'); }
  /** Checks the password and, if it matches, signs in.
      @param {'any'|'device'} [where] HybridDAOFactory only: 'device' checks only accounts kept on this device
      @returns {Promise<string|null>} the account id, or null when the username or password is wrong */
  signIn(username, password, where) { return notImplemented('SessionDAO', 'signIn'); }
  /** @returns {Promise<void>} */
  signOut() { return notImplemented('SessionDAO', 'signOut'); }
  /** Signs this account out on every other device. @returns {Promise<number>} how many sessions ended */
  signOutOthers() { return notImplemented('SessionDAO', 'signOutOthers'); }
  /** Right after AccountDAO.create: signs the new account in without checking its password again
      (it was just set, and checking is deliberately slow). The server already does this itself when
      it creates an account, so through the API this only confirms it.
      @returns {Promise<string>} the account id */
  startNewSession(accountId) { return notImplemented('SessionDAO', 'startNewSession'); }
}

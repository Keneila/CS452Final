import { notImplemented } from './notImplemented.js';

/**
 * @typedef {object} Account
 * @property {string} id
 * @property {'cycle'|'support'} type   'cycle' tracks their own cycle; 'support' is a close-relationship account
 * @property {string} username          signs in with this; lowercase, unique
 * @property {string} name              display name
 * @property {string} created           YYYY-MM-DD
 * @property {string|null} inviteCode   6-character code others use to request a connection
 * @property {string|null} viewing      id of the account whose cycle they're currently viewing
 * @property {string} [theme]           color theme: 'warm' (default) | 'tide' | 'midnight'
 * @property {string[]|null} [sharedSymptoms] symptoms new connections may see estimates for (null = defaults)
 * @property {'period'|'any'|null} [painTracker] hourly pain tracker: offered on period and nearby days, any day, or off (null)
 * @property {string[]} [dismissedFlags] health-check cards on Today closed with "Not now" (model/healthCheck.js keys)
 *
 * Storage also keeps a salted password hash, but DAOs never hand it out: passwords are only
 * checked by SessionDAO.signIn. Through the server API, accounts other than your own come back
 * with only { id, name, type }, and only for people you're connected to.
 */

/** Interface: stores accounts. All methods return Promises. */
export class AccountDAO {
  /** @returns {Promise<Account|null>} */
  getById(id) { return notImplemented('AccountDAO', 'getById'); }
  /** @returns {Promise<{id:string, name:string, type:string}|null>} the account that has this invite code */
  findByInviteCode(code) { return notImplemented('AccountDAO', 'findByInviteCode'); }
  /** @param {string} username already normalized @returns {Promise<boolean>} */
  usernameTaken(username) { return notImplemented('AccountDAO', 'usernameTaken'); }
  /** Creates the account and stores a salted hash of the password.
      @param {Account} account  @param {string} password  @returns {Promise<void>} */
  create(account, password) { return notImplemented('AccountDAO', 'create'); }
  /** Updates only the fields given (name, viewing, theme, inviteCode, sharedSymptoms, painTracker, dismissedFlags). @returns {Promise<void>} */
  update(id, changes) { return notImplemented('AccountDAO', 'update'); }
  /** Deletes the account and everything stored for it (answers, check-ins, habits, hourly pain, food
      preferences, reminders, connections in both directions, sign-in sessions), but only if the
      password is right. @returns {Promise<boolean>} false when the password is wrong */
  delete(id, password) { return notImplemented('AccountDAO', 'delete'); }
}

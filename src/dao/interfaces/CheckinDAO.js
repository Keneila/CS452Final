import { notImplemented } from './notImplemented.js';

/**
 * One day's check-in.
 * @typedef {object} Checkin
 * @property {'Yes'|'No'} period
 * @property {string|null} flow          'Spotting' | 'Light' | 'Medium' | 'Heavy'
 * @property {string} text               the note as typed
 * @property {{name:string, level?:string|null, mood?:boolean}[]} symptoms  what was saved
 * @property {string[]} [removed]        AI chips the person turned off
 * @property {string[]} [picked]         usual symptoms the person tapped
 * @property {number} [startHour]         about when the period started, 0-23 (optional, only on the
 *                                        first day of a period; hourly pain patterns line up on it)
 */

/** Interface: stores daily check-ins, keyed by account and day (YYYY-MM-DD). */
export class CheckinDAO {
  /** @returns {Promise<Object<string, Checkin>>} every check-in for the account, keyed by day */
  getAllForAccount(accountId) { return notImplemented('CheckinDAO', 'getAllForAccount'); }
  /** @returns {Promise<Checkin|null>} */
  get(accountId, day) { return notImplemented('CheckinDAO', 'get'); }
  /** Inserts or replaces one day. @returns {Promise<void>} */
  save(accountId, day, checkin) { return notImplemented('CheckinDAO', 'save'); }
  /** Replaces every check-in for the account (used to load sample history). @returns {Promise<void>} */
  replaceAll(accountId, checkinsByDay) { return notImplemented('CheckinDAO', 'replaceAll'); }
}

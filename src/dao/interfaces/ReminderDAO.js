import { notImplemented } from './notImplemented.js';

/** Interface: days a person asked to be reminded about a calendar event. */
export class ReminderDAO {
  /** @returns {Promise<Object<string, boolean>>} { 'YYYY-MM-DD': true } */
  getAllForAccount(accountId) { return notImplemented('ReminderDAO', 'getAllForAccount'); }
  /** Turns the reminder for a day on or off. @returns {Promise<void>} */
  set(accountId, day, on) { return notImplemented('ReminderDAO', 'set'); }
}

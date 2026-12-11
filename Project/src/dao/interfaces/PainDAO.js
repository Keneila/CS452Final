import { notImplemented } from './notImplemented.js';

/**
 * One half-hour's pain entry (see src/model/pain.js).
 * @typedef {object} PainEntry
 * @property {number} level              0 (none) to 10
 * @property {string[]} took             what they took or tried, from TRIED; may be empty
 * @property {string|null} reliever      which pain reliever, if they said
 */

/** Interface: stores hourly pain, keyed by account, day (YYYY-MM-DD) and half-hour slot ('0:00' to
    '23:30', see src/model/pain.js), or 'peak' for the day's worst pain. Different half-hours of the
    same hour are kept apart. */
export class PainDAO {
  /** @returns {Promise<Object<string, Object<string, PainEntry>>>} every day with pain logged, keyed by day then slot */
  getAllForAccount(accountId) { return notImplemented('PainDAO', 'getAllForAccount'); }
  /** @returns {Promise<Object<string, PainEntry>|null>} one day's entries by slot, or null when none were logged */
  get(accountId, day) { return notImplemented('PainDAO', 'get'); }
  /** Replaces one day's entries (the hour grid). An empty object clears the day. @returns {Promise<void>} */
  saveDay(accountId, day, slots) { return notImplemented('PainDAO', 'saveDay'); }
  /** Saves one half-hour slot ('9:30'; "Log pain now") or the day's worst ('peak'), replacing what was
      there. null clears it.
      @returns {Promise<void>} */
  saveSlot(accountId, day, slot, entry) { return notImplemented('PainDAO', 'saveSlot'); }
  /** Replaces every day for the account (sample history). @returns {Promise<void>} */
  replaceAll(accountId, byDay) { return notImplemented('PainDAO', 'replaceAll'); }
}

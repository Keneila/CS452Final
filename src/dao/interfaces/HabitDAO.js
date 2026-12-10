import { notImplemented } from './notImplemented.js';

/**
 * One day's habits survey.
 * @typedef {object} Habits
 * @property {string} food                       the food note as typed
 * @property {{name:string, cats:string[], user?:boolean}[]} items  foods found, with food groups
 * @property {string[]} foods                    all food groups eaten
 * @property {string[]} [fremoved]               foods the person removed
 * @property {string[]} meds
 * @property {string} medOther
 * @property {number|null} sleep                 hours
 * @property {'Yes'|'No'|null} ex                exercised
 * @property {number} exHrs                      hours exercised
 * @property {string[]} types                    exercise types
 */

/** Interface: stores daily habit surveys, keyed by account and day (YYYY-MM-DD). */
export class HabitDAO {
  /** @returns {Promise<Object<string, Habits>>} */
  getAllForAccount(accountId) { return notImplemented('HabitDAO', 'getAllForAccount'); }
  /** @returns {Promise<Habits|null>} */
  get(accountId, day) { return notImplemented('HabitDAO', 'get'); }
  /** @returns {Promise<void>} */
  save(accountId, day, habits) { return notImplemented('HabitDAO', 'save'); }
  /** @returns {Promise<void>} */
  replaceAll(accountId, habitsByDay) { return notImplemented('HabitDAO', 'replaceAll'); }
}

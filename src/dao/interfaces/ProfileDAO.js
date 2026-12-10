import { notImplemented } from './notImplemented.js';

/**
 * Sign-up answers for someone tracking their cycle. Support accounts have an empty profile.
 * @typedef {object} Profile
 * @property {string|null} age            e.g. '20 to 29'
 * @property {string} cycleLen            average cycle length in days ('' when unsure)
 * @property {boolean} unsure             cycle length unpredictable or not sure
 * @property {string} periodLen           period length in days ('' when unsure)
 * @property {boolean} periodUnsure
 * @property {string} lastPeriod          YYYY-MM-DD
 * @property {string|null} flow           'Light' | 'Medium' | 'Heavy' | 'It varies'
 * @property {string|null} pain           'None' | 'Mild' | 'Moderate' | 'Severe'
 * @property {string[]} symptoms          usual symptoms
 * @property {string|null} bc             birth control: 'Yes' | 'No'
 * @property {string|null} pregnancy      life stage, e.g. 'Pregnant', 'Perimenopause'
 * @property {string[]} meds
 * @property {string[]} diagnoses
 * @property {string[]} why               reasons for tracking
 * @property {string} whyOther
 * @property {boolean} cal                demo calendar connected
 */

/** Interface: stores each account's profile. */
export class ProfileDAO {
  /** @returns {Promise<Profile>} an empty object when there is none */
  get(accountId) { return notImplemented('ProfileDAO', 'get'); }
  /** Replaces the whole profile. @returns {Promise<void>} */
  save(accountId, profile) { return notImplemented('ProfileDAO', 'save'); }
}

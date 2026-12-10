/* The optional hourly pain tracker: the Profile setting and saving entries. Patterns and
   forecasts come from PredictionService.painFrom (model/prediction/PainPredictor.js).
   Entries are kept per half-hour ('9:00', '9:30'): logging again in the same half-hour replaces it,
   a different half-hour keeps both. Nobody is asked to log every half-hour; hours left empty are
   assumed to stay at the last logged level when patterns are worked out. With the tracker on "any day",
   days away from a period take one entry instead, the day's worst ('peak', see model/pain.js).
   Hourly pain is the person's own: nothing here is ever shared with close relationships. */
import { keyOf } from '../util/dates.js';
import { TRACKER_WHEN, PEAK, painEntryProblem, painDayProblem, normalizeEntry, normalizeDay, parseSlot, slotKey, slotOf } from '../model/pain.js';

export class PainService {
  constructor(f) {
    this.pain = f.getPainDAO();
    this.accounts = f.getAccountDAO();
  }

  /** The Profile setting: { on, when }. when is 'period' (period and nearby days) or 'any'. */
  settingOf(account) {
    const when = account && TRACKER_WHEN.includes(account.painTracker) ? account.painTracker : null;
    return { on: !!when, when: when || 'period' };
  }

  /** Turns the tracker on ('period' or 'any') or off (null). Turning it off keeps what was logged. */
  async setTracker(accountId, when) {
    if (when !== null && !TRACKER_WHEN.includes(when)) throw new Error('Unknown pain tracker setting: ' + when);
    await this.accounts.update(accountId, { painTracker: when });
  }

  async load(accountId) { return this.pain.getAllForAccount(accountId); }

  /** "Log pain now": saves the entry in the current half-hour of today (local time), replacing an
      entry already in that half-hour. Returns { day, slot, error }; error is '' when saved. */
  async logNow(accountId, entry, now = new Date()) {
    const day = keyOf(now), slot = slotOf(now);
    return { day, slot, error: await this.saveSlot(accountId, day, slot, entry) };
  }

  /** Saves one half-hour ('9:30', or 9 for '9:00') or the day's worst ('peak'), or clears it when
      entry is null.
      Returns '' or a message to show. */
  async saveSlot(accountId, day, slot, entry) {
    const s = slot === PEAK ? null : parseSlot(slot);
    if (slot !== PEAK && !s) return 'Times go from 0:00 to 23:30, on the hour or half-hour.';
    const key = s ? slotKey(s.hour, s.minute) : PEAK;
    if (entry === null) { await this.pain.saveSlot(accountId, day, key, null); return ''; }
    const problem = painEntryProblem(entry);
    if (problem) return problem;
    await this.pain.saveSlot(accountId, day, key, normalizeEntry(entry));
    return '';
  }

  /** Saves the hour grid for one day: { '9:00': entry, '9:30': entry, ... } ('9' means '9:00').
      Entries left out are cleared. Returns '' or a message to show. */
  async saveDay(accountId, day, slots) {
    const problem = painDayProblem(slots);
    if (problem) return problem;
    await this.pain.saveDay(accountId, day, normalizeDay(slots));
    return '';
  }
}

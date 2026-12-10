/* The optional hourly pain tracker: the 0-10 scale, what can be logged with an entry, and the
   checks the app and the server both run before saving. Patterns and forecasts are worked out in
   src/model/prediction/PainPredictor.js. Hourly pain is never shared with close relationships.

   Stored per account, per day, per half-hour slot. A slot is 'H:MM' with MM = 00 or 30:
   '9:00' = 9:00-9:29 AM, '9:30' = 9:30-9:59 AM, '23:30' = 11:30 PM to midnight.
     { 'YYYY-MM-DD': { '9:00': { level: 6, took: ['Pain reliever'], reliever: 'Ibuprofen' },
                       '9:30': { level: 4, took: [], reliever: null } } }
   Logging again in the same half-hour replaces that entry; a different half-hour keeps both.
   Nobody is asked to log every half-hour: predictions work by the hour (an hour with two entries
   uses their average), and hours with no entry are assumed to stay at the last logged level
   (see PainPredictor). Keys written as just the hour ('9') mean '9:00'.

   Daily worst: with the tracker on "any day", days away from a period ask for one number instead
   of hours, the worst pain that day. It's kept under the key 'peak' in the same day object:
     { '2026-11-20': { peak: { level: 4, took: ['Heat pad'], reliever: null } } }
   Hourly patterns ignore it (it has no time); the month view and "worst that day" use it. */

export const MAX_LEVEL = 10;

/** Words shown under the scale: 0 none, 3 mild, 6 moderate, 9 severe. */
export const ANCHORS = { 0: 'none', 3: 'mild', 6: 'moderate', 9: 'severe' };

/** Optional "What did you take or try?" choices. */
export const TRIED = ['Pain reliever', 'Heat pad', 'Rest', 'Walk or stretch', 'Other'];

/** The key for a day's worst pain (no time of day). */
export const PEAK = 'peak';

/** When the tracker is offered (Profile setting). null on the account = tracker off. */
export const TRACKER_WHEN = ['period', 'any'];

/** 'None' | 'Mild' | 'Moderate' | 'Severe' for a 0-10 level (the same words check-ins use). */
export function painWord(level) {
  return level <= 0 ? 'None' : level <= 3 ? 'Mild' : level <= 6 ? 'Moderate' : 'Severe';
}

const SLOT = /^(\d{1,2})(?::(00|30))?$/;

/** { hour, minute, index } for a slot key ('9:30' -> 9, 30, 19), or null when it isn't one.
    index counts half-hours from midnight (0-47). */
export function parseSlot(key) {
  const m = SLOT.exec(String(key));
  if (!m || String(+m[1]) !== m[1].replace(/^0(?=\d)/, '') || +m[1] > 23) return null;
  const hour = +m[1], minute = m[2] === '30' ? 30 : 0;
  return { hour, minute, index: hour * 2 + minute / 30 };
}

export function isSlot(key) { return parseSlot(key) !== null; }

/** The canonical key for an hour and minute: slotKey(9, 45) -> '9:30', slotKey(9) -> '9:00'. */
export function slotKey(hour, minute = 0) { return hour + ':' + (minute >= 30 ? '30' : '00'); }

/** The slot a moment falls in, in local time. */
export function slotOf(date = new Date()) { return slotKey(date.getHours(), date.getMinutes()); }

/** "9 AM", "noon", "12 AM" for an hour 0-24 (24 = midnight at the end of the day). */
export function hourLabel(h) {
  h = ((h % 24) + 24) % 24;
  if (h === 12) return 'noon';
  return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
}

/** "9:30 AM", "12:30 PM", "noon" for a slot key. */
export function slotLabel(key) {
  const s = parseSlot(key);
  if (!s) return '';
  if (!s.minute) return hourLabel(s.hour);
  return (s.hour % 12 || 12) + ':30 ' + (s.hour < 12 ? 'AM' : 'PM');
}

/** "8–11 AM", "11 AM–2 PM", "noon–4 PM" for the hours from..to (to is the end, not included). */
export function hoursLabel(from, to) {
  const a = hourLabel(from), b = hourLabel(to);
  const same = /[AP]M$/.test(a) && a.slice(-2) === b.slice(-2);
  return (same ? a.slice(0, -3) : a) + '–' + b;
}

/** Returns an error message for an entry that can't be saved, or ''. */
export function painEntryProblem(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return 'Missing pain entry.';
  if (!Number.isInteger(e.level) || e.level < 0 || e.level > MAX_LEVEL) return 'Pain level must be a whole number from 0 to 10.';
  if (e.took != null && !(Array.isArray(e.took) && e.took.length <= TRIED.length && e.took.every((t) => TRIED.includes(t)))) return 'Unknown choice in what you took or tried.';
  if (e.reliever != null && (typeof e.reliever !== 'string' || e.reliever.length > 100)) return 'The pain reliever name is too long.';
  return '';
}

/** Returns an error message for one day's entries ({ '9:00': entry, '9:30': entry, peak: entry }), or ''. */
export function painDayProblem(slots) {
  if (!slots || typeof slots !== 'object' || Array.isArray(slots)) return 'Missing entries.';
  const seen = new Set();
  for (const k of Object.keys(slots)) {
    if (k === PEAK) { const p = painEntryProblem(slots[k]); if (p) return p; continue; }
    const s = parseSlot(k);
    if (!s) return 'Times go from 0:00 to 23:30, on the hour or half-hour.';
    if (seen.has(s.index)) return 'Two entries for the same half-hour.';
    seen.add(s.index);
    const p = painEntryProblem(slots[k]);
    if (p) return p;
  }
  return '';
}

/** The entry as stored: level, the choices in TRIED order without repeats, and the reliever name
    only when "Pain reliever" was chosen and a name was given. */
export function normalizeEntry(e) {
  const took = TRIED.filter((t) => (e.took || []).includes(t));
  const name = took.includes('Pain reliever') && typeof e.reliever === 'string' ? e.reliever.trim() : '';
  return { level: e.level, took, reliever: name || null };
}

/** A day's entries with canonical slot keys ('9' -> '9:00'), each entry normalized. */
export function normalizeDay(slots) {
  const out = {};
  Object.keys(slots || {}).forEach((k) => {
    if (k === PEAK) { out[PEAK] = normalizeEntry(slots[k]); return; }
    const s = parseSlot(k);
    if (s) out[slotKey(s.hour, s.minute)] = normalizeEntry(slots[k]);
  });
  return out;
}

/** A day's entries grouped by hour: { 9: { level, last } } where level = the average of that
    hour's entries and last = the level of its later entry (what the next hours are assumed at). */
export function byHour(slots) {
  const out = {};
  Object.keys(slots || {}).map((k) => [parseSlot(k), slots[k]]).filter(([s]) => s).sort((a, b) => a[0].index - b[0].index)
    .forEach(([s, e]) => { const h = (out[s.hour] = out[s.hour] || { sum: 0, n: 0, last: 0 }); h.sum += e.level; h.n++; h.last = e.level; });
  Object.keys(out).forEach((h) => { const x = out[h]; out[h] = { level: Math.round(x.sum / x.n * 10) / 10, last: x.last }; });
  return out;
}

/** Highest level logged in a day (its half-hours and its daily worst), or null when nothing was logged. */
export function highestOf(slots) {
  const levels = Object.values(slots || {}).map((e) => e.level);
  return levels.length ? Math.max(...levels) : null;
}

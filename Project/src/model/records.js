/* Rules for a check-in and a habits survey that can be saved, shared by the server (its routes refuse
   anything else) and the restore from a saved copy (model/backup.js), which checks a file before
   saving any of it. */

export const FLOWS = ['Spotting', 'Light', 'Medium', 'Heavy'], LEVELS = ['Mild', 'Moderate', 'Severe'];
export const MAX_DAYS = 3660; // about ten years of check-ins in one upload or saved copy

const shortStrings = (v, n) => v == null || (Array.isArray(v) && v.length <= n && v.every((x) => typeof x === 'string' && x.length <= 100));

/** Returns an error message for a check-in that can't be saved, or ''. */
export function checkinProblem(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'Missing check-in.';
  if (c.period !== 'Yes' && c.period !== 'No') return 'Say whether you are on your period.';
  if (c.flow != null && !FLOWS.includes(c.flow)) return 'Unknown flow.';
  if (c.text != null && (typeof c.text !== 'string' || c.text.length > 5000)) return 'The note is too long.';
  if (c.symptoms != null && !(Array.isArray(c.symptoms) && c.symptoms.length <= 50)) return 'Too many symptoms.';
  for (const s of c.symptoms || []) {
    if (!s || typeof s.name !== 'string' || !s.name || s.name.length > 100) return 'Invalid symptom.';
    if (s.level != null && !LEVELS.includes(s.level)) return 'Unknown symptom level.';
  }
  if (!shortStrings(c.removed, 50) || !shortStrings(c.picked, 50)) return 'Invalid symptom list.';
  if (c.startHour != null && !(Number.isInteger(c.startHour) && c.startHour >= 0 && c.startHour <= 23)) return 'The start time must be an hour from 0 to 23.';
  return '';
}

const isList = (v, n) => v == null || (Array.isArray(v) && v.length <= n && v.every((x) => typeof x === 'string' && x.length <= 100));
const isHours = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 24;

/** Returns an error message for a habits survey that can't be saved, or ''. */
export function habitsProblem(h) {
  if (!h || typeof h !== 'object' || Array.isArray(h)) return 'Missing habits.';
  if (h.food != null && (typeof h.food !== 'string' || h.food.length > 5000)) return 'The food note is too long.';
  if (h.medOther != null && (typeof h.medOther !== 'string' || h.medOther.length > 500)) return 'The medication note is too long.';
  if (h.items != null && !(Array.isArray(h.items) && h.items.length <= 100)) return 'Too many foods.';
  for (const x of h.items || []) {
    if (!x || typeof x.name !== 'string' || !x.name || x.name.length > 100 || !isList(x.cats, 20)) return 'Invalid food.';
  }
  if (![h.foods, h.fremoved, h.meds, h.types].every((v) => isList(v, 100))) return 'Invalid list.';
  if (h.sleep != null && !isHours(h.sleep)) return 'Enter hours of sleep between 0 and 24.';
  if (h.ex != null && h.ex !== 'Yes' && h.ex !== 'No') return 'Say whether you exercised.';
  if (h.exHrs != null && !isHours(h.exHrs)) return 'Enter exercise minutes between 0 and 1440.';
  return '';
}


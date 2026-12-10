/* "YOU MIGHT FEEL": personal symptom notes for one day.

   Input:  { k (day), info (dayInfo of k), stage, profile, logs, dayInfo (function), settings }
   Output: { note: sentence or '', mine: usual sign-up symptoms expected on this day }

   Looks at past check-ins on nearby cycle days and finds the symptom logged most often there,
   then adds the person's usual symptoms that are typical for this stage. */
import { today } from '../../../util/dates.js';
import { SYMPTOM_STAGES, typicallyIn } from '../symptomPatterns.js';

export function nearbyCycleDays({ info: c, stage: st, profile, logs, dayInfo, settings: s }) {
  const t = today(), counts = {}, ever = {};
  const distance = (a, b) => { const d = Math.abs(a - b); return s.wrapAround ? Math.min(d, c.L - d) : d; };
  Object.keys(logs).forEach((d) => {
    if (d >= t) return;
    const near = distance(dayInfo(d).day, c.day) <= s.nearDays;
    (logs[d].symptoms || []).forEach((x) => { ever[x.name] = (ever[x.name] || 0) + 1; if (near) counts[x.name] = (counts[x.name] || 0) + 1; });
  });
  // Usual symptoms from sign-up: known ones follow research timing; custom ones follow the user's own logs,
  // or, until they have been logged twice, are guessed for the days around a period.
  const mine = (profile.symptoms || []).filter((x) => {
    if (SYMPTOM_STAGES[x]) return typicallyIn(x, st);
    if ((ever[x] || 0) >= 2) return !!counts[x];
    return typicallyIn(x, st);
  });
  const top = Object.keys(counts).sort((x, y) => counts[y] - counts[x])[0];
  let note = top ? 'You logged ' + top.toLowerCase() + ' around cycle day ' + c.day + ' before.' : '';
  const extra = mine.filter((x) => x !== top);
  if (extra.length) note += (note ? ' ' : '') + 'Watch for your usual ' + extra.join(', ').toLowerCase() + '.';
  return { note, mine };
}

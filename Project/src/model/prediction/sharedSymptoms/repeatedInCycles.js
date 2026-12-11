/* "MIGHT FEEL" FOR SUPPORTERS: which shared symptoms are likely on each upcoming day.

   Input:  { days (YYYY-MM-DD, today and later), dayInfo, anchorFor, logs, profile, shared (Set of
             shareable names, see model/sharing.js), groupOf (symptom name -> shareable name), stageOn,
             today, settings }
   Output: { 'YYYY-MM-DD': ['Cramps', 'Fatigue'] }  (days with nothing likely are left out)

   This runs where the check-ins are (the server), and only its output is sent to supporters, so
   the rules below decide how much a supporter could work out about individual check-ins:
     - only past check-ins are used, and only days from today on get an estimate
     - a logged symptom counts only if it was logged around that cycle day in at least
       settings.minCycles different cycles, so a single check-in never shows up
     - usual symptoms from sign-up are added for the stages research ties them to
     - only symptoms the person chose to share are considered */
import { SYMPTOM_STAGES, typicallyIn } from '../symptomPatterns.js';

export function repeatedInCycles({ days, dayInfo, anchorFor, logs, profile, shared, groupOf, stageOn, today, settings: s }) {
  const cycleDistance = (a, b, L) => { const d = Math.abs(a - b); return s.wrapAround ? Math.min(d, L - d) : d; };

  // Past check-ins: for each shared symptom, the cycle days it was logged on and which cycle that was.
  const seen = {};
  Object.keys(logs).forEach((d) => {
    if (d >= today) return;
    const info = dayInfo(d), cycle = anchorFor(d);
    (logs[d].symptoms || []).forEach((x) => {
      const name = groupOf(x);
      if (!shared.has(name)) return;
      (seen[name] = seen[name] || []).push({ day: info.day, cycle });
    });
  });

  const out = {};
  days.forEach((k) => {
    const info = dayInfo(k), stage = stageOn(k), likely = [];
    Object.keys(seen).forEach((name) => {
      const cycles = new Set(seen[name].filter((x) => cycleDistance(x.day, info.day, info.L) <= s.nearDays).map((x) => x.cycle));
      if (cycles.size >= s.minCycles) likely.push(name);
    });
    (profile.symptoms || []).forEach((name) => {
      if (shared.has(name) && SYMPTOM_STAGES[name] && typicallyIn(name, stage) && likely.indexOf(name) < 0) likely.push(name);
    });
    if (likely.length) out[k] = likely;
  });
  return out;
}

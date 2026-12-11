/* Facts read straight from someone's logs, shared by every approach. No estimating happens here. */
import { today, add, diff } from '../../util/dates.js';

/** A logged period day counts as a new period start when no period was logged in the 7 days before it. */
export function isPeriodStart(logs, d) {
  if (!logs[d] || logs[d].period !== 'Yes') return false;
  for (let j = 1; j <= 7; j++) { const x = logs[add(d, -j)]; if (x && x.period === 'Yes') return false; }
  return true;
}

/** Known period start days, oldest first: the sign-up answer plus every logged start up to today. */
export function findPeriodStarts(profile, logs) {
  const t = today(), list = [(profile && profile.lastPeriod) || t];
  Object.keys(logs).forEach((d) => { if (d <= t && isPeriodStart(logs, d) && list.indexOf(d) < 0) list.push(d); });
  return list.sort();
}

/** Days between each pair of neighboring period starts: [{ from, to, days }] */
export function cycleGaps(starts) {
  const out = [];
  for (let i = 1; i < starts.length; i++) out.push({ from: starts[i - 1], to: starts[i], days: diff(starts[i], starts[i - 1]) });
  return out;
}

/** Logged periods whose length is known: [{ start, days }].
    A period counts only when its first day is a logged start and the day after its last day was logged as "No". */
export function periodRuns(logs) {
  const out = [];
  Object.keys(logs).sort().forEach((d) => {
    if (!isPeriodStart(logs, d)) return;
    let n = 0;
    while (logs[add(d, n)] && logs[add(d, n)].period === 'Yes' && n < 15) n++;
    const after = logs[add(d, n)];
    if (after && after.period === 'No') out.push({ start: d, days: n });
  });
  return out;
}

export function average(xs) { return xs.reduce((a, b) => a + b, 0) / xs.length; }
export function median(xs) { const s = xs.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
export function standardDeviation(xs) { const m = average(xs); return Math.sqrt(average(xs.map((x) => (x - m) ** 2))); }

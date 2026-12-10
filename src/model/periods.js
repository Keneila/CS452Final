/* Logged periods, read straight from someone's check-ins (and pain log), for the report for a doctor
   (model/report.js) and the health check (model/healthCheck.js). Facts only: nothing is estimated. */
import { add, diff, today } from '../util/dates.js';
import { isPeriodStart } from './prediction/history.js';
import { highestOf } from './pain.js';

export const FLOW_ORDER = ['Spotting', 'Light', 'Medium', 'Heavy'];
/** Pain around a period is counted from this many days before it starts to this many after it ends. */
export const BEFORE = 2, AFTER = 2;
/** How many unlogged days in a row to bridge between logged period days: people skip a check-in now and then. */
const GAP = 2;

/** The period that starts on day `start`: { days (first to last logged period day), ended }.
    Unlogged days of up to GAP in a row between period days count as part of it; a day logged "No",
    or a longer gap, ends it. It has ended once a "No" follows it or more than GAP days have passed. */
export function periodSpan(logs, start, now) {
  let last = start, gap = 0;
  for (let i = 1; i <= 15; i++) {
    const d = add(start, i);
    if (d > now) break;
    const l = logs[d];
    if (l && l.period === 'Yes') { last = d; gap = 0; continue; }
    if (l && l.period === 'No') return { days: diff(last, start) + 1, ended: true };
    if (++gap > GAP) return { days: diff(last, start) + 1, ended: true };
  }
  return { days: diff(last, start) + 1, ended: diff(now, last) > GAP };
}

/**
 * Every logged period, oldest first, and the bleeding logged between periods.
 * A run of at most 2 days logged only as spotting, that has ended, counts as bleeding between
 * periods rather than a period of its own.
 * @returns {{ periods: Array<{ start, periodDays: number|null, periodSoFar, cycleDays: number|null,
 *   heaviest, heavyDays, worstPain: number|null, severeDays, symptoms: string[] }>, spotting: string[] }}
 *   periodDays is null while the period is still going on; cycleDays is null for the latest.
 */
export function loggedPeriods(logs, pain = {}, now = today()) {
  const runs = Object.keys(logs).filter((d) => d <= now && isPeriodStart(logs, d)).sort().map((start) => {
    const sp = periodSpan(logs, start, now), days = Array.from({ length: sp.days }, (_, i) => add(start, i));
    const flows = days.map((d) => logs[d] && logs[d].period === 'Yes' && logs[d].flow).filter(Boolean);
    return { start, sp, days, flows };
  });
  const isSpotting = (r) => r.sp.ended && r.sp.days <= 2 && r.flows.length > 0 && r.flows.every((f) => f === 'Spotting');
  const spotting = runs.filter(isSpotting).map((r) => r.start);
  const real = runs.filter((r) => !isSpotting(r));
  const periods = real.map((r, i) => {
    const n = r.sp.days, next = real[i + 1];
    const window = Array.from({ length: n + BEFORE + AFTER }, (_, j) => add(r.start, j - BEFORE));
    const heaviest = r.flows.length ? r.flows.reduce((a, b) => (FLOW_ORDER.indexOf(b) > FLOW_ORDER.indexOf(a) ? b : a)) : null;
    const worst = window.map((d) => highestOf(pain[d])).filter((x) => x != null);
    const syms = new Set();
    window.forEach((d) => ((logs[d] && logs[d].symptoms) || []).forEach((s) => syms.add(s.name)));
    return {
      start: r.start, periodDays: r.sp.ended ? n : null, periodSoFar: n, cycleDays: next ? diff(next.start, r.start) : null,
      heaviest, heavyDays: r.flows.filter((f) => f === 'Heavy').length,
      worstPain: worst.length ? Math.max(...worst) : null, severeDays: worst.filter((x) => x >= 7).length,
      symptoms: [...syms]
    };
  });
  return { periods, spotting };
}

/* CYCLE LENGTH: start from the answer, then move toward the logged gaps between period starts.

   Input:  { start (from startingPoint), gaps: [{ from, to, days }], settings }
   Output: { days, source: 'answers' | 'logs', cycles: number[] used, details: [{ from, to, days }] used, irregular: boolean }

   The answer counts as `start.cycleTrust` cycles. Example with trust 3, answer 28, logged 31, 32:
   (28 x 3 + 31 + 32) / 5 = 29.4 -> 29 days. The more cycles logged, the less the answer matters. */
import { clamp } from '../../../util/dates.js';
import { average, median, standardDeviation } from '../history.js';

export function blendWithLogs({ start, gaps, settings: s }) {
  const all = gaps.filter((g) => g.days >= s.shortestGap);
  // A very long gap probably hides a period that wasn't logged. Judge "long" against the person's
  // own typical gap once there are a few, otherwise against the answer.
  const usual = all.length >= 3 ? median(all.map((g) => g.days)) : start.cycleLength;
  const details = all.filter((g) => g.days <= usual * s.longGapFactor).slice(-s.recentCycles);
  const cycles = details.map((g) => g.days);
  if (!cycles.length) return { days: start.cycleLength, source: 'answers', cycles: [], details: [], irregular: false };
  const blended = (start.cycleLength * start.cycleTrust + cycles.reduce((a, b) => a + b, 0)) / (start.cycleTrust + cycles.length);
  return {
    days: clamp(Math.round(blended), s.minCycleLength, s.maxCycleLength),
    source: 'logs', cycles, details,
    irregular: cycles.length >= 3 && standardDeviation(cycles) > s.irregularDays,
    average: average(cycles)
  };
}

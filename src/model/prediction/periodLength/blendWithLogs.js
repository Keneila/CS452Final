/* PERIOD LENGTH: start from the answer, then move toward the lengths of logged periods.

   Input:  { start (from startingPoint), runs: [{ start, days }], settings }
   Output: { days, source: 'answers' | 'logs', periods: number[] used }

   Only fully logged periods count (see periodRuns in ../history.js). Same blending as cycle length. */
import { clamp } from '../../../util/dates.js';

export function blendWithLogs({ start, runs, settings: s }) {
  const periods = runs.map((r) => r.days).filter((d) => d >= s.minPeriodLength && d <= s.maxPeriodLength).slice(-s.recentCycles);
  if (!periods.length) return { days: start.periodLength, source: 'answers', periods: [] };
  const blended = (start.periodLength * start.periodTrust + periods.reduce((a, b) => a + b, 0)) / (start.periodTrust + periods.length);
  return { days: clamp(Math.round(blended), s.minPeriodLength, s.maxPeriodLength), source: 'logs', periods };
}

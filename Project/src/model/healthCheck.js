/* Health check: patterns in someone's own logs that are worth mentioning to a doctor. Shown as a list
   in Insights > Your patterns (the second card: every check, each "Typical" or "Worth mentioning"), at the top of the
   report for a doctor, and, only when the pattern has CHANGED, as one card on Today.

   "Changed" means the latest period (or cycle) is different from the ones before it. Someone whose
   periods have always been painful sees "Worth mentioning" in the list, but no card on Today. Each
   change has a key (what changed + the period it's about), so "Not now" hides it for that period.

   Thresholds are common guidance for adults, kept in one place (LIMITS). This only reads what was
   logged; it never diagnoses. Not run while predictions are paused (pregnant, menopause). */
import { add, diff, fmt, today } from '../util/dates.js';
import { loggedPeriods } from './periods.js';

export const LIMITS = {
  recent: 6,                 // periods looked at
  cycleMin: 21, cycleMax: 35, // usual cycle length range, in days
  cycleSpread: 9,            // cycles more than this many days apart from each other: irregular
  periodMax: 7,              // a period longer than this
  heavyDays: 3,              // heavy flow on this many days or more in one period
  severePain: 7,             // worst pain at or above this, out of 10
  lateDays: 7                // days past the expected start
};

const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
/** "4 to 6", or "5" when they're all the same. */
const span = (xs) => { const a = Math.min(...xs), b = Math.max(...xs); return a === b ? String(a) : a + ' to ' + b; };
/** "4 to 6 days", "1 day" */
const range = (xs, unit) => { const t = span(xs); return t + ' ' + unit + (t === '1' ? '' : 's'); };
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const short = (k) => fmt(k).replace(/^\w+, /, '');

/**
 * @returns {null | { items: Array<{ id, name, status: 'ok'|'watch'|'unknown', text,
 *   change: null | { key, title, text } }>, watch: number }}
 *   null while predictions are paused. items are in display order; change is set only when the
 *   latest period or cycle differs from the ones before it.
 */
export function healthCheck({ profile = {}, logs = {}, pain = {}, predictor = null, now = today() }) {
  if (profile.pregnancy === 'Pregnant' || profile.pregnancy === 'Menopause') return null;
  const { periods, spotting } = loggedPeriods(logs, pain, now);
  const recent = periods.slice(-LIMITS.recent), latest = recent[recent.length - 1] || null, before = recent.slice(0, -1);
  const items = [];
  const item = (id, name, status, text, change) => items.push({ id, name, status, text, change: change || null });

  // Late period: the expected start has passed by more than a week, and a check-in since then says "No".
  const L = predictor ? predictor.settings().L : null;
  if (latest && L) {
    const expected = add(latest.start, L), late = diff(now, expected);
    const saidNo = Object.keys(logs).some((d) => d > expected && d <= now && logs[d].period === 'No');
    if (late > LIMITS.lateDays && saidNo) {
      item('late', 'Late period', 'watch', 'Expected around ' + short(expected) + ', ' + plural(late, 'day') + ' ago.', {
        key: 'late:' + latest.start, title: 'Your period is ' + plural(late, 'day') + ' later than usual',
        text: 'Stress, travel, illness or a change in weight can shift a cycle now and then. If pregnancy is possible, a test can rule it out. If periods keep coming late, it\'s worth mentioning to a doctor.'
      });
    } else item('late', 'Late period', 'ok', 'Not more than ' + plural(LIMITS.lateDays, 'day') + ' late now.');
  } else item('late', 'Late period', 'unknown', 'Shows once a period is logged.');

  // Pain: severe around most periods, or rising period after period.
  const withPain = recent.filter((p) => p.worstPain != null);
  if (withPain.length >= 2) {
    const severe = withPain.filter((p) => p.worstPain >= LIMITS.severePain), last3 = withPain.slice(-3).map((p) => p.worstPain);
    const rising = last3.length === 3 && last3[0] < last3[1] && last3[1] < last3[2] && last3[2] - last3[0] >= 2;
    const lp = withPain[withPain.length - 1], earlier = withPain.slice(0, -1).map((p) => p.worstPain);
    const newSevere = lp === latest && lp.worstPain >= LIMITS.severePain && earlier.length >= 2 && earlier.every((x) => x < LIMITS.severePain);
    const change = rising && lp === latest
      ? { key: 'pain-rising:' + lp.start, title: 'Your period pain has been getting worse', text: 'Your worst pain has gone up 3 periods in a row: ' + last3.join(', then ') + ' out of 10. Pain that keeps getting worse is worth mentioning to a doctor.' }
      : newSevere ? { key: 'pain-severe:' + lp.start, title: 'Your period pain was worse than usual', text: 'Your worst pain this period was ' + lp.worstPain + ' out of 10. Before, it was usually ' + span(earlier) + '. If it keeps happening, mention it to a doctor.' }
      : null;
    if (rising) item('pain', 'Pain', 'watch', 'Your worst pain went up 3 periods in a row: ' + last3.join(', ') + ' out of 10.', change);
    else if (severe.length >= 2 || newSevere) item('pain', 'Pain', 'watch', 'Worst pain was ' + LIMITS.severePain + ' or higher around ' + severe.length + ' of your last ' + plural(withPain.length, 'period') + '.', change);
    else item('pain', 'Pain', 'ok', 'Worst pain usually ' + span(withPain.map((p) => p.worstPain)) + ' out of 10.');
  } else item('pain', 'Pain', 'unknown', withPain.length ? 'Needs pain logged around 2 periods.' : 'Turn on the pain tracker in Profile to include this.');

  // Heavy flow: heavy on several days of a period.
  const withFlow = recent.filter((p) => p.heaviest);
  if (withFlow.length >= 2) {
    const heavy = withFlow.filter((p) => p.heavyDays >= LIMITS.heavyDays), lf = withFlow[withFlow.length - 1];
    const prev = withFlow.slice(0, -1);
    const change = lf === latest && lf.heavyDays >= LIMITS.heavyDays && prev.length >= 2 && prev.every((p) => p.heavyDays < LIMITS.heavyDays)
      ? { key: 'flow-heavy:' + lf.start, title: 'Heavier flow than usual this period', text: 'You logged heavy flow on ' + plural(lf.heavyDays, 'day') + ' this period, more than before. Soaking a pad or tampon every hour, or feeling dizzy or tired, is worth checking with a doctor.' }
      : null;
    if (heavy.length) item('flow', 'Flow', 'watch', 'Heavy flow on ' + LIMITS.heavyDays + ' or more days in ' + heavy.length + ' of your last ' + plural(withFlow.length, 'period') + '.', change);
    else item('flow', 'Flow', 'ok', 'No period with heavy flow on ' + LIMITS.heavyDays + ' or more days.');
  } else item('flow', 'Flow', 'unknown', 'Needs flow logged for 2 periods.');

  // Period length: longer than 7 days (counting one still going on).
  const lengths = recent.map((p) => (p.periodDays != null ? p.periodDays : p.periodSoFar > LIMITS.periodMax ? p.periodSoFar : null)).filter((x) => x != null);
  if (lengths.length >= 2 || (latest && latest.periodSoFar > LIMITS.periodMax)) {
    const long = recent.filter((p) => (p.periodDays || p.periodSoFar) > LIMITS.periodMax);
    const ln = latest ? latest.periodDays || latest.periodSoFar : 0, prevOk = before.filter((p) => p.periodDays != null);
    const change = ln > LIMITS.periodMax && prevOk.length >= 2 && prevOk.every((p) => p.periodDays <= LIMITS.periodMax)
      ? { key: 'period-long:' + latest.start, title: latest.periodDays == null ? 'This period has lasted ' + plural(ln, 'day') : 'Your last period lasted ' + plural(ln, 'day'), text: 'Your periods usually last ' + range(prevOk.map((p) => p.periodDays), 'day') + '. Periods longer than ' + plural(LIMITS.periodMax, 'day') + ' are worth mentioning to a doctor, especially with heavy flow.' }
      : null;
    if (long.length) item('length', 'Period length', 'watch', 'Longer than ' + plural(LIMITS.periodMax, 'day') + ' in ' + long.length + ' of your last ' + plural(recent.length, 'period') + ' (' + long.map((p) => short(p.start) + ': ' + plural(p.periodDays || p.periodSoFar, 'day')).join('; ') + ').', change);
    else item('length', 'Period length', 'ok', range(lengths, 'day') + '.');
  } else item('length', 'Period length', 'unknown', 'Needs 2 periods logged from start to end.');

  // Cycle length: outside 21-35 days, or very different from one cycle to the next.
  const cyc = recent.map((p) => p.cycleDays).filter((x) => x != null);
  if (cyc.length >= 2) {
    const out = cyc.filter((x) => x < LIMITS.cycleMin || x > LIMITS.cycleMax), spread = Math.max(...cyc) - Math.min(...cyc);
    const last = cyc[cyc.length - 1], prev = cyc.slice(0, -1), lastP = recent.filter((p) => p.cycleDays != null).pop();
    const wasOk = prev.length >= 2 && prev.every((x) => x >= LIMITS.cycleMin && x <= LIMITS.cycleMax);
    const jump = prev.length >= 2 && Math.abs(last - median(prev)) > LIMITS.cycleSpread;
    const isLatest = latest && lastP && diff(latest.start, lastP.start) === last; // the cycle that just ended
    const change = isLatest && wasOk && ((last < LIMITS.cycleMin || last > LIMITS.cycleMax) || jump)
      ? { key: 'cycle:' + latest.start, title: 'Your last cycle was ' + (last < median(prev) ? 'much shorter' : 'much longer') + ' than usual', text: 'It was ' + plural(last, 'day') + '; your cycles are usually ' + range(prev, 'day') + '. One odd cycle is common. If it keeps happening, mention it to a doctor.' }
      : null;
    if (out.length || spread > LIMITS.cycleSpread) item('cycle', 'Cycle length', 'watch', range(cyc, 'day') + (out.length ? '. ' + plural(out.length, 'cycle') + ' outside the usual ' + LIMITS.cycleMin + ' to ' + LIMITS.cycleMax + ' days.' : '. That\'s more than ' + LIMITS.cycleSpread + ' days apart from cycle to cycle.'), change);
    else item('cycle', 'Cycle length', 'ok', range(cyc, 'day') + '.');
  } else item('cycle', 'Cycle length', 'unknown', 'Needs 3 periods logged.');

  // Bleeding between periods: short spotting on its own, away from a period.
  const since = recent.length ? recent[0].start : add(now, -180), between = spotting.filter((d) => d >= since);
  if (between.length) {
    const newest = between[between.length - 1], first = spotting.filter((d) => d < newest).length === 0;
    const change = first && latest && newest > latest.start
      ? { key: 'spotting:' + newest, title: 'You logged bleeding between periods', text: 'Spotting on ' + short(newest) + ', away from your period. It can happen around ovulation or after a change in birth control. If it keeps happening, mention it to a doctor.' }
      : null;
    item('between', 'Bleeding between periods', 'watch', 'Spotting on ' + between.map(short).join(', ') + '.', change);
  } else item('between', 'Bleeding between periods', 'ok', 'None logged.');

  // Worth mentioning first; then typical; then not enough logged yet.
  const rank = { watch: 0, ok: 1, unknown: 2 };
  items.sort((a, b) => rank[a.status] - rank[b.status]);
  return { items, watch: items.filter((i) => i.status === 'watch').length };
}

/** The change to show on Today: the first one not dismissed ("Not now"), or null. */
export function todayFlag(check, dismissed = []) {
  if (!check) return null;
  const order = ['late', 'length', 'flow', 'pain', 'cycle', 'between'];
  return order.map((id) => check.items.find((i) => i.id === id)).filter((i) => i && i.change && dismissed.indexOf(i.change.key) < 0).map((i) => i.change)[0] || null;
}

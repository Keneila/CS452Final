/* Hourly pain: the usual pain at each hour counted from when a period starts, learned from the
   hourly pain tracker (src/model/pain.js). Lining periods up on their start time, not their date,
   means a period that starts at 6 AM and one that starts at 9 PM are compared fairly: "3 hours in"
   means the same thing in both. PainPredictor turns this back into calendar days and clock hours
   for the screens.

   Input:  { aligned, other, settings }
     aligned   pain near a period (from settings.daysBefore days before it to settings.daysAfter days
               after it), one item per hour: [{ period, day, t, level, logged }]
                 period  the period's start day (groups entries into periods)
                 day     the calendar day (to check enough hours were logged per day)
                 t       hours from the period's start: 0 = the hour it started, -5 = 5 hours before,
                         30 = the next day, 6 hours after the start hour
                 level   that hour's level: the average of its half-hour entries, or, when nothing
                         was logged that hour, the last logged level (logged = false; PainPredictor
                         assumes pain stays where it was last logged)
     other     pain on other days ("any day" mode): [{ period, key, hour, level, logged }]
                 key = phase stage ('fol', 'ov', 'early', 'late'), hour = clock hour 0-23
     settings  PREDICTION_CONFIG.settings.pain
   Output: {
     ready, counted, needed   ready once `needed` periods count (enough hours logged on enough days;
                              assumed hours don't count toward this)
     aligned: { [t]: hour }   usual pain t hours from a period's start
     days: { [key]: { periods, hours } }   usual pain by clock hour on other days (24 items)
   }
   where each hour is { level, low, high, samples, assumed } or missing/null when unknown:
     level = average over periods, low/high = least and most, samples = periods it comes from,
     assumed = no period actually logged that hour; it comes from levels carried forward.
   Periods start at different times, so at each t a period with nothing at exactly t (not even an
   assumed level) may count its levels within settings.matchWithinHours.
   Only the most recent settings.recentPeriods periods are used, so old patterns fade out. */

const round1 = (x) => Math.round(x * 10) / 10;
const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Whether a period has enough logged: at least minDaysPerPeriod days with minHoursPerDay logged hours. */
function periodCounts(entries, s) {
  const perDay = {};
  entries.filter((e) => e.logged).forEach((e) => { (perDay[e.day] = perDay[e.day] || new Set()).add(e.t); });
  return Object.values(perDay).filter((hours) => hours.size >= s.minHoursPerDay).length >= s.minDaysPerPeriod;
}

/** Usual level at each slot from { [period]: { [slot]: { level, logged } } }, for slots from..to. */
function usualOf(perPeriod, from, to, s) {
  const out = {}, periods = Object.values(perPeriod);
  for (let x = from; x <= to; x++) {
    const vals = [];
    let present = 0, logged = 0;
    periods.forEach((p) => {
      if (p[x]) { vals.push(p[x].level); present++; if (p[x].logged) logged++; return; }
      const close = [];
      for (let d = 1; d <= s.matchWithinHours; d++) [x - d, x + d].forEach((y) => { if (p[y]) close.push(p[y].level); });
      if (close.length) vals.push(avg(close));
    });
    if (vals.length >= s.minSamples && present) out[x] = { level: round1(avg(vals)), low: round1(Math.min(...vals)), high: round1(Math.max(...vals)), samples: vals.length, assumed: !logged };
  }
  return out;
}

export function hoursSinceStart({ aligned, other, settings: s }) {
  const recent = [...new Set(aligned.concat(other).map((e) => e.period))].sort().reverse().slice(0, s.recentPeriods);
  const keep = new Set(recent);
  aligned = aligned.filter((e) => keep.has(e.period));
  other = other.filter((e) => keep.has(e.period));

  const byPeriod = {};
  aligned.forEach((e) => { (byPeriod[e.period] = byPeriod[e.period] || []).push(e); });
  const counted = Object.values(byPeriod).filter((es) => periodCounts(es, s)).length;

  // Near a period: by hours since its start.
  const perPeriod = {};
  aligned.forEach((e) => { (perPeriod[e.period] = perPeriod[e.period] || {})[e.t] = { level: e.level, logged: e.logged }; });
  const ts = aligned.map((e) => e.t);
  const near = ts.length ? usualOf(perPeriod, Math.min(...ts), Math.max(...ts), s) : {};

  // Other days: by phase and clock hour.
  const days = {};
  [...new Set(other.map((e) => e.key))].forEach((key) => {
    const mine = other.filter((e) => e.key === key), per = {};
    mine.forEach((e) => {
      const p = (per[e.period] = per[e.period] || {});
      const h = (p[e.hour] = p[e.hour] || { sum: 0, n: 0, logged: false });
      h.sum += e.level; h.n++; h.logged = h.logged || e.logged;
    });
    if (Object.keys(per).length < s.minPeriods) return;
    Object.values(per).forEach((p) => Object.keys(p).forEach((h) => { p[h] = { level: p[h].sum / p[h].n, logged: p[h].logged }; }));
    const u = usualOf(per, 0, 23, s);
    days[key] = { periods: Object.keys(per).length, hours: Array.from({ length: 24 }, (_, h) => u[h] || null) };
  });

  return { ready: counted >= s.minPeriods, counted, needed: s.minPeriods, aligned: near, days };
}

/** Peak, low and when pain eases in one day's 24 clock hours (assumed hours included: they are
    the person's own last logged level).
    Returns { peak: { from, to, level }, low: { from, to, level }, mildFrom, riseAt } (to = end hour,
    not included; mildFrom = first hour after the peak at mild or below; riseAt = first hour after
    that above mild again; any of them null when it doesn't apply). */
export function describeHours(hours, mild) {
  const known = hours.filter(Boolean).map((h) => Math.round(h.level));
  if (!known.length) return { peak: null, low: null, mildFrom: null, riseAt: null };
  const run = (test) => {
    const i = hours.findIndex((h) => h && test(Math.round(h.level)));
    let j = i;
    while (j + 1 < 24 && hours[j + 1] && test(Math.round(hours[j + 1].level))) j++;
    return { from: i, to: j + 1, level: Math.round(hours[i].level) };
  };
  const max = Math.max(...known), min = Math.min(...known), peak = run((v) => v === max), low = run((v) => v === min);
  let mildFrom = null, riseAt = null;
  if (max > mild) {
    for (let i = peak.to; i < 24; i++) if (hours[i] && Math.round(hours[i].level) <= mild) { mildFrom = i; break; }
    if (mildFrom !== null) for (let i = mildFrom; i < 24; i++) if (hours[i] && Math.round(hours[i].level) > mild) { riseAt = i; break; }
  }
  return { peak, low, mildFrom, riseAt };
}

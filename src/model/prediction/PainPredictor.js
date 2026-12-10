/* Patterns and forecasts from the optional hourly pain tracker, for the person's own view only
   (hourly pain is never shared).

   How it works:
     1. Each logged day is placed around a period (place()): days before, period days, days after,
        or a phase on other days. A CyclePredictor knows the logged and predicted period starts.
     2. Near a period, each entry becomes "t hours from the period's start", using the hour the
        period started (logged with the first day's check-in as startHour). Periods with no start
        time logged use the person's usual start time (the median of the ones they did log); with
        none logged at all, midnight, which is the same as going by date alone.
     3. Entries are kept per half-hour, but patterns work by the hour: an hour with two entries uses
        their average. Hours with nothing logged are assumed to stay at the last logged level until
        the next entry (timeline()), for up to settings.carryForwardHours and never past now. An hour
        filled in later replaces the assumption, since everything is worked out from what's stored.
     4. The approach chosen in config.js (`pain`) learns the usual pain at each t.
     5. For the screens, everything is turned back into calendar days and clock hours: a day's
        hour h is t = (days from the period's start) x 24 + h - (the hour it started).

   Built from:
     cycle    a CyclePredictor for the same person (its logs carry the start hours)
     painLog  { 'YYYY-MM-DD': { '9:00': { level, took, reliever }, '9:30': ... } }  (src/model/pain.js)
   Everything is calculated on first use and cached. Methods have no side effects. */
import { add, diff, today } from '../../util/dates.js';
import { byHour } from '../pain.js';
import { PREDICTION_CONFIG } from './config.js';
import { stageOf } from './CyclePredictor.js';
import { describeHours } from './pain/hoursSinceStart.js';

const STAGE_NAMES = { fol: 'Follicular phase', ov: 'Ovulation window', early: 'Early luteal phase', late: 'Late luteal phase' };
const NEAR = /^([bpa])(\d+)$/;

/** "Day 1", "Day before", "2 days before", "Day after", "Follicular phase"... */
export function keyLabel(key) {
  const m = NEAR.exec(key);
  if (!m) return STAGE_NAMES[key] || key;
  const n = +m[2];
  if (m[1] === 'p') return 'Day ' + n;
  if (m[1] === 'b') return n === 1 ? 'Day before' : n + ' days before';
  return n === 1 ? 'Day after' : n + ' days after';
}

export class PainPredictor {
  /** @param {import('./CyclePredictor.js').CyclePredictor} cycle */
  constructor(cycle, painLog, config) {
    this.cycle = cycle;
    this.painLog = painLog || {};
    this.config = config || PREDICTION_CONFIG;
    this.s = this.config.settings.pain;
    this._model = null;
    this._usualStart = null;
    this._timeline = null;
  }

  /** Where day k sits around a period: { key, period }, where period is the start day of the
      period it belongs to. Logged period starts win; predicted ones are used where nothing is
      logged (the future, or a period that wasn't logged). */
  place(k) {
    const c = this.cycle, s = this.s, info = c.dayInfo(k), logged = c.anchorFor(k), n = diff(k, logged);
    // Inside a logged period.
    if (n >= 0 && n < info.P) return { key: 'p' + (n + 1), period: logged };
    // Just before a logged period: this beats a predicted one (cycles that run short).
    const next = c.periodStarts().find((d) => d > k && diff(d, k) <= s.daysBefore);
    if (next) return { key: 'b' + diff(next, k), period: next };
    // Otherwise go by the estimate for this day; its cycle started info.day - 1 days ago.
    const start = add(k, 1 - info.day);
    if (info.phase === 'Period') return { key: 'p' + info.day, period: start };
    const after = info.day - info.P;
    if (after >= 1 && after <= s.daysAfter) return { key: 'a' + after, period: start };
    if (info.until <= s.daysBefore) return { key: 'b' + info.until, period: add(k, info.until) };
    return { key: stageOf(info), period: start };
  }

  keyFor(k) { return this.place(k).key; }

  /** Whether the tracker is offered on day k. when = the account's painTracker setting:
      'any' = every day; 'period' = once a period has been logged as started (a check-in that
      says "Yes"), through the usual period length and settings.daysAfter days after the last
      period day logged. Estimated periods alone don't count: nothing shows until one is logged. */
  offeredOn(k, when) {
    if (when === 'any') return true;
    if (when !== 'period') return false;
    const logs = this.cycle.logs || {}, P = this.cycle.settings().P, after = this.s.daysAfter;
    const yes = (d) => logs[d] && logs[d].period === 'Yes';
    // The last period day logged on or before k, looking back over one period plus the days after.
    let last = null;
    for (let i = 0; i <= P + after + 10 && !last; i++) if (yes(add(k, -i))) last = add(k, -i);
    if (!last) return false;
    let start = last;
    while (yes(add(start, -1))) start = add(start, -1);
    return diff(k, start) < P || diff(k, last) <= after;
  }

  /** What the tracker asks for on day k: 'hourly' (pain by the hour), 'peak' (one number, the day's
      worst) or null (not offered). Hourly on days the "period" setting offers; with "any day", every
      other day takes the day's worst instead. */
  logKindOn(k, when) {
    if (this.offeredOn(k, 'period') && (when === 'period' || when === 'any')) return 'hourly';
    return when === 'any' ? 'peak' : null;
  }

  /** The start day of the logged period that day k belongs to (k itself or earlier), or null. */
  loggedStartFor(k) {
    const logs = this.cycle.logs || {}, yes = (d) => logs[d] && logs[d].period === 'Yes';
    if (!yes(k)) return null;
    let start = k;
    while (yes(add(start, -1))) start = add(start, -1);
    return start;
  }

  /** The person's usual start time: { hour, known } where known = how many periods had a start
      time logged. hour is the median of those, or settings.defaultStartHour when there are none. */
  usualStart() {
    if (this._usualStart) return this._usualStart;
    const logs = this.cycle.logs || {};
    const hours = this.cycle.periodStarts().map((d) => logs[d] && logs[d].startHour).filter((h) => Number.isInteger(h)).sort((a, b) => a - b);
    const n = hours.length, hour = n ? (n % 2 ? hours[(n - 1) / 2] : Math.round((hours[n / 2 - 1] + hours[n / 2]) / 2)) : this.s.defaultStartHour;
    return (this._usualStart = { hour, known: n });
  }

  /** The hour the period starting on day `start` began: logged, or the usual start time. */
  startHourOf(start) {
    const log = (this.cycle.logs || {})[start];
    return log && Number.isInteger(log.startHour) ? log.startHour : this.usualStart().hour;
  }

  /** Pain hour by hour: { day: { hour: { level, logged } } } from the first entry up to now.
      Logged hours have the average of their half-hour entries. An hour with nothing logged is
      assumed to stay at the last logged level (the later half-hour's, when an hour had two) until
      the next entry, for at most settings.carryForwardHours; after that, hours are unknown again.
      now = { day, hour }: nothing is assumed after it (defaults to the current local time); what
      was logged always counts. */
  timeline(now) {
    if (this._timeline && !now) return this._timeline;
    const d0 = new Date(), end = now || { day: today(), hour: d0.getHours() }, cap = this.s.carryForwardHours;
    const days = Object.keys(this.painLog).filter((d) => Object.keys(this.painLog[d] || {}).length).sort();
    const out = {};
    const stop = days.length && days[days.length - 1] > end.day ? days[days.length - 1] : end.day;
    let last = null;
    for (let d = days[0]; days.length && d <= stop; d = add(d, 1)) {
      const hours = byHour(this.painLog[d]);
      for (let h = 0; h < 24; h++) {
        const past = d < end.day || (d === end.day && h <= end.hour);
        if (hours[h]) {
          (out[d] = out[d] || {})[h] = { level: hours[h].level, logged: true };
          last = { day: d, hour: h, level: hours[h].last };
        } else if (past && last && diff(d, last.day) * 24 + h - last.hour <= cap) {
          (out[d] = out[d] || {})[h] = { level: last.level, logged: false };
        }
      }
    }
    if (!now) this._timeline = out;
    return out;
  }

  model() {
    if (this._model) return this._model;
    const line = this.timeline(), aligned = [], other = [];
    Object.keys(line).sort().forEach((day) => {
      const where = this.place(day), hours = line[day];
      const near = NEAR.test(where.key), base = diff(day, where.period) * 24 - this.startHourOf(where.period);
      Object.keys(hours).forEach((h) => {
        const x = hours[h];
        if (near) aligned.push({ period: where.period, day, t: base + +h, level: x.level, logged: x.logged });
        else other.push({ period: where.period, key: where.key, hour: +h, level: x.level, logged: x.logged });
      });
    });
    return (this._model = this.config.pain({ aligned, other, settings: this.s }));
  }

  /** Enough periods logged to show patterns? */
  isReady() { return this.model().ready; }

  /** "Still learning" card: { counted, needed, thisPeriod: { days, hours, counts } }. thisPeriod is the
      period around today, so the screen can say whether it already counts. */
  progress() {
    const m = this.model(), s = this.s, t = today(), here = this.place(t).period;
    const days = Object.keys(this.painLog).filter((d) => d <= t && NEAR.test(this.keyFor(d)) && this.place(d).period === here);
    const hoursOf = (d) => Object.keys(byHour(this.painLog[d])).length; // hours with something logged
    const full = days.filter((d) => hoursOf(d) >= s.minHoursPerDay).length;
    return { counted: m.counted, needed: m.needed, thisPeriod: { days: days.length, hours: days.reduce((n, d) => n + hoursOf(d), 0), counts: full >= s.minDaysPerPeriod } };
  }

  /** A day's usual pain by clock hour from the pattern: 24 items, null where unknown.
      dayOffset = days from the period's start day (0 = day 1, -1 = the day before);
      startHour = the hour that period started. */
  _hoursNear(dayOffset, startHour) {
    const a = this.model().aligned;
    return Array.from({ length: 24 }, (_, h) => a[dayOffset * 24 + h - startHour] || null);
  }

  /** What the screens get for one day, or null when too little of it is known. */
  _day(key, hours, extra) {
    const known = hours.filter(Boolean);
    // Enough hours, and at least one actually logged: a day of carried-forward levels alone isn't a pattern.
    if (known.length < this.s.minKnownHours || known.every((h) => h.assumed)) return null;
    return Object.assign({ key, label: keyLabel(key), hours, periods: Math.max(...known.map((h) => h.samples)) }, describeHours(hours, this.s.mild), extra);
  }

  /** The usual pattern day by day, for a period starting at the usual start time, in order:
      [{ key, label, hours, periods, peak, low, mildFrom, riseAt }], then other phases (any-day mode).
      hours are clock hours (24 items, null where unknown). Empty until ready. */
  usualDays() {
    if (!this.isReady()) return [];
    const s = this.s, P = this.cycle.settings().P, start = this.usualStart().hour, out = [];
    for (let n = s.daysBefore; n >= 1; n--) out.push(this._day('b' + n, this._hoursNear(-n, start)));
    for (let n = 1; n <= P; n++) out.push(this._day('p' + n, this._hoursNear(n - 1, start)));
    for (let n = 1; n <= s.daysAfter; n++) out.push(this._day('a' + n, this._hoursNear(P + n - 1, start)));
    const days = this.model().days;
    ['fol', 'ov', 'early', 'late'].forEach((k) => { if (days[k]) out.push(this._day(k, days[k].hours)); });
    return out.filter(Boolean);
  }

  /** Usual pain for calendar day k (past, today or future) by clock hour, or null when there's no
      pattern for that day yet. Near a period it uses that period's logged start time, or the usual
      one when none was logged or the period hasn't started: { ..., day, period, startHour, startLogged }. */
  usualFor(k) {
    if (!this.isReady()) return null;
    const where = this.place(k);
    if (!NEAR.test(where.key)) {
      const d = this.model().days[where.key];
      return d ? this._day(where.key, d.hours, { day: k }) : null;
    }
    const log = (this.cycle.logs || {})[where.period], startLogged = !!(log && Number.isInteger(log.startHour));
    const startHour = this.startHourOf(where.period);
    return this._day(where.key, this._hoursNear(diff(k, where.period), startHour), { day: k, period: where.period, startHour, startLogged });
  }

  /** Days from `from` (default today) through the next `count` days that have a usual pattern.
      Only days with pain above mild at some hour are included unless `all` is set. */
  forecast(from, count, all) {
    from = from || today();
    count = count || this.s.forecastDays;
    const out = [];
    for (let i = 0; i < count; i++) {
      const u = this.usualFor(add(from, i));
      if (u && (all || (u.peak && u.peak.level > this.s.mild))) out.push(u);
    }
    return out;
  }

  /** The usual day with the highest peak, or null. */
  hardestDay() {
    const d = this.usualDays().filter((x) => x.peak);
    return d.length ? d.reduce((a, b) => (b.peak.level > a.peak.level ? b : a)) : null;
  }

  /** How day k's logged hours compare with its usual pattern:
      { hours, difference, verdict: 'lower' | 'usual' | 'higher' } or null (nothing to compare).
      difference = average of logged minus usual, over hours that have both (only hours actually
      logged, not assumed ones). The usual here is learned without day k itself, so the day doesn't
      pull it toward itself. */
  compareDay(k) {
    const logged = byHour(this.painLog[k]), others = Object.assign({}, this.painLog);
    delete others[k];
    const u = new PainPredictor(this.cycle, others, this.config).usualFor(k);
    if (!u) return null;
    const pairs = Object.keys(logged).filter((h) => u.hours[+h]).map((h) => logged[h].level - u.hours[+h].level);
    if (!pairs.length) return null;
    const d = Math.round(pairs.reduce((a, b) => a + b, 0) / pairs.length * 10) / 10, n = this.s.sameWithin;
    return { hours: pairs.length, difference: d, verdict: d < -n ? 'lower' : d > n ? 'higher' : 'usual' };
  }
}

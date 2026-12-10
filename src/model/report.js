/* The report for a doctor: facts from someone's own logs over the last few months, summed up the
   way a clinician asks about periods (how long, how often, how heavy, how painful, what helps).
   Only counts and averages of what was logged; no estimating beyond the cycle predictor's
   expected next start. Built by ReportPresenter; never shown to close relationships. */
import { add, today } from '../util/dates.js';
import { average } from './prediction/history.js';
import { PEAK, highestOf } from './pain.js';
import { loggedPeriods, BEFORE, AFTER } from './periods.js';

const round1 = (x) => Math.round(x * 10) / 10;

/** Everything taken or tried in a day's pain entries: names, with the pain reliever named when given. */
function triedOn(day) {
  const out = [];
  Object.values(day || {}).forEach((e) => (e.took || []).forEach((t) => out.push(t === 'Pain reliever' && e.reliever ? 'Pain reliever (' + e.reliever + ')' : t)));
  return out;
}

/**
 * @param {object} a
 * @param {object} a.profile   sign-up answers
 * @param {object} a.logs      check-ins by day
 * @param {object} a.pain      pain by day ({ slot: entry, peak: entry })
 * @param {object} a.habits    habits by day (meds)
 * @param {import('./prediction/CyclePredictor.js').CyclePredictor} a.predictor
 * @param {number} a.months    how far back to look
 * @returns {{ from, to, daysLogged, cycles, summary, pain, symptoms, meds, background }}
 */
export function buildReport({ profile = {}, logs = {}, pain = {}, habits = {}, predictor, months = 6, now = today() }) {
  const from = add(now, -Math.round(months * 30.4)), inRange = (d) => d >= from && d <= now;
  const days = Object.keys(logs).filter(inRange).sort();

  // Cycles: each logged period that started in range (model/periods.js).
  const all = loggedPeriods(logs, pain, now).periods;
  const cycles = all.filter((c) => inRange(c.start));

  const lengths = cycles.map((c) => c.cycleDays).filter((x) => x != null);
  const periods = cycles.map((c) => c.periodDays).filter((x) => x != null);
  const L = predictor ? predictor.settings().L : null, last = all.length ? all[all.length - 1].start : null;
  const summary = {
    cycles: cycles.length,
    cycleAvg: lengths.length ? round1(average(lengths)) : null, cycleMin: lengths.length ? Math.min(...lengths) : null, cycleMax: lengths.length ? Math.max(...lengths) : null, cycleCount: lengths.length,
    periodAvg: periods.length ? round1(average(periods)) : null, periodMin: periods.length ? Math.min(...periods) : null, periodMax: periods.length ? Math.max(...periods) : null,
    lastStart: last, nextExpected: last && L ? add(last, L) : null
  };

  // Pain: on period days (by day of the period) and on other days, plus what was tried.
  const painDays = Object.keys(pain).filter(inRange);
  const nearPeriod = new Set();
  cycles.forEach((c) => { for (let i = -BEFORE; i < c.periodSoFar + AFTER; i++) nearPeriod.add(add(c.start, i)); });
  const byPeriodDay = [];
  cycles.forEach((c) => {
    for (let i = 0; i < c.periodSoFar; i++) {
      const w = highestOf(pain[add(c.start, i)]);
      if (w == null) continue;
      (byPeriodDay[i] = byPeriodDay[i] || []).push(w);
    }
  });
  const other = painDays.filter((d) => !nearPeriod.has(d)).map((d) => highestOf(pain[d])).filter((x) => x != null);
  const tried = {};
  painDays.forEach((d) => triedOn(pain[d]).forEach((t) => { tried[t] = (tried[t] || 0) + 1; }));
  const painOut = painDays.length ? {
    daysLogged: painDays.length,
    hourlyDays: painDays.filter((d) => Object.keys(pain[d]).some((k) => k !== PEAK)).length,
    byPeriodDay: byPeriodDay.map((xs, i) => (xs ? { day: i + 1, avg: round1(average(xs)), max: Math.max(...xs), cycles: xs.length } : null)).filter(Boolean),
    other: other.length ? { days: other.length, avg: round1(average(other)), max: Math.max(...other), severe: other.filter((x) => x >= 7).length } : null,
    severeDays: painDays.filter((d) => (highestOf(pain[d]) || 0) >= 7).length,
    tried: Object.keys(tried).sort((a, b) => tried[b] - tried[a]).map((name) => ({ name, days: tried[name] }))
  } : null;

  // Symptoms: how many cycles each came up in (around the period), and on how many days overall.
  const symDays = {};
  days.forEach((d) => ((logs[d].symptoms) || []).forEach((s) => { symDays[s.name] = (symDays[s.name] || 0) + 1; }));
  const symptoms = Object.keys(symDays).map((name) => ({ name, days: symDays[name], cycles: cycles.filter((c) => c.symptoms.indexOf(name) > -1).length }))
    .sort((a, b) => b.cycles - a.cycles || b.days - a.days);

  // Medicines logged with daily habits.
  const medDays = {};
  Object.keys(habits).filter(inRange).forEach((d) => ((habits[d] && habits[d].meds) || []).filter((m) => m && m !== 'None').forEach((m) => { medDays[m] = (medDays[m] || 0) + 1; }));
  const meds = Object.keys(medDays).sort((a, b) => medDays[b] - medDays[a]).map((name) => ({ name, days: medDays[name] }));

  return {
    from, to: now, daysLogged: days.length, cycles, summary, pain: painOut, symptoms, meds,
    background: { age: profile.age || null, bc: profile.bc || null, stage: profile.pregnancy || null, diagnoses: profile.diagnoses || [], meds: profile.meds || [], usualPain: profile.pain || null, usualFlow: profile.flow || null }
  };
}

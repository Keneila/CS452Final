/* The habit log (#/report/habits): sleep, exercise and medicines, with symptoms and pain alongside,
   day by day and week by week. Goes with the food and symptom log (model/foodReport.js). Facts from
   someone's own logs only; the patterns shown with it come from prediction/habits/compareDays.js.
   Built by ReportPresenter; never shown to close relationships. */
import { add, parse, today } from '../util/dates.js';
import { highestOf } from './pain.js';

const round1 = (x) => Math.round(x * 10) / 10;

/** Medicines taken on one day's habits ('None' left out, the typed "other" added). */
export function medsOn(h) {
  if (!h) return [];
  return (h.meds || []).filter((m) => m && m !== 'None').concat(h.medOther && h.medOther.trim() ? [h.medOther.trim()] : []);
}

/** Exercise on one day: { did: true|false|null, minutes, types }. null = not answered. */
export function exerciseOn(h) {
  if (!h || (h.ex !== 'Yes' && h.ex !== 'No')) return { did: null, minutes: null, types: [] };
  return { did: h.ex === 'Yes', minutes: h.ex === 'Yes' && h.exHrs ? Math.round(h.exHrs * 60) : null, types: h.ex === 'Yes' ? (h.types || []).slice() : [] };
}

/**
 * @param {object} a
 * @param {object} a.logs      check-ins by day
 * @param {object} a.habits    habits by day
 * @param {object} a.pain      pain tracker by day (optional)
 * @param {import('./prediction/CyclePredictor.js').CyclePredictor} [a.predictor]  for the cycle day
 * @param {number} a.months    how far back to look
 * @param {number} [a.goodSleep]  hours that count as a full night (settings.habits.goodSleepHours)
 * @returns {{ from, to,
 *   days: Array<{ k, period, flow, cycleDay, sleep, exercise: { did, minutes, types }, meds, symptoms, pain }>,
 *   weeks: Array<{ from, to, nights, sleepAvg, goodNights, exLogged, exDays, exMinutes, medDays, symptomDays, painAvg }>,
 *   sleep: { nights, avg, min, max, good }, exercise: { logged, days, minutes, types: Array<{ name, days }> },
 *   meds: Array<{ name, days }>, counts: { habits, symptoms, pain } }}
 *   days are oldest first, only days with something logged. weeks start on Monday, oldest first.
 */
export function buildHabitReport({ logs = {}, habits = {}, pain = {}, predictor = null, months = 1, goodSleep = 8, now = today() }) {
  const from = add(now, -Math.round(months * 30.4) + 1);
  const days = [];
  for (let k = from; k <= now; k = add(k, 1)) {
    const l = logs[k], h = habits[k], worst = highestOf(pain[k]);
    const sleep = h && h.sleep != null && h.sleep !== '' ? +h.sleep : null, exercise = exerciseOn(h), meds = medsOn(h);
    const symptoms = l ? (l.symptoms || []).map((x) => ({ name: x.name, level: x.level || null })) : [];
    if (sleep == null && exercise.did == null && !meds.length && !symptoms.length && worst == null) continue;
    const info = predictor ? predictor.dayInfo(k) : null;
    days.push({ k, period: !!(l && l.period === 'Yes'), flow: l && l.period === 'Yes' ? l.flow || null : null, cycleDay: info ? info.day : null, sleep, exercise, meds, symptoms, pain: worst });
  }

  // Week by week, Monday to Sunday.
  const monday = (k) => add(k, -((parse(k).getDay() + 6) % 7));
  const weeks = [];
  days.forEach((d) => {
    const start = monday(d.k);
    let w = weeks[weeks.length - 1];
    if (!w || w.from !== start) weeks.push((w = { from: start, to: add(start, 6), list: [] }));
    w.list.push(d);
  });
  const summary = (list) => {
    const nights = list.filter((d) => d.sleep != null).map((d) => d.sleep), ex = list.filter((d) => d.exercise.did != null), active = ex.filter((d) => d.exercise.did);
    const pains = list.map((d) => d.pain).filter((x) => x != null);
    return {
      nights: nights.length, sleepAvg: nights.length ? round1(nights.reduce((a, b) => a + b, 0) / nights.length) : null, goodNights: nights.filter((x) => x >= goodSleep).length,
      exLogged: ex.length, exDays: active.length, exMinutes: active.reduce((a, d) => a + (d.exercise.minutes || 0), 0),
      medDays: list.filter((d) => d.meds.length).length, symptomDays: list.filter((d) => d.symptoms.length).length,
      painAvg: pains.length ? round1(pains.reduce((a, b) => a + b, 0) / pains.length) : null
    };
  };

  const nights = days.filter((d) => d.sleep != null).map((d) => d.sleep), all = summary(days);
  const types = {}, meds = {};
  days.forEach((d) => { d.exercise.types.forEach((t) => { types[t] = (types[t] || 0) + 1; }); d.meds.forEach((m) => { meds[m] = (meds[m] || 0) + 1; }); });
  const ranked = (c) => Object.keys(c).map((name) => ({ name, days: c[name] })).sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));
  return {
    from, to: now, days,
    weeks: weeks.map((w) => Object.assign({ from: w.from, to: w.to }, summary(w.list))),
    sleep: { nights: nights.length, avg: all.sleepAvg, min: nights.length ? Math.min(...nights) : null, max: nights.length ? Math.max(...nights) : null, good: all.goodNights },
    exercise: { logged: all.exLogged, days: all.exDays, minutes: all.exMinutes, types: ranked(types) },
    meds: ranked(meds),
    counts: { habits: days.filter((d) => d.sleep != null || d.exercise.did != null || d.meds.length).length, symptoms: all.symptomDays, pain: days.filter((d) => d.pain != null).length }
  };
}

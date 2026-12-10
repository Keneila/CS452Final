/* The food and symptom log (#/report/food): what someone ate, what they felt and their pain, day by
   day, plus counts. Facts from their own logs only; the patterns shown with it
   come from the habit predictions (prediction/habits/compareDays.js). Built by ReportPresenter;
   never shown to close relationships. */
import { add, today } from '../util/dates.js';
import { highestOf } from './pain.js';

/** The foods in one day's habits: the named items, or the typed note when nothing was picked out. */
export function foodsOn(h) {
  if (!h) return [];
  const items = (h.items || []).map((x) => x.name.trim()).filter(Boolean);
  return items.length ? items : h.food && h.food.trim() ? [h.food.trim()] : [];
}

/** Adds one to counts[name] for each name, and returns the counts sorted most first: [{ name, days }]. */
function ranked(counts) {
  return Object.keys(counts).map((name) => ({ name, days: counts[name] })).sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));
}

/**
 * @param {object} a
 * @param {object} a.logs     check-ins by day
 * @param {object} a.habits   habits by day (food, sleep, exercise)
 * @param {object} a.pain     pain tracker by day (optional)
 * @param {import('./prediction/CyclePredictor.js').CyclePredictor} [a.predictor]  for the cycle day
 * @param {number} a.months   how far back to look
 * @returns {{ from, to, days: Array<{ k, period, cycleDay, foods, sleep, exercise, symptoms, pain, note }>,
 *   counts: { food, symptoms, pain, any }, foods: Array<{ name, days }>, symptoms: Array<{ name, days }>,
 *   painAvg: number|null, painMax: number|null }}
 *   days are oldest first, only days with something logged.
 */
export function buildFoodReport({ logs = {}, habits = {}, pain = {}, predictor = null, months = 1, now = today() }) {
  const from = add(now, -Math.round(months * 30.4) + 1);
  const days = [], foodCount = {}, symCount = {}, painLevels = [];
  for (let k = from; k <= now; k = add(k, 1)) {
    const l = logs[k], h = habits[k], worst = highestOf(pain[k]);
    const foods = foodsOn(h), symptoms = l ? (l.symptoms || []).map((x) => ({ name: x.name, level: x.level || null })) : [];
    if (!foods.length && !symptoms.length && worst == null && !l && !h) continue;
    foods.forEach((n) => { const key = n.toLowerCase(); foodCount[key] = (foodCount[key] || 0) + 1; });
    symptoms.forEach((x) => { symCount[x.name] = (symCount[x.name] || 0) + 1; });
    if (worst != null) painLevels.push(worst);
    const info = predictor ? predictor.dayInfo(k) : null;
    days.push({
      k, period: !!(l && l.period === 'Yes'), flow: l && l.period === 'Yes' ? l.flow || null : null,
      cycleDay: info ? info.day : null,
      foods, sleep: h && h.sleep != null ? +h.sleep : null,
      exercise: h ? (h.ex === 'Yes' ? (h.exHrs ? Math.round(h.exHrs * 60) : true) : h.ex === 'No' ? false : null) : null,
      symptoms, pain: worst, note: l && l.text ? l.text.trim() : ''
    });
  }

  return {
    from, to: now, days,
    counts: { food: days.filter((d) => d.foods.length).length, symptoms: days.filter((d) => d.symptoms.length).length, pain: painLevels.length, any: days.length },
    foods: ranked(foodCount), symptoms: ranked(symCount),
    painAvg: painLevels.length ? Math.round(painLevels.reduce((a, b) => a + b, 0) / painLevels.length * 10) / 10 : null,
    painMax: painLevels.length ? Math.max(...painLevels) : null
  };
}

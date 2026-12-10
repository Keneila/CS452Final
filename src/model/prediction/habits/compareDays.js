/* HABIT PATTERNS: compare days with and without a habit, and how often each symptom showed up.

   Input:  { logs (check-ins by day), habits (habit surveys by day), pain (pain tracker by day, optional),
             stageOn (day -> stage), settings }
   Output: patterns, strongest first:
     [{ feature, group: 'sleep' | 'move' | 'eat' | 'meds', after: 'nights with 8+ hours of sleep',
        window: 'day' (the day before) | 'week' (any of the past windowDays days),
        kind: 'habit' | 'group' (food group) | 'item' (a specific food), item, foodGroup,
        symptom, stages (where this symptom shows up for this person),
        nOn, sOn, nOff, sOff   days with the habit / of those with the symptom; same without the habit
        rateOn, rateOff, likely (likelyDifference), effect: 'helps' | 'hurts', score (ranking),
        label: short name ('8+ hours of sleep', 'Chips'), timing: 'The night before' | 'The day before' | 'Over the past 7 days' }]

   For every check-in day, we look back at what came before it, both the day before
   (settings.habits.lagDays) and the past week (settings.habits.week):
   - Sleep: last night's hours; over the week, 8+ hours on most nights, steady sleep, and total hours.
   - Exercise: the day before; over the week, how many days and how many minutes in total.
   - Food: food groups (visible and hidden) and specific foods, the day before and over the week.
   - Medications (off by default): the day before.
   Ranking: by the likely difference (likelyDifference below): the gap between how often a symptom
   showed up with and without the habit, minus its margin of error. Patterns whose likely difference
   isn't above settings.habits.minLikely are left out. Day-before patterns get a small bonus
   (settings.habits.dayBeforeBonus).
   Pain from the pain tracker is studied like one more symptom (settings.habits.pain): on each day with
   pain logged, was the worst of it at or above the level? Its symptom name is settings.habits.pain.name.

   Example: on 9 days after 8+ hours of sleep, headaches showed up on 2; on 10 days after less sleep,
   on 6. 22% vs 60% is a 38-point difference, over the 25-point minimum, so "sleep helps headaches".

   To avoid blaming a habit for a phase (cramps happen on period days whatever you eat), a symptom is
   only compared on days in the stages where this person has logged it. This finds patterns, not causes. */
import { add } from '../../../util/dates.js';
import { highestOf } from '../../pain.js';
import { average, standardDeviation } from '../history.js';
import { FOOD_GROUPS, INSIGHT_GROUPS, insightGroupsOfFood } from '../../ai/foodReader.js';

/** How each food group reads in a sentence ("days with ..."). */
const FOOD_WORDS = {
  'Salty or fried': 'salty or fried food', 'Nuts and seeds': 'nuts or seeds', 'Spicy': 'spicy food',
  'Iron-rich': 'iron-rich foods', 'Calcium-rich': 'calcium-rich foods', 'Magnesium-rich': 'magnesium-rich foods',
  'Ginger and herbal teas': 'ginger or herbal tea'
};
const foodWord = (g) => FOOD_WORDS[g] || g.toLowerCase();
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);

function hasFood(h) { return !!(h && (h.food || '').trim()); }
/** Lowercase names of the specific foods in one habits survey. */
function foodsEaten(h) { return (h.items || []).map((x) => x.name.trim().toLowerCase()).filter(Boolean); }

/** Sleep, exercise and medication features from the survey the day before. */
function dayFeatures(h, s, meds) {
  const out = [], f = (feature, group, after, label, timing, on) => ({ feature, base: feature, kind: 'habit', window: 'day', group, after, label, timing, on });
  if (s.use.sleep && h.sleep != null) out.push(f('sleep', 'sleep', 'nights with ' + s.goodSleepHours + '+ hours of sleep', s.goodSleepHours + '+ hours of sleep', 'The night before', h.sleep >= s.goodSleepHours));
  if (s.use.exercise && (h.ex === 'Yes' || h.ex === 'No')) out.push(f('exercise', 'move', 'days you exercised', 'Exercise', 'The day before', h.ex === 'Yes'));
  if (s.use.medications) meds.forEach((m) => out.push(f('med:' + m, 'meds', 'days you took ' + m.toLowerCase(), cap(m), 'The day before', (h.meds || []).indexOf(m) > -1 || h.medOther === m)));
  return out;
}

/** The surveys from the past week before a check-in day (only days that were logged). */
function pastWeek(habits, outDay, s) {
  const out = [];
  for (let i = 1; i <= s.week.windowDays; i++) { const h = habits[add(outDay, -i)]; if (h) out.push(h); }
  return out;
}

/** Sleep and exercise over the past week: the pattern (most nights, steady, how many days) and the totals. */
function weekFeatures(week, s) {
  const out = [], span = 'the past ' + s.week.windowDays + ' days', timing = 'Over ' + span;
  const f = (feature, base, group, after, label, on) => ({ feature, base, kind: 'habit', window: 'week', group, after, label, timing, on });
  if (s.use.sleep && s.sleep.weekly) {
    const hrs = week.filter((h) => h.sleep != null).map((h) => +h.sleep);
    if (hrs.length >= s.week.minLoggedDays) {
      const good = hrs.filter((x) => x >= s.goodSleepHours).length;
      out.push(f('sleep@week', 'sleep', 'sleep', s.goodSleepHours + '+ hours of sleep on most nights in ' + span, s.goodSleepHours + '+ hours on most nights', good / hrs.length >= s.sleep.mostNightsShare));
      out.push(f('sleepSteady@week', 'sleepSteady', 'sleep', 'a steady amount of sleep each night in ' + span, 'Steady sleep', standardDeviation(hrs) <= s.sleep.steadyWithinHours));
      // Nights that weren't logged count as the average of the logged ones.
      out.push(f('sleepTotal@week', 'sleepTotal', 'sleep', s.sleep.weeklyHours + '+ hours of sleep in total over ' + span, s.sleep.weeklyHours + '+ hours of sleep a week', average(hrs) * s.week.windowDays >= s.sleep.weeklyHours));
    }
  }
  if (s.use.exercise && s.exercise.weekly) {
    const ex = week.filter((h) => h.ex === 'Yes' || h.ex === 'No');
    if (ex.length >= s.week.minLoggedDays) {
      const active = ex.filter((h) => h.ex === 'Yes');
      const minutes = active.reduce((a, h) => a + (+h.exHrs || 0) * 60, 0);
      out.push(f('exercise@week', 'exercise', 'move', 'exercising on ' + s.exercise.activeDays + '+ days in ' + span, 'Exercise on ' + s.exercise.activeDays + '+ days', active.length >= s.exercise.activeDays));
      out.push(f('exerciseTotal@week', 'exerciseTotal', 'move', s.exercise.weeklyMinutes + '+ minutes of exercise in total over ' + span, s.exercise.weeklyMinutes + '+ minutes of exercise a week', minutes >= s.exercise.weeklyMinutes));
    }
  }
  return out;
}

/** Hidden groups (iron-rich, red meat...) for one day's foods, worked out from the food names. */
const hiddenCache = new WeakMap();
function hiddenGroups(h) {
  if (!hiddenCache.has(h)) { const g = new Set(); foodsEaten(h).forEach((n) => insightGroupsOfFood(n).forEach((x) => g.add(x))); hiddenCache.set(h, g); }
  return hiddenCache.get(h);
}

/** Food features for one check-in day: each food group (visible and hidden) and specific food,
    the day before and over the past week. */
function foodFeatures(habits, outDay, s, items, weekDays) {
  const f = s.food, out = [];
  const group = (g, hidden) => ({ key: 'group:' + g, kind: 'group', hidden, foodGroup: g, item: null, word: foodWord(g), has: hidden ? (h) => hiddenGroups(h).has(g) : (h) => (h.foods || []).indexOf(g) > -1 });
  const foods = FOOD_GROUPS.map((g) => group(g, false))
    .concat(f.hiddenGroups ? INSIGHT_GROUPS.map((g) => group(g, true)) : [])
    .concat(f.specificFoods ? items.map((n) => ({ key: 'item:' + n, kind: 'item', hidden: false, foodGroup: null, item: n, word: n, has: (h) => foodsEaten(h).indexOf(n) > -1 })) : []);
  const make = (x, window, after, on) => ({ feature: x.key + '@' + window, base: x.key, kind: x.kind, hidden: x.hidden, foodGroup: x.foodGroup, item: x.item, word: x.word, window, group: 'eat', after, label: cap(x.word), timing: window === 'day' ? 'The day before' : 'Over the past ' + s.week.windowDays + ' days', on });

  const before = habits[add(outDay, -s.lagDays)];
  if (hasFood(before)) foods.forEach((x) => out.push(make(x, 'day', 'days with ' + x.word, x.has(before))));

  const week = weekDays.filter(hasFood);
  if (week.length >= s.week.minLoggedDays) foods.forEach((x) => out.push(make(x, 'week', 'having ' + x.word + ' in the past ' + s.week.windowDays + ' days', week.some(x.has))));
  return out;
}

/**
 * The smallest gap between two rates that the data reasonably supports: the gap minus its margin of
 * error. Uses the Agresti-Caffo adjustment (one extra day with and one without the symptom on each
 * side), so 0 of 4 vs 4 of 4 isn't treated as certain.
 * @returns {number} between -1 and 1; above 0 means a real difference is likely
 */
export function likelyDifference(sOn, nOn, sOff, nOff, z = 1.96) {
  const a = (sOn + 1) / (nOn + 2), b = (sOff + 1) / (nOff + 2);
  const se = Math.sqrt(a * (1 - a) / (nOn + 2) + b * (1 - b) / (nOff + 2));
  return Math.abs(sOn / nOn - sOff / nOff) - z * se;
}

export function compareDays({ logs, habits, pain = {}, stageOn, settings }) {
  const s = settings.habits, f = s.food, P = s.pain || { use: false };

  // What happened on each day: the symptoms logged, plus pain when it was logged (worst of the day).
  const days = {};
  Object.keys(logs).forEach((d) => { days[d] = new Set((logs[d].symptoms || []).map((x) => x.name)); });
  const painDays = new Set();
  if (P.use) Object.keys(pain).forEach((d) => {
    const worst = highestOf(pain[d]);
    if (worst == null) return;
    painDays.add(d);
    if (!days[d]) days[d] = new Set();
    if (worst >= P.level) days[d].add(P.name);
  });

  // Symptoms worth studying, and the stages each one shows up in.
  const sym = {};
  Object.keys(days).forEach((d) => days[d].forEach((name) => {
    const e = (sym[name] = sym[name] || { count: 0, stages: new Set() });
    e.count++; e.stages.add(stageOn(d));
  }));
  const studied = Object.keys(sym).filter((n) => sym[n].count >= s.minSymptomDays);
  if (!studied.length) return [];

  // Medications taken, and specific foods eaten often enough to compare (with the groups each belongs to).
  const meds = new Set(), itemDays = {}, itemGroups = {};
  Object.values(habits).forEach((h) => {
    (h.meds || []).forEach((m) => { if (m !== 'None') meds.add(m); });
    if (h.medOther) meds.add(h.medOther);
    (h.items || []).forEach((x) => {
      const n = x.name.trim().toLowerCase();
      itemDays[n] = (itemDays[n] || 0) + 1;
      (itemGroups[n] = itemGroups[n] || new Set());
      (x.cats || []).forEach((g) => itemGroups[n].add(g));
      insightGroupsOfFood(n).forEach((g) => itemGroups[n].add(g));
    });
  });
  const items = Object.keys(itemDays).filter((n) => itemDays[n] >= f.minItemDays);

  // Tally every check-in day against what came before it.
  const tally = {};
  Object.keys(days).forEach((outDay) => {
    const stage = stageOn(outDay), had = days[outDay];
    const prev = habits[add(outDay, -s.lagDays)];
    const week = pastWeek(habits, outDay, s);
    const feats = (prev ? dayFeatures(prev, s, meds) : []).concat(weekFeatures(week, s), s.use.food ? foodFeatures(habits, outDay, s, items, week) : []);
    if (!feats.length) return;
    studied.forEach((name) => {
      if (!sym[name].stages.has(stage)) return;
      // Pain is only known on days it was logged; symptoms only on days with a check-in.
      if (name === P.name ? !painDays.has(outDay) : !logs[outDay]) return;
      feats.forEach((x) => {
        const key = x.feature + '|' + name;
        if (!tally[key]) { const { on, ...rest } = x; tally[key] = Object.assign(rest, { symptom: name, nOn: 0, sOn: 0, nOff: 0, sOff: 0 }); }
        const t = tally[key];
        if (x.on) { t.nOn++; if (had.has(name)) t.sOn++; } else { t.nOff++; if (had.has(name)) t.sOff++; }
      });
    });
  });

  const found = Object.values(tally)
    .filter((t) => t.nOn >= s.minDays && t.nOff >= s.minDays)
    .map((t) => Object.assign(t, { rateOn: t.sOn / t.nOn, rateOff: t.sOff / t.nOff, stages: Array.from(sym[t.symptom].stages) }))
    .map((t) => Object.assign(t, { likely: likelyDifference(t.sOn, t.nOn, t.sOff, t.nOff, s.confidence) }))
    .filter((t) => t.likely > s.minLikely)
    .map((t) => Object.assign(t, { effect: t.rateOn < t.rateOff ? 'helps' : 'hurts', score: t.likely + (t.window === 'day' ? s.dayBeforeBonus : 0) }))
    // Specific foods are only reported for the effects listed (by default: when symptoms spike after them).
    .filter((t) => t.kind !== 'item' || f.specificFoodEffects.indexOf(t.effect) > -1)
    .sort((a, b) => b.score - a.score);

  // Keep one window per habit and symptom, e.g. "8+ hours last night" vs "8+ hours most nights this week"
  // (the higher score; the day before wins close calls).
  const seen = new Set();
  const oneWindow = found.filter((t) => { const k = t.base + '|' + t.symptom; if (seen.has(k)) return false; seen.add(k); return true; });

  // Groups overlap a lot (spinach is a vegetable AND iron-, calcium- and magnesium-rich), so several groups can
  // show the exact same numbers. Keep one and list the others in `same`. Hidden groups win because they
  // match the app's tips ("iron-rich foods" is more useful than "vegetables").
  const merged = [];
  oneWindow.forEach((t) => {
    if (t.kind !== 'group') { merged.push(t); return; }
    t.same = [];
    const i = merged.findIndex((x) => x.kind === 'group' && x.symptom === t.symptom && x.window === t.window && x.nOn === t.nOn && x.sOn === t.sOn && x.nOff === t.nOff && x.sOff === t.sOff);
    if (i < 0) merged.push(t);
    else if (t.hidden && !merged[i].hidden) { t.same = [merged[i].word].concat(merged[i].same); merged[i] = t; }
    else merged[i].same.push(t.word);
  });

  // Drop a food-group pattern when a specific food in that group shows the same effect at least as strongly
  // ("chocolate -> headaches" says more than "sweets -> headaches").
  return merged.filter((t) => t.kind !== 'group' || !merged.some((x) =>
    x.kind === 'item' && x.symptom === t.symptom && x.effect === t.effect && itemGroups[x.item] && itemGroups[x.item].has(t.foodGroup) &&
    Math.abs(x.rateOn - x.rateOff) >= Math.abs(t.rateOn - t.rateOff)));
}

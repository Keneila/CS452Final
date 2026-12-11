import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CyclePredictor, stageOf } from '../src/model/prediction/CyclePredictor.js';
import { PREDICTION_CONFIG, APPROACHES } from '../src/model/prediction/config.js';
import { answerRules } from '../src/model/prediction/startingPoint/answerRules.js';
import { periodRuns } from '../src/model/prediction/history.js';
import { likelyDifference } from '../src/model/prediction/habits/compareDays.js';
import { today, add } from '../src/util/dates.js';

const T = today(), S = PREDICTION_CONFIG.settings;
const profile = (over) => Object.assign({ cycleLen: '28', periodLen: '5', lastPeriod: T, symptoms: [] }, over);
/** Config with some approaches swapped. */
const withConfig = (over) => Object.assign({}, PREDICTION_CONFIG, over);
/** Logs with a 5-day period starting on each given day (and "No" days around it). */
function periods(startDays, len = 5) {
  const logs = {};
  startDays.forEach((s) => {
    logs[add(s, -1)] = { period: 'No', symptoms: [] };
    for (let i = 0; i < len; i++) logs[add(s, i)] = { period: 'Yes', symptoms: [] };
    logs[add(s, len)] = { period: 'No', symptoms: [] };
  });
  return logs;
}

test('starting point uses the answers, with defaults when unsure', () => {
  assert.equal(answerRules(profile(), S).cycleLength, 28);
  assert.equal(answerRules(profile({ cycleLen: '99' }), S).cycleLength, 60);
  const unsure = answerRules(profile({ unsure: true, periodUnsure: true }), S);
  assert.deepEqual([unsure.cycleLength, unsure.periodLength, unsure.cycleTrust, unsure.rough], [28, 5, 1, true]);
  assert.equal(answerRules(profile({ diagnoses: ['PCOS'] }), S).rough, true);
  assert.equal(answerRules(profile({ age: 'Under 20' }), S).cycleTrust, 2);
});

test('cycle day and phases follow the last period start', () => {
  const p = new CyclePredictor(profile(), {});
  assert.equal(p.dayInfo(T).day, 1);
  assert.equal(p.dayInfo(T).phase, 'Period');
  assert.equal(p.dayInfo(add(T, 5)).phase, 'Follicular');
  assert.equal(p.dayInfo(add(T, 13)).phase, 'Ovulation window');
  assert.equal(p.dayInfo(add(T, 20)).phase, 'Luteal');
  assert.equal(p.dayInfo(add(T, 28)).day, 1, 'wraps to a new cycle');
  assert.equal(p.dayInfo(add(T, 10)).until, 18);
});

test('logged periods teach the cycle length, blended with the answer', () => {
  // Answer says 28; three logged cycles of 32 days. (28 x 3 + 32 x 3) / 6 = 30.
  const starts = [add(T, -96), add(T, -64), add(T, -32), T];
  const p = new CyclePredictor(profile({ lastPeriod: starts[0] }), periods(starts));
  assert.equal(p.settings().L, 30);
  assert.deepEqual(p.learned().cycle.cycles, [32, 32, 32]);
  assert.equal(p.dayInfo(T).day, 1, 'still anchored on the latest start');
});

test('swapping in answersOnly brings back the original behavior', () => {
  const starts = [add(T, -96), add(T, -64), add(T, -32), T];
  const cfg = withConfig({ cycleLength: APPROACHES.cycleLength.answersOnly, periodLength: APPROACHES.periodLength.answersOnly });
  assert.deepEqual(new CyclePredictor(profile({ lastPeriod: starts[0] }), periods(starts, 7), {}, cfg).settings(), { L: 28, P: 5 });
});

test('a missed period log does not stretch the learned length', () => {
  // 28-day cycles, but one period wasn't logged, leaving a 56-day gap that should be ignored.
  const starts = [add(T, -112), add(T, -84), add(T, -28), T];
  const p = new CyclePredictor(profile({ lastPeriod: starts[0] }), periods(starts));
  assert.deepEqual(p.learned().cycle.cycles, [28, 28]);
  assert.equal(p.settings().L, 28);
});

test('period length is learned from fully logged periods', () => {
  const starts = [add(T, -60), add(T, -30)];
  assert.deepEqual(periodRuns(periods(starts, 7)).map((r) => r.days), [7, 7]);
  const p = new CyclePredictor(profile({ lastPeriod: starts[0], periodLen: '4' }), periods(starts, 7));
  assert.equal(p.settings().P, 5, '(4 x 3 + 7 + 7) / 5 = 5.2 -> 5');
});

test('irregular logged cycles make estimates rough', () => {
  // Gaps of 20, 36, 22 and 40 days: none looks like a missed period, but they vary by about 9 days.
  const starts = [add(T, -118), add(T, -98), add(T, -62), add(T, -40), T];
  const p = new CyclePredictor(profile({ lastPeriod: starts[0] }), periods(starts));
  assert.equal(p.isUncertain(), true);
  assert.equal(new CyclePredictor(profile(), {}).isUncertain(), false);
});

test('stages split the period and the luteal phase', () => {
  const p = new CyclePredictor(profile(), {});
  assert.equal(stageOf(p.dayInfo(T)), 'p1');
  assert.equal(stageOf(p.dayInfo(add(T, 3))), 'p2');
  assert.equal(p.stageOn(add(T, 17)), 'early');
  assert.equal(p.stageOn(add(T, 25)), 'late');
});

test('pregnancy pauses predictions; perimenopause makes them uncertain', () => {
  assert.equal(new CyclePredictor(profile({ pregnancy: 'Pregnant' }), {}).isPaused(), true);
  assert.equal(new CyclePredictor(profile({ pregnancy: 'Perimenopause' }), {}).isUncertain(), true);
});

test('symptom outlook mentions past logs and usual symptoms', () => {
  const logs = { [add(T, -28)]: { period: 'Yes', symptoms: [{ name: 'Cramps', level: 'Severe' }] } };
  const p = new CyclePredictor(profile({ lastPeriod: add(T, -28), symptoms: ['Cramps', 'Headache'] }), logs);
  const o = p.symptomOutlook(T);
  assert.equal(o.stage, 'p1');
  assert.match(o.note, /You logged cramps around cycle day 1 before/);
  assert.match(o.note, /Watch for your usual headache/);
});

const food = (...items) => ({ food: items.map((x) => x[0]).join(' and '), items: items.map((x) => ({ name: x[0], cats: x[1] })), foods: Array.from(new Set(items.flatMap((x) => x[1]))), meds: [] });

test('a specific food that spikes symptoms the day before is found, not just its group', () => {
  // Late-cycle days: sweets every day, but headaches only follow chocolate (not candy).
  const logs = {}, habits = {};
  for (let c = 0; c < 4; c++) {
    const lp = add(T, -28 * (c + 1));
    for (let d = 20; d < 27; d++) {
      const day = add(lp, d), choc = d % 2 === 0;
      habits[day] = choc ? food(['Chocolate', ['Sweets']], ['Water', ['Water']]) : food(['Candy', ['Sweets']], ['Water', ['Water']]);
      logs[add(day, 1)] = { period: 'No', symptoms: choc ? [{ name: 'Headache', level: 'Mild' }] : [] };
    }
  }
  const pats = new CyclePredictor(profile({ lastPeriod: add(T, -112) }), logs, habits).habitPatterns();
  const top = pats[0];
  assert.deepEqual([top.item, top.window, top.effect, top.symptom], ['chocolate', 'day', 'hurts', 'Headache']);
  assert.equal(pats.some((p) => p.item === 'candy'), false, 'specific foods only reported when symptoms spike');
  assert.equal(pats.some((p) => p.foodGroup === 'Sweets'), false, 'sweets every day: no group pattern');
});

test('food from earlier in the week counts, and its group is folded into the specific food', () => {
  // Salad every day; in every other cycle, pizza on cycle day 18 and headaches on days 22-25.
  const logs = {}, habits = {};
  for (let c = 0; c < 4; c++) {
    const lp = add(T, -28 * (c + 1)), pizza = c % 2 === 0;
    for (let d = 14; d < 26; d++) habits[add(lp, d)] = d === 17 && pizza ? food(['Pizza', ['Salty or fried', 'Grains']], ['Salad', ['Vegetables']]) : food(['Salad', ['Vegetables']]);
    for (let d = 21; d < 25; d++) logs[add(lp, d)] = { period: 'No', symptoms: pizza ? [{ name: 'Headache', level: 'Mild' }] : [] };
  }
  const pats = new CyclePredictor(profile({ lastPeriod: add(T, -112) }), logs, habits).habitPatterns();
  const pizza = pats.filter((p) => p.item === 'pizza');
  assert.equal(pizza.length, 1);
  assert.equal(pizza[0].window, 'week');
  assert.match(pizza[0].after, /having pizza in the past 7 days/);
  assert.equal(pats.some((p) => p.kind === 'group'), false, 'pizza explains it better than salty or fried food / grains');
});

test('hidden groups show up in patterns, merged with groups that match the same days', () => {
  // Late-cycle days alternate spinach and pasta; cramps only follow pasta days.
  const logs = {}, habits = {};
  for (let c = 0; c < 4; c++) {
    const lp = add(T, -28 * (c + 1));
    for (let d = 20; d < 27; d++) {
      const day = add(lp, d), greens = d % 2 === 0;
      habits[day] = greens ? food(['Spinach', ['Vegetables']]) : food(['Pasta', ['Grains']]);
      logs[add(day, 1)] = { period: 'No', symptoms: greens ? [] : [{ name: 'Cramps', level: 'Mild' }] };
    }
  }
  const pats = new CyclePredictor(profile({ lastPeriod: add(T, -112) }), logs, habits).habitPatterns();
  const helps = pats.filter((p) => p.effect === 'helps');
  assert.equal(helps.length, 1, 'vegetables, iron-rich and magnesium-rich are one pattern');
  assert.equal(helps[0].foodGroup, 'Iron-rich');
  assert.deepEqual(helps[0].same, ['vegetables', 'magnesium-rich foods']);
  assert.equal(pats.filter((p) => p.effect === 'hurts')[0].item, 'pasta', 'the specific food replaces grains and refined grains');
});

test('pain from the pain tracker is compared like a symptom, only on days it was logged', () => {
  // Period days of 4 cycles: chips the day before every other day; worst pain 7 after chips, 2 otherwise.
  // Days 3-4 of each period have chips but no pain logged: not counted as pain-free.
  const logs = {}, habits = {}, pain = {};
  for (let c = 0; c < 4; c++) {
    const lp = add(T, -28 * (c + 1));
    for (let d = -1; d < 5; d++) {
      const day = add(lp, d), chips = d % 2 !== 0;
      habits[day] = chips ? food(['Chips', ['Salty or fried']], ['Water', ['Water']]) : food(['Water', ['Water']]);
      if (d + 1 < 3) pain[add(day, 1)] = { '9:00': { level: chips ? 7 : 2, took: [] }, '14:00': { level: 1, took: [] } };
    }
  }
  const pats = new CyclePredictor(profile({ lastPeriod: add(T, -112) }), logs, habits, undefined, pain).habitPatterns();
  const chips = pats.find((p) => p.item === 'chips' && p.window === 'day');
  assert.equal(chips.symptom, S.habits.pain.name);
  assert.equal(chips.effect, 'hurts');
  assert.deepEqual([chips.sOn, chips.nOn, chips.sOff, chips.nOff], [8, 8, 0, 4], 'worst of the day counts; days without pain logged are left out');
  assert.equal(new CyclePredictor(profile({ lastPeriod: add(T, -112) }), logs, habits).habitPatterns().length, 0, 'no pain log: nothing to compare');
});

test('patterns are ranked by the likely difference, so small samples rank lower or drop out', () => {
  const big = likelyDifference(1, 8, 14, 15), small = likelyDifference(1, 6, 6, 7);
  assert.ok(big > small, '1 of 8 vs 14 of 15 is surer than 1 of 6 vs 6 of 7');
  assert.ok(likelyDifference(3, 13, 2, 4) < 0, 'one day either way could erase this gap');
  assert.ok(likelyDifference(0, 4, 4, 4) < 1, 'never fully certain');
  assert.ok(likelyDifference(10, 40, 30, 40) > likelyDifference(1, 4, 3, 4), 'same gap, more days: surer');
});

/** Four cycles of late-cycle days; in "good" cycles the whole week looks different from "bad" ones. */
function weeks(habitFor) {
  const logs = {}, habits = {};
  for (let c = 0; c < 4; c++) {
    const lp = add(T, -28 * (c + 1)), good = c % 2 === 0;
    for (let d = 14; d < 27; d++) habits[add(lp, d)] = habitFor(good, d);
    for (let d = 21; d < 28; d++) logs[add(lp, d)] = { period: 'No', symptoms: good ? [] : [{ name: 'Headache', level: 'Mild' }] };
  }
  return new CyclePredictor(profile({ lastPeriod: add(T, -112) }), logs, habits).habitPatterns();
}

test('sleep over the past week: most nights, steadiness and the weekly total', () => {
  // Good weeks: 8.5 hours every night. Bad weeks: 4 and 9 hours alternating, so last night alone is misleading.
  const pats = weeks((good, d) => ({ sleep: good ? 8.5 : d % 2 ? 4 : 9, ex: null, food: '', meds: [] }));
  const byFeature = (f) => pats.filter((p) => p.feature === f)[0];
  assert.equal(byFeature('sleepSteady@week').effect, 'helps');
  assert.equal(byFeature('sleepTotal@week').effect, 'helps');
  assert.match(byFeature('sleepTotal@week').after, /56\+ hours of sleep in total over the past 7 days/);
  assert.equal(pats.filter((p) => p.base === 'sleep').length, 1, 'last night vs most nights: only the stronger one is kept');
});

test('exercise over the past week: active days and total minutes', () => {
  // Good weeks: 30 minutes every day. Bad weeks: one 60-minute workout on day 20.
  const pats = weeks((good, d) => ({ sleep: null, ex: good || d === 20 ? 'Yes' : 'No', exHrs: good ? 0.5 : d === 20 ? 1 : 0, food: '', meds: [] }));
  const total = pats.filter((p) => p.feature === 'exerciseTotal@week')[0];
  assert.equal(total.effect, 'helps');
  assert.match(total.after, /150\+ minutes of exercise in total over the past 7 days/);
  assert.equal(pats.filter((p) => p.base === 'exercise').length, 1);
});

test('habit patterns find a habit linked to fewer symptoms, in the right stages', () => {
  // Late-luteal days for 4 cycles: headaches follow short sleep, not long sleep.
  const logs = {}, habits = {};
  for (let c = 0; c < 4; c++) {
    const lp = add(T, -28 * (c + 1));
    for (let d = 20; d < 27; d++) {
      const day = add(lp, d), slept = d % 2 === 0 ? 9 : 5;
      habits[day] = { sleep: slept, ex: 'No', food: '', foods: [], meds: [] };
      logs[add(day, 1)] = { period: 'No', symptoms: slept < 8 ? [{ name: 'Headache', level: 'Mild' }] : [] };
    }
  }
  const p = new CyclePredictor(profile({ lastPeriod: add(T, -28 * 4) }), logs, habits);
  const sleep = p.habitPatterns().filter((x) => x.feature === 'sleep')[0];
  assert.equal(sleep.effect, 'helps');
  assert.equal(sleep.symptom, 'Headache');
  assert.ok(p.habitTip('late', 'sleep'), 'shown for the late stage');
  assert.equal(p.habitTip('fol', 'sleep'), null, 'not shown where headaches never happen');
  assert.deepEqual(new CyclePredictor(profile(), logs, habits, withConfig({ habits: APPROACHES.habits.none })).habitPatterns(), []);
});

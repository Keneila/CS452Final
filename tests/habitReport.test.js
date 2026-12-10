/* Habit log (model/habitReport.js): sleep, exercise and medicines by day and by week. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHabitReport, medsOn, exerciseOn } from '../src/model/habitReport.js';

const NOW = '2026-12-04'; // a Friday

test('days, weeks and totals', () => {
  const habits = {
    '2026-11-29': { sleep: 6, ex: 'No', meds: ['None'] },                                                          // Sunday
    '2026-11-30': { sleep: 8.5, ex: 'Yes', exHrs: 0.5, types: ['Aerobic'], meds: ['Ibuprofen'] },                    // Monday
    '2026-12-01': { sleep: 7, ex: 'Yes', exHrs: 1, types: ['Strength', 'Aerobic'], meds: [], medOther: 'Iron' },
    '2026-12-02': { food: 'Toast', items: [{ name: 'Toast' }] }                                                    // food only: not a habit day
  };
  const logs = { '2026-12-03': { period: 'Yes', flow: 'Heavy', symptoms: [{ name: 'Cramps', level: 'Severe' }] } };
  const pain = { '2026-12-03': { '10:00': { level: 6, took: [] } } };
  const r = buildHabitReport({ logs, habits, pain, months: 1, now: NOW });
  assert.deepEqual(r.days.map((d) => d.k), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-03']);
  assert.deepEqual(r.sleep, { nights: 3, avg: 7.2, min: 6, max: 8.5, good: 1 });
  assert.deepEqual(r.exercise, { logged: 3, days: 2, minutes: 90, types: [{ name: 'Aerobic', days: 2 }, { name: 'Strength', days: 1 }] });
  assert.deepEqual(r.meds, [{ name: 'Ibuprofen', days: 1 }, { name: 'Iron', days: 1 }]);
  assert.deepEqual(r.counts, { habits: 3, symptoms: 1, pain: 1 });
  assert.deepEqual(r.weeks.map((w) => [w.from, w.nights, w.sleepAvg, w.exDays, w.exMinutes, w.symptomDays, w.painAvg]), [
    ['2026-11-23', 1, 6, 0, 0, 0, null],
    ['2026-11-30', 2, 7.8, 2, 90, 1, 6]
  ], 'weeks run Monday to Sunday');
});

test('medicines and exercise for one day', () => {
  assert.deepEqual(medsOn({ meds: ['None'], medOther: '' }), []);
  assert.deepEqual(medsOn({ meds: ['Ibuprofen'], medOther: ' Iron ' }), ['Ibuprofen', 'Iron']);
  assert.deepEqual(exerciseOn({ ex: 'Yes', exHrs: 0.75, types: ['Balance'] }), { did: true, minutes: 45, types: ['Balance'] });
  assert.deepEqual(exerciseOn({ ex: 'No', types: ['Balance'] }), { did: false, minutes: null, types: [] });
  assert.deepEqual(exerciseOn({}), { did: null, minutes: null, types: [] });
});

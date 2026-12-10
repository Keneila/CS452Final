/* Food and symptom log (model/foodReport.js): days and counts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFoodReport, foodsOn } from '../src/model/foodReport.js';

const NOW = '2026-12-04';

test('every logged day, with food, symptoms and the worst pain', () => {
  const habits = {
    '2026-12-01': { food: 'Chips and soda', items: [{ name: 'Chips', cats: [] }, { name: 'Soda', cats: [] }], sleep: 7, ex: 'Yes', exHrs: 0.5 },
    '2026-12-02': { food: 'leftover pasta', items: [], ex: 'No' }
  };
  const logs = {
    '2026-12-02': { period: 'Yes', flow: 'Heavy', text: 'Rough day', symptoms: [{ name: 'Cramps', level: 'Severe' }, { name: 'Bloating', level: null }] },
    '2026-12-03': { period: 'Yes', flow: 'Medium', symptoms: [{ name: 'Cramps', level: 'Mild' }] }
  };
  const pain = { '2026-12-02': { '9:00': { level: 7, took: [] }, '15:30': { level: 3, took: [] } }, '2026-12-04': { peak: { level: 2, took: [] } } };
  const r = buildFoodReport({ logs, habits, pain, months: 1, now: NOW });
  assert.deepEqual(r.days.map((d) => d.k), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  const d2 = r.days[1];
  assert.deepEqual(d2.foods, ['leftover pasta'], 'the typed note when no foods were picked out');
  assert.deepEqual([d2.period, d2.flow, d2.pain, d2.note, d2.exercise], [true, 'Heavy', 7, 'Rough day', false]);
  assert.equal(r.days[0].exercise, 30);
  assert.deepEqual(r.counts, { food: 2, symptoms: 2, pain: 2, any: 4 });
  assert.deepEqual(r.symptoms[0], { name: 'Cramps', days: 2 });
  assert.equal(r.painMax, 7);
  assert.equal(r.painAvg, 4.5);
});

test('foodsOn: named items first, then the note, else nothing', () => {
  assert.deepEqual(foodsOn({ items: [{ name: ' Rice ' }], food: 'rice bowl' }), ['Rice']);
  assert.deepEqual(foodsOn({ items: [], food: '' }), []);
  assert.deepEqual(foodsOn(undefined), []);
});

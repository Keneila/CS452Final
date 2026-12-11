/* Insights > What seems to help and Worth watching: one entry per food or habit, every symptom it lines up with. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchList, helpList } from '../src/presenter/InsightsPresenter.js';

const chips = (symptom, window, sOn, nOn, sOff, nOff) => ({ base: 'item:chips', group: 'eat', window, word: 'chips', label: 'Chips', symptom, sOn, nOn, sOff, nOff });

test('the same food with several symptoms is one entry', () => {
  const w = watchList([
    chips('Cramps', 'day', 6, 10, 2, 12),
    { base: 'sleep', group: 'sleep', window: 'day', after: 'nights with 8+ hours of sleep', label: '8+ hours of sleep', symptom: 'Fatigue', sOn: 5, nOn: 9, sOff: 2, nOff: 11 },
    chips('Bloating', 'week', 5, 10, 1, 12),
    chips('Cramps', 'week', 4, 10, 2, 12)
  ]);
  assert.equal(w.length, 2);
  assert.equal(w[0].label, 'Chips');
  assert.equal(w[0].tag, '2 symptoms');
  assert.equal(w[0].text, 'Cramps and bloating showed up more often after you had chips the day before:');
  assert.deepEqual(w[0].details, [
    'Cramps: 6 of 10 days after, only 2 of 12 days without.',
    'Bloating: 5 of 10 days when you\'d had chips in the past week, only 1 of 12 days without.'
  ], 'cramps keeps its stronger, day-before numbers');
  assert.equal(w[1].tag, 'Fatigue');
  assert.deepEqual(w[1].details, []);
  assert.equal(w[1].text, 'You had fatigue on 5 of 9 days after nights with 8+ hours of sleep, but only 2 of 11 days without it.');
});

test('what seems to help: one card per food, bars for each symptom', () => {
  const fruit = (symptom, window, timing, sOn, nOn, sOff, nOff) => ({ base: 'group:Fruit', group: 'eat', window, timing, label: 'Fruit', symptom, stages: ['fol'], sOn, nOn, sOff, nOff });
  const h = helpList([fruit('Cramps', 'week', 'Over the past 7 days', 1, 8, 14, 15), fruit('Mood swings', 'week', 'Over the past 7 days', 1, 7, 11, 12), fruit('Cramps', 'day', 'The day before', 1, 5, 6, 9)]);
  assert.equal(h.length, 1);
  assert.equal(h[0].summary, 'Cramps and mood swings showed up less often.');
  assert.match(h[0].context, /^Over the past 7 days · /);
  assert.deepEqual(h[0].rows.map((r) => [r.symptom, r.on.s, r.on.n, r.off.s, r.off.n]), [['Cramps', 1, 8, 14, 15], ['Mood swings', 1, 7, 11, 12]]);
  const one = helpList([fruit('Cramps', 'day', 'The day before', 1, 5, 6, 9)]);
  assert.equal(one[0].rows[0].symptom, null, 'one symptom: no extra heading');
});

test('habits rank by their strongest pattern, plus a little for each extra symptom', () => {
  const x = (base, symptom, score) => ({ base, group: 'eat', window: 'day', word: base, label: base, symptom, score, sOn: 3, nOn: 5, sOff: 1, nOff: 5 });
  const list = [x('soda', 'Cramps', 0.30), x('chips', 'Cramps', 0.28), x('chips', 'Bloating', 0.10)];
  assert.deepEqual(watchList(list).map((w) => w.label), ['soda', 'chips'], 'no bonus: strongest first');
  assert.deepEqual(watchList(list, 0.05).map((w) => w.label), ['chips', 'soda'], '0.28 + 0.05 for a second symptom beats 0.30');
});

/* Health check (model/healthCheck.js): every check, and which changes show a card on Today. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthCheck, todayFlag } from '../src/model/healthCheck.js';
import { CyclePredictor } from '../src/model/prediction/CyclePredictor.js';
import { today, add } from '../src/util/dates.js';

const T = today();

/** Logs periods: each [daysAgo, length, opts] with opts { heavy: days of heavy flow, pain: worst, ended }. */
function history(list) {
  const logs = {}, pain = {};
  list.forEach(([ago, n, o = {}]) => {
    const s = add(T, -ago);
    for (let d = 0; d < n; d++) logs[add(s, d)] = { period: 'Yes', flow: d < (o.heavy || 0) ? 'Heavy' : 'Medium', symptoms: [] };
    if (o.ended !== false) logs[add(s, n)] = { period: 'No', symptoms: [] };
    if (o.pain != null) pain[s] = { '9:00': { level: o.pain, took: [] } };
  });
  return { logs, pain };
}
const run = (h, profile = {}) => {
  const p = Object.assign({ lastPeriod: add(T, -200), cycleLen: 28, periodLen: 5 }, profile);
  return healthCheck({ profile: p, logs: h.logs, pain: h.pain, predictor: new CyclePredictor(p, h.logs, {}) });
};
const byId = (hc, id) => hc.items.find((i) => i.id === id);

test('painful from the start: worth mentioning, but no card on Today', () => {
  const hc = run(history([[86, 5, { pain: 8 }], [58, 5, { pain: 8 }], [30, 5, { pain: 9 }], [2, 3, { pain: 8, ended: false }]]));
  assert.equal(byId(hc, 'pain').status, 'watch');
  assert.match(byId(hc, 'pain').text, /7 or higher around 4 of your last 4 periods/);
  assert.equal(byId(hc, 'pain').change, null);
  assert.equal(todayFlag(hc), null);
});

test('pain worse than before this period: a card on Today', () => {
  const hc = run(history([[86, 5, { pain: 4 }], [58, 5, { pain: 5 }], [30, 5, { pain: 4 }], [2, 3, { pain: 8, ended: false }]]));
  const f = todayFlag(hc);
  assert.equal(f.key, 'pain-severe:' + add(T, -2));
  assert.equal(f.title, 'Your period pain was worse than usual');
  assert.match(f.text, /was 8 out of 10\. Before, it was usually 4 to 5/);
  assert.equal(todayFlag(hc, [f.key]), null, '"Not now" hides it for this period');
});

test('pain rising 3 periods in a row', () => {
  const hc = run(history([[58, 5, { pain: 4 }], [30, 5, { pain: 5 }], [2, 3, { pain: 7, ended: false }]]));
  assert.equal(byId(hc, 'pain').status, 'watch');
  assert.equal(todayFlag(hc).key, 'pain-rising:' + add(T, -2));
});

test('a late period, after a check-in that says no period', () => {
  const h = history([[96, 5], [68, 5], [40, 5]]);
  h.logs[add(T, -1)] = { period: 'No', symptoms: [] };
  const hc = run(h);
  assert.equal(byId(hc, 'late').status, 'watch');
  assert.match(todayFlag(hc).title, /^Your period is \d+ days later than usual$/);
  delete h.logs[add(T, -1)];
  assert.equal(byId(run(h), 'late').status, 'ok', 'not without a check-in saying so: they may just not have logged it');
});

test('a period going on longer than usual', () => {
  const hc = run(history([[66, 5], [38, 4], [9, 10, { ended: false }]]));
  const f = todayFlag(hc);
  assert.equal(f.key, 'period-long:' + add(T, -9));
  assert.equal(f.title, 'This period has lasted 10 days');
  assert.match(f.text, /usually last 4 to 5 days/);
});

test('heavier flow than before', () => {
  const hc = run(history([[86, 5, { heavy: 1 }], [58, 5, { heavy: 1 }], [30, 5, { heavy: 4 }]]));
  assert.equal(byId(hc, 'flow').status, 'watch');
  assert.equal(byId(hc, 'flow').change.key, 'flow-heavy:' + add(T, -30));
  const always = run(history([[86, 5, { heavy: 3 }], [58, 5, { heavy: 3 }], [30, 5, { heavy: 4 }]]));
  assert.equal(byId(always, 'flow').status, 'watch');
  assert.equal(byId(always, 'flow').change, null, 'always heavy: no card');
});

test('a cycle much longer than the ones before', () => {
  const hc = run(history([[129, 5], [101, 5], [73, 5], [45, 5], [2, 3, { ended: false }]]));
  const c = byId(hc, 'cycle');
  assert.equal(c.status, 'watch');
  assert.match(c.text, /^28 to 43 days\. 1 cycle outside the usual 21 to 35 days\./);
  assert.equal(c.change.title, 'Your last cycle was much longer than usual');
});

test('spotting between periods is not counted as a period', () => {
  const h = history([[58, 5], [30, 5]]);
  h.logs[add(T, -15)] = { period: 'Yes', flow: 'Spotting', symptoms: [] };
  h.logs[add(T, -14)] = { period: 'No', symptoms: [] };
  const hc = run(h);
  assert.equal(byId(hc, 'between').status, 'watch');
  assert.equal(byId(hc, 'between').change.key, 'spotting:' + add(T, -15));
  assert.equal(byId(hc, 'cycle').status, 'unknown', 'still one cycle: the spotting did not start a new one');
});

test('typical logs: nothing worth mentioning; paused: no check at all', () => {
  const hc = run(history([[86, 5, { pain: 4 }], [58, 5, { pain: 5 }], [30, 4, { pain: 4 }], [2, 3, { pain: 5, ended: false }]]));
  assert.equal(hc.watch, 0);
  assert.equal(todayFlag(hc), null);
  assert.deepEqual(hc.items.map((i) => i.status), ['ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
  assert.equal(run(history([[30, 5]]), { pregnancy: 'Pregnant' }), null);
});

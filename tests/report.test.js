/* The report for a doctor: model/report.js from logs, and ReportPresenter's view model. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport } from '../src/model/report.js';
import { CyclePredictor } from '../src/model/prediction/CyclePredictor.js';
import { today, add } from '../src/util/dates.js';

const T = today();

/** Three periods 28 days apart (5, 5 and 4 days), each followed by a "No" day, plus a current one. */
function sample() {
  const logs = {}, pain = {};
  const starts = [add(T, -86), add(T, -58), add(T, -30), add(T, -2)];
  starts.forEach((s, i) => {
    const n = i === 2 ? 4 : 5;
    for (let d = 0; d < (i === 3 ? 3 : n); d++) logs[add(s, d)] = { period: 'Yes', flow: d === 1 ? 'Heavy' : 'Medium', symptoms: d < 2 ? [{ name: 'Cramps' }] : [] };
    if (i < 3) logs[add(s, n)] = { period: 'No', flow: null, symptoms: [{ name: 'Fatigue' }] };
    pain[s] = { '9:00': { level: 8, took: ['Pain reliever'], reliever: 'Ibuprofen' }, '14:00': { level: 5, took: [] } };
    pain[add(s, 1)] = { '10:00': { level: 6, took: ['Heat pad'] } };
  });
  pain[add(T, -15)] = { peak: { level: 3, took: [] } };
  pain[add(T, -12)] = { peak: { level: 7, took: [] } };
  return { logs, pain };
}

test('report: cycles, lengths, flow and pain from the logs', () => {
  const { logs, pain } = sample();
  const profile = { lastPeriod: add(T, -86), cycleLen: 28, periodLen: 5, age: '24', bc: 'None', diagnoses: ['Endometriosis'], meds: [] };
  const r = buildReport({ profile, logs, pain, habits: { [add(T, -3)]: { meds: ['Ibuprofen'] } }, predictor: new CyclePredictor(profile, logs, {}), months: 6 });

  assert.equal(r.cycles.length, 4);
  assert.deepEqual(r.cycles.map((c) => c.cycleDays), [28, 28, 28, null], 'the current cycle has no length yet');
  assert.deepEqual(r.cycles.map((c) => c.periodDays), [5, 5, 4, null], 'a period still going on has no length yet');
  assert.equal(r.cycles[3].periodSoFar, 3);
  assert.equal(r.summary.cycleAvg, 28);
  assert.deepEqual([r.summary.periodMin, r.summary.periodMax], [4, 5]);
  assert.equal(r.cycles[0].heaviest, 'Heavy');
  assert.equal(r.cycles[0].worstPain, 8);
  assert.equal(r.summary.lastStart, add(T, -2));

  assert.deepEqual(r.pain.byPeriodDay.slice(0, 2).map((d) => [d.day, d.avg, d.max, d.cycles]), [[1, 8, 8, 4], [2, 6, 6, 4]]);
  assert.deepEqual(r.pain.other, { days: 2, avg: 5, max: 7, severe: 1 }, 'days away from a period are kept apart');
  assert.equal(r.pain.severeDays, 5, '4 period first days at 8, and one other day at 7');
  assert.deepEqual(r.pain.tried.map((t) => t.name), ['Pain reliever (Ibuprofen)', 'Heat pad']);

  assert.deepEqual(r.symptoms.map((s) => [s.name, s.cycles]), [['Cramps', 4], ['Fatigue', 3]]);
  assert.deepEqual(r.meds, [{ name: 'Ibuprofen', days: 1 }]);
  assert.deepEqual(r.background.diagnoses, ['Endometriosis']);
});

test('report: the time range leaves out older periods; no pain logged means no pain section', () => {
  const { logs } = sample();
  const r = buildReport({ profile: {}, logs, pain: {}, habits: {}, predictor: null, months: 1 });
  assert.equal(r.cycles.length, 2, 'only periods that started in the last month');
  assert.equal(r.pain, null);
  assert.equal(r.summary.nextExpected, null, 'no expected date without a predictor');
});

test('report presenter: what the page shows', async () => {
  const { ReportPresenter } = await import('../src/presenter/ReportPresenter.js');
  const { logs, pain } = sample();
  const profile = { lastPeriod: add(T, -86), cycleLen: 28, periodLen: 5 };
  const me = { type: 'cycle', name: 'Maya', profile, logs, pain, habits: {} };
  const app = { ui: {} };
  const rp = new ReportPresenter(app);
  const vm = rp.model({ me, predictor: new CyclePredictor(profile, logs, {}) });
  assert.equal(vm.glance[0][1], 'About 28 days');
  assert.equal(vm.cycles[0].cycle, 'Current', 'newest first');
  assert.equal(vm.cycles[0].period, '3+ d');
  assert.equal(vm.pain.byDay[0].avg, '8/10');
  const html = rp.present({ me, predictor: new CyclePredictor(profile, logs, {}) });
  assert.match(html, /Menstrual health summary/);
  assert.match(html, /Print or save as PDF/);
  assert.match(html, /not a diagnosis/);
  assert.equal(rp.model({ me: { type: 'support' } }).none, 'Reports are for accounts that track a cycle.');
});

test('report: a skipped check-in in the middle of a period does not cut it short', () => {
  const s = add(T, -40), logs = {};
  [0, 1, 3, 4].forEach((d) => { logs[add(s, d)] = { period: 'Yes', flow: 'Medium', symptoms: [] }; });
  logs[add(s, 9)] = { period: 'No', symptoms: [] };
  const r = buildReport({ profile: {}, logs, pain: {}, habits: {}, predictor: null, months: 3 });
  assert.equal(r.cycles[0].periodDays, 5, 'day 3 was not logged but is between period days');
  logs[add(s, 2)] = { period: 'No', symptoms: [] };
  assert.equal(buildReport({ profile: {}, logs, pain: {}, habits: {}, predictor: null, months: 3 }).cycles[0].periodDays, 2, 'a day logged "No" ends it');
});

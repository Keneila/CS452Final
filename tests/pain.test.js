/* Hourly pain tracker: the scale and checks (model/pain.js), the patterns and forecasts
   (PainPredictor, pain/hoursSinceStart.js) and saving through PainService in browser-only mode.
   The server side is tested in postgres.test.js. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CyclePredictor } from '../src/model/prediction/CyclePredictor.js';
import { PainPredictor, keyLabel } from '../src/model/prediction/PainPredictor.js';
import { PREDICTION_CONFIG } from '../src/model/prediction/config.js';
import { painWord, painEntryProblem, painDayProblem, normalizeEntry, normalizeDay, hoursLabel, hourLabel, highestOf, parseSlot, slotKey, slotOf, slotLabel, byHour } from '../src/model/pain.js';
import { today, add } from '../src/util/dates.js';
import { makeApp, cycleAnswers } from './helpers.js';
import { buildCheckin } from '../src/service/CheckinService.js';

const T = today();
const profile = { cycleLen: '28', periodLen: '5', lastPeriod: add(T, -56), symptoms: [] };

/** Logs with a 5-day period starting on each given day (and "No" days around it). */
function periods(startDays) {
  const logs = {};
  startDays.forEach((s) => {
    logs[add(s, -1)] = { period: 'No', symptoms: [] };
    for (let i = 0; i < 5; i++) logs[add(s, i)] = { period: 'Yes', symptoms: [] };
    logs[add(s, 5)] = { period: 'No', symptoms: [] };
  });
  return logs;
}

// Usual shapes for the test person: day 1 peaks 8-11 AM, day 2 peaks 7-9 AM, the day before is mild.
const SHAPE = {
  b1: { 9: 1, 12: 2, 15: 3, 18: 3, 21: 2 },
  p1: { 3: 4, 6: 5, 7: 6, 8: 8, 9: 8, 10: 8, 11: 7, 12: 6, 14: 5, 16: 3, 18: 3, 20: 4, 22: 3 },
  p2: { 6: 6, 7: 7, 8: 7, 9: 6, 10: 5, 12: 4, 13: 3, 16: 2, 19: 3, 22: 2 }
};
/** Pain logged around each period start, from SHAPE, shifted by `bump` (so periods differ a little). */
function painAround(starts, bump = [0, 0]) {
  const log = {};
  starts.forEach((s, i) => {
    [['b1', -1], ['p1', 0], ['p2', 1]].forEach(([key, off]) => {
      const hours = {};
      Object.entries(SHAPE[key]).forEach(([h, v]) => { hours[h] = { level: Math.max(0, Math.min(10, v + (bump[i] || 0))), took: [], reliever: null }; });
      log[add(s, off)] = hours;
    });
  });
  return log;
}

test('the 0-10 scale, its words and the entry checks', () => {
  assert.deepEqual([0, 1, 3, 4, 6, 7, 10].map(painWord), ['None', 'Mild', 'Mild', 'Moderate', 'Moderate', 'Severe', 'Severe']);
  assert.equal(painEntryProblem({ level: 6 }), '');
  assert.equal(painEntryProblem({ level: 6, took: ['Heat pad', 'Pain reliever'], reliever: 'Ibuprofen' }), '');
  assert.match(painEntryProblem({ level: 11 }), /0 to 10/);
  assert.match(painEntryProblem({ level: 2.5 }), /whole number/);
  assert.match(painEntryProblem({ level: 3, took: ['Wine'] }), /Unknown choice/);
  assert.match(painDayProblem({ 24: { level: 1 } }), /0:00 to 23:30/);
  assert.match(painDayProblem({ '9:15': { level: 1 } }), /half-hour/);
  assert.match(painDayProblem({ 9: { level: 1 }, '9:00': { level: 2 } }), /same half-hour/);
  assert.equal(painDayProblem({ 0: { level: 1 }, '23:30': { level: 0 } }), '');
  // Stored in a fixed order; the reliever name is kept only with "Pain reliever".
  assert.deepEqual(normalizeEntry({ level: 5, took: ['Rest', 'Pain reliever', 'Rest'], reliever: ' Ibuprofen ' }), { level: 5, took: ['Pain reliever', 'Rest'], reliever: 'Ibuprofen' });
  assert.deepEqual(normalizeEntry({ level: 5, took: ['Heat pad'], reliever: 'Ibuprofen' }), { level: 5, took: ['Heat pad'], reliever: null });
  assert.deepEqual([hourLabel(0), hourLabel(12), hourLabel(15), hoursLabel(8, 11), hoursLabel(11, 14), hoursLabel(12, 16)], ['12 AM', 'noon', '3 PM', '8–11 AM', '11 AM–2 PM', 'noon–4 PM']);
  assert.equal(highestOf({ 3: { level: 4 }, 9: { level: 7 } }), 7);
  assert.equal(highestOf({}), null);
});

test('entries are kept per half-hour; patterns use the hour', () => {
  assert.deepEqual(parseSlot('9:30'), { hour: 9, minute: 30, index: 19 });
  assert.deepEqual([parseSlot('9'), parseSlot(9)].map((x) => x.index), [18, 18]);
  assert.equal(parseSlot('9:45'), null);
  assert.equal(parseSlot('24:00'), null);
  assert.deepEqual([slotKey(9), slotKey(9, 30)], ['9:00', '9:30']);
  const at = new Date(2026, 0, 5, 9, 20), late = new Date(2026, 0, 5, 9, 45);
  assert.deepEqual([slotOf(at), slotOf(late)], ['9:00', '9:30']);
  assert.equal(slotLabel('9:30'), '9:30 AM');
  assert.deepEqual(Object.keys(normalizeDay({ 9: { level: 2 }, '9:30': { level: 4 } })), ['9:00', '9:30']);
  // An hour with two entries: their average, and the later one is what carries forward.
  assert.deepEqual(byHour({ '9:30': { level: 6 }, '9:00': { level: 3 }, '11:00': { level: 2 } }), { 9: { level: 4.5, last: 6 }, 11: { level: 2, last: 2 } });
});

test('unlogged hours are assumed to stay at the last logged level, never past now or for more than a day', () => {
  const D = add(T, -10), e = (level) => ({ level, took: [], reliever: null });
  const cycle = new CyclePredictor(profile, {});
  const log = { [D]: { '9:00': e(4), '9:30': e(6), '12:00': e(2) } };
  const line = new PainPredictor(cycle, log).timeline({ day: add(D, 1), hour: 5 });
  assert.deepEqual(line[D][9], { level: 5, logged: true });
  assert.deepEqual([line[D][10], line[D][11]], [{ level: 6, logged: false }, { level: 6, logged: false }]);
  assert.deepEqual([line[D][12].logged, line[D][23].level], [true, 2]);
  assert.equal(line[D][8], undefined, 'nothing before the first entry');
  assert.deepEqual(line[add(D, 1)][5], { level: 2, logged: false });
  assert.equal(line[add(D, 1)][6], undefined, 'nothing assumed after now');
  // Later on, the assumption stops 24 hours after the last entry.
  const later = new PainPredictor(cycle, log).timeline({ day: add(D, 3), hour: 12 });
  assert.equal(later[add(D, 1)][12].level, 2);
  assert.equal(later[add(D, 1)][13], undefined);
  // Logging a missed hour afterwards replaces the assumption from there on.
  log[D]['10:30'] = e(9);
  const fixed = new PainPredictor(cycle, log).timeline({ day: add(D, 1), hour: 5 });
  assert.deepEqual([fixed[D][10], fixed[D][11]], [{ level: 9, logged: true }, { level: 9, logged: false }]);
  assert.deepEqual(fixed[D][12], { level: 2, logged: true });
});

test('days are placed around periods: days before, period days, days after, other phases', () => {
  const starts = [add(T, -56), add(T, -28)];
  const pp = new PainPredictor(new CyclePredictor(profile, periods(starts)), {});
  assert.equal(pp.keyFor(add(T, -57)), 'b1');
  assert.equal(pp.keyFor(add(T, -58)), 'b2');
  assert.equal(pp.keyFor(add(T, -56)), 'p1');
  assert.equal(pp.keyFor(add(T, -52)), 'p5');
  assert.equal(pp.keyFor(add(T, -51)), 'a1');
  assert.equal(pp.keyFor(add(T, -43)), 'ov');
  // The future uses predicted starts: the next period is expected today.
  assert.equal(pp.keyFor(T), 'p1');
  assert.equal(pp.keyFor(add(T, 27)), 'b1');
  assert.deepEqual(['b2', 'b1', 'p1', 'a2', 'late'].map(keyLabel), ['2 days before', 'Day before', 'Day 1', '2 days after', 'Late luteal phase']);
  // Where the tracker is offered: in "period" mode, only once a period start was logged, through
  // the period and the 2 days after it. Days before, and estimated periods, don't show it.
  assert.equal(pp.offeredOn(add(T, -40), 'period'), false);
  assert.equal(pp.offeredOn(add(T, -57), 'period'), false, 'the day before: not logged as started yet');
  assert.equal(pp.offeredOn(add(T, -56), 'period'), true);
  assert.equal(pp.offeredOn(add(T, -50), 'period'), true, '2 days after the last period day');
  assert.equal(pp.offeredOn(add(T, -49), 'period'), false);
  assert.equal(pp.offeredOn(T, 'period'), false, 'an estimated period without a logged start');
  assert.equal(pp.offeredOn(add(T, -40), 'any'), true);
  assert.equal(pp.offeredOn(add(T, -56), null), false);
  assert.equal(pp.loggedStartFor(add(T, -54)), add(T, -56));
  assert.equal(pp.loggedStartFor(add(T, -50)), null);
});

test('patterns wait for two periods with enough hours logged', () => {
  const starts = [add(T, -56), add(T, -28)];
  const cycle = new CyclePredictor(profile, periods(starts));
  // One period only: still learning.
  const one = new PainPredictor(cycle, painAround([starts[1]]));
  assert.equal(one.isReady(), false);
  assert.deepEqual([one.model().counted, one.model().needed], [1, 2]);
  assert.deepEqual(one.usualDays(), []);
  assert.equal(one.usualFor(starts[1]), null);
  // A second period with only 2 hours a day doesn't count yet.
  const thin = painAround([starts[1]]);
  [-1, 0, 1].forEach((o) => { thin[add(starts[0], o)] = { 9: { level: 5, took: [], reliever: null }, 10: { level: 5, took: [], reliever: null } }; });
  assert.equal(new PainPredictor(cycle, thin).isReady(), false);
  // Two full periods: ready.
  const two = new PainPredictor(cycle, painAround(starts));
  assert.equal(two.isReady(), true);
  assert.deepEqual(two.usualDays().map((d) => d.label), ['Day before', 'Day 1', 'Day 2']);
});

test('usual pain by hour: averages, ranges, peaks, lows and when it eases', () => {
  const starts = [add(T, -56), add(T, -28)];
  const pp = new PainPredictor(new CyclePredictor(profile, periods(starts)), painAround(starts, [0, 2]));
  const d1 = pp.usualDays().find((d) => d.key === 'p1');
  assert.equal(d1.periods, 2);
  assert.equal(d1.hours.length, 24);
  // 8 AM was 8 in one period and 10 in the other.
  assert.deepEqual([d1.hours[8].level, d1.hours[8].low, d1.hours[8].high, d1.hours[8].samples], [9, 8, 10, 2]);
  // 1 PM wasn't logged: it stays at noon's level (6 and 8).
  assert.deepEqual([d1.hours[13].level, d1.hours[13].assumed], [7, true]);
  assert.equal(d1.hours[12].assumed, false);
  // Midnight to 2 AM wasn't logged either: the evening before carries on (9 PM: 2 and 4).
  assert.deepEqual([d1.hours[0].level, d1.hours[0].assumed], [3, true]);
  assert.deepEqual(d1.peak, { from: 8, to: 11, level: 9 });
  assert.equal(d1.mildFrom, null, 'with the +2 period, the afternoon averages 4 (above mild)');
  // Without the bump: eases to mild at 4 PM and rises again at 8 PM.
  const flat = new PainPredictor(new CyclePredictor(profile, periods(starts)), painAround(starts)).usualFor(starts[0]);
  assert.deepEqual([flat.peak.from, flat.peak.to, flat.peak.level, flat.mildFrom, flat.riseAt], [8, 11, 8, 16, 20]);
  assert.deepEqual(flat.low, { from: 0, to: 3, level: 2 });
  assert.equal(pp.hardestDay().key, 'p1');
});

test('forecasts and how today compares with usual', () => {
  const starts = [add(T, -56), add(T, -28)];
  const log = painAround(starts);
  // Today is day 1 of a new (predicted) period; log a morning a bit worse than usual.
  log[T] = { 7: { level: 8, took: [], reliever: null }, 8: { level: 10, took: ['Pain reliever'], reliever: 'Ibuprofen' }, 9: { level: 9, took: [], reliever: null } };
  const pp = new PainPredictor(new CyclePredictor(profile, periods(starts)), log);
  // Today counts toward its own period, but the pattern still comes from finished periods too.
  // The day before peaks at 3 (mild), so it's left out unless all days are asked for; day 3 has no pattern yet.
  assert.deepEqual(pp.forecast(add(T, -1), 4).map((d) => [d.day, d.key]), [[T, 'p1'], [add(T, 1), 'p2']]);
  assert.deepEqual(pp.forecast(add(T, -1), 4, true).map((d) => d.key), ['b1', 'p1', 'p2']);
  assert.equal(pp.forecast(add(T, 2), 3).length, 0);
  const cmp = pp.compareDay(T);
  assert.equal(cmp.verdict, 'higher');
  assert.equal(cmp.hours, 3);
  assert.equal(pp.compareDay(add(T, 5)), null);
  assert.deepEqual(pp.progress().thisPeriod, { days: 1, hours: 3, counts: false });
});

test('periods are lined up on the hour they started, then shown by calendar day and clock hour', () => {
  const starts = [add(T, -56), add(T, -28)];
  // One period started at 6 AM, the other at 6 PM. In both, pain peaks 3 hours in and fades after.
  const logs = periods(starts);
  logs[starts[0]].startHour = 6;
  logs[starts[1]].startHour = 18;
  const curve = (t) => (t < 0 ? 1 : t <= 3 ? 5 + t : Math.max(1, 8 - Math.floor((t - 3) / 3)));
  const log = {};
  starts.forEach((s) => {
    const sh = logs[s].startHour;
    [-1, 0, 1].forEach((d) => {
      const hours = {};
      for (let h = 0; h < 24; h++) hours[h] = { level: curve(d * 24 + h - sh), took: [], reliever: null };
      log[add(s, d)] = hours;
    });
  });
  const cycle = new CyclePredictor(profile, logs), pp = new PainPredictor(cycle, log);
  assert.deepEqual(pp.usualStart(), { hour: 12, known: 2 });
  assert.equal(pp.startHourOf(starts[0]), 6);
  assert.equal(pp.startHourOf(add(T, -3)), 12, 'no time logged: the usual start time');

  // Lined up, both periods agree exactly: the peak is 3 hours in, every time.
  const day1 = pp.usualDays().find((d) => d.key === 'p1');
  assert.deepEqual(day1.peak, { from: 15, to: 18, level: 8 }, 'shown for the usual noon start: peak 3 to 6 PM');
  assert.equal(day1.hours[15].low, day1.hours[15].high, 'no spread between the periods');
  // A logged period shows its own clock times; the next one (not started yet) uses the usual start.
  assert.deepEqual(pp.usualFor(starts[0]).peak, { from: 9, to: 12, level: 8 });
  assert.equal(pp.usualFor(starts[0]).startLogged, true);
  assert.deepEqual(pp.usualFor(T).peak, { from: 15, to: 18, level: 8 });
  assert.deepEqual([pp.usualFor(T).startHour, pp.usualFor(T).startLogged], [12, false]);
  // The 6 PM period's day 1 has only its last hours as period: its early hours are "before".
  assert.equal(pp.usualFor(starts[1]).hours[17].level, 1);

  // By date alone (no start times), the same pain would blur: peaks at 9 AM and 9 PM average out.
  const blurred = new PainPredictor(new CyclePredictor(profile, periods(starts)), log).usualDays().find((d) => d.key === 'p1');
  assert.ok(blurred.peak.level < 8);
  assert.ok(blurred.hours[9].high - blurred.hours[9].low > 3);
});

test('the check-in keeps the hour a period started, only on period days', () => {
  const a = { period: 'Yes', flow: 'Light', text: '', removed: [], picked: [] };
  assert.equal(buildCheckin(Object.assign({ startHour: 7 }, a), []).startHour, 7);
  assert.ok(!('startHour' in buildCheckin(a, [])));
  assert.ok(!('startHour' in buildCheckin(Object.assign({}, a, { period: 'No', startHour: 7 }), [])));
  assert.ok(!('startHour' in buildCheckin(Object.assign({ startHour: 24 }, a), [])));
});

test('the pain approach can be swapped in config like the others', () => {
  const config = Object.assign({}, PREDICTION_CONFIG, { pain: () => ({ ready: true, counted: 9, needed: 2, days: {} }) });
  const pp = new PainPredictor(new CyclePredictor(profile, {}), {}, config);
  assert.equal(pp.model().counted, 9);
});

test('saving hourly pain in browser-only mode: log now, fix an hour, the hour grid, the setting', async () => {
  const { services: s, factory } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: T }));
  await s.auth.signIn((await s.accounts.getAccount(id)).username, 'secret-pass');

  assert.deepEqual(s.pain.settingOf(await s.accounts.getAccount(id)), { on: false, when: 'period' });
  await s.pain.setTracker(id, 'any');
  assert.deepEqual(s.pain.settingOf(await s.accounts.getAccount(id)), { on: true, when: 'any' });
  await assert.rejects(s.pain.setTracker(id, 'sometimes'));

  const at = new Date(); at.setHours(9, 20, 0, 0);
  const r = await s.pain.logNow(id, { level: 6, took: ['Pain reliever'], reliever: 'Ibuprofen' }, at);
  assert.deepEqual([r.day, r.slot, r.error], [T, '9:00', '']);
  assert.match((await s.pain.logNow(id, { level: 12 }, at)).error, /0 to 10/);
  // Logging again in the same half-hour replaces it; a different number in the next half-hour is kept too.
  await s.pain.logNow(id, { level: 4 }, at);
  assert.deepEqual(await factory.getPainDAO().get(id, T), { '9:00': { level: 4, took: [], reliever: null } });
  const later = new Date(at); later.setMinutes(45);
  assert.equal((await s.pain.logNow(id, { level: 7 }, later)).slot, '9:30');
  assert.deepEqual(Object.keys(await factory.getPainDAO().get(id, T)).sort(), ['9:00', '9:30']);

  assert.equal(await s.pain.saveSlot(id, T, 3, { level: 5 }), '');
  assert.match(await s.pain.saveSlot(id, T, 24, { level: 5 }), /0:00 to 23:30/);
  assert.match(await s.pain.saveSlot(id, T, '3:15', { level: 5 }), /half-hour/);
  assert.equal(await s.pain.saveSlot(id, T, '9:00', null), '');
  assert.equal(await s.pain.saveSlot(id, T, '9:30', null), '');
  assert.deepEqual(Object.keys(await factory.getPainDAO().get(id, T)), ['3:00']);

  // The hour grid replaces the whole day; an empty grid clears it.
  assert.equal(await s.pain.saveDay(id, T, { 6: { level: 6 }, '7:30': { level: 7 } }), '');
  assert.deepEqual(Object.keys(await factory.getPainDAO().get(id, T)).sort(), ['6:00', '7:30']);
  assert.match(await s.pain.saveDay(id, T, { 6: { level: -1 } }), /0 to 10/);
  await s.pain.saveDay(id, T, {});
  assert.equal(await factory.getPainDAO().get(id, T), null);

  // It's in the person's own bundle and their data download, and turning it off keeps it.
  await s.pain.saveSlot(id, T, 8, { level: 7 });
  await s.pain.setTracker(id, null);
  const me = await s.accounts.loadBundle(id);
  assert.equal(me.pain[T]['8:00'].level, 7);
  const data = await s.data.exportData(id);
  assert.deepEqual(data.hourlyPain, { tracker: 'off', byDayAndTime: { [T]: { '8:00': { level: 7, took: [], reliever: null } } } });

  // Deleting the account removes it.
  assert.equal(await s.data.deleteAccount(id, 'secret-pass'), '');
  assert.deepEqual(await factory.getPainDAO().getAllForAccount(id), {});
});

test('close relationships never get hourly pain', async () => {
  const { services: s } = await makeApp();
  const jane = await s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', lastPeriod: T }));
  await s.pain.saveSlot(jane, T, 8, { level: 7 });
  const sam = await s.accounts.create('support', { name: 'Sam Lee', username: 'sam.pain', pw: 'secret-pass' });
  await s.links.request(sam, await s.accounts.newInviteCode(jane), 'Partner');
  await s.links.answer(jane, sam, 'approved');
  const view = await s.accounts.loadShared(jane, sam);
  assert.deepEqual(view.pain, {});
  assert.ok(!JSON.stringify(view.shared).includes('"level":7'));
});

test('sample history (developer command) adds hourly pain the patterns can learn from', async () => {
  const { services: s, factory } = await makeApp();
  const { SampleHistoryService } = await import('../src/service/SampleHistoryService.js');
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -3), pain: 'Moderate' }));
  await new SampleHistoryService(factory, s.prediction).generate(id);
  const me = await s.accounts.loadBundle(id), pain = me.pain;
  assert.ok(Object.keys(pain).length >= 6, 'pain logged on period days');
  const pp = s.prediction.painFrom(s.prediction.fromData(me.profile, me.logs, me.habits), pain);
  assert.equal(pp.isReady(), true);
  assert.ok(pp.usualDays().some((d) => d.key === 'p1' && d.peak.level >= 4));
});

test('the Pain tab and the floating button: off, learning, ready, and only on days the tracker is offered', async () => {
  const { services: s, factory } = await makeApp();
  const { PainPresenter } = await import('../src/presenter/PainPresenter.js');
  const { SampleHistoryService } = await import('../src/service/SampleHistoryService.js');
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -1), pain: 'Moderate' }));
  const ctxFor = async () => {
    const me = await s.accounts.loadBundle(id);
    return { own: true, me, subject: me, predictor: s.prediction.fromData(me.profile, me.logs, me.habits) };
  };
  const app = { ui: {}, services: s, ctx: null, render: async () => {}, toast: async () => {}, focusId: () => {} };
  const pain = new PainPresenter(app);

  // Tracker off and nothing logged: no button, no tab, and the tab says how to turn it on.
  let ctx = await ctxFor();
  assert.equal(pain.fab(ctx, T), '');
  assert.equal(pain.showTab(ctx), false);
  assert.equal(pain.insightsModel(ctx).off, true);

  // On for period days, period logged as started yesterday: the button shows today; still learning.
  await s.pain.setTracker(id, 'period');
  await s.checkins.saveCheckin(id, add(T, -1), { period: 'Yes', flow: 'Light', text: '', removed: [], picked: [], startHour: 7 });
  ctx = await ctxFor();
  assert.match(pain.fab(ctx, T), /Log pain/);
  assert.equal(pain.fab(ctx, add(T, 1)), '', 'only today');
  assert.equal(pain.fab(Object.assign({}, ctx, { own: false }), T), '', 'never for a close relationship');
  const learning = pain.insightsModel(ctx);
  assert.deepEqual([learning.learning.counted, learning.learning.needed], [0, 2]);
  assert.equal(learning.today.canLog, true);
  assert.equal(learning.today.chart.main.length, 24);
  assert.match(pain.insights(ctx), /Learning your pain pattern/);

  // With sample history: the usual pattern, the hour readout, the labelled hour axis and the Mild/Moderate/Severe bands.
  await new SampleHistoryService(factory, s.prediction).generate(id);
  ctx = await ctxFor();
  app.ctx = ctx;
  const vm = pain.insightsModel(ctx);
  assert.ok(vm.usual, 'patterns are ready');
  assert.ok(vm.usual.chips.some((c) => c.key === 'p1' && c.on));
  assert.match(vm.usual.read.when, /^\d+(–\d+)? ?(AM|PM)?|noon/);
  const html = pain.insights(ctx);
  ['12 AM', '6 AM', 'Noon', '6 PM', 'Night', 'Morning', 'Afternoon', 'Evening', 'SEVERE 7–10', 'MODERATE 4–6', 'MILD 1–3', 'Usual peak'].forEach((t) => assert.ok(html.includes('>' + t + '<'), t));
  assert.equal((html.match(/data-act="painHour"/g) || []).length, 48, '24 tappable hours on each chart');

  // The sheet: logging into a half-hour that already has an entry edits it.
  await pain.openSheet();
  app.ui.sheet.level = 5;
  await pain.save();
  ctx = await ctxFor(); app.ctx = ctx;
  await pain.openSheet();
  assert.equal(app.ui.sheet.existing, true);
  assert.equal(app.ui.sheet.level, 5);
  assert.match(pain.presentSheet(), /Update /);
});

test('"any day" mode: hourly around a logged period, the day\'s worst on other days', async () => {
  const starts = [add(T, -56), add(T, -28)];
  const pp = new PainPredictor(new CyclePredictor(profile, periods(starts)), {});
  assert.equal(pp.logKindOn(add(T, -56), 'period'), 'hourly');
  assert.equal(pp.logKindOn(add(T, -40), 'period'), null);
  assert.equal(pp.logKindOn(add(T, -56), 'any'), 'hourly', 'period days stay hourly');
  assert.equal(pp.logKindOn(add(T, -40), 'any'), 'peak');
  assert.equal(pp.logKindOn(add(T, -40), null), null);

  // The day's worst is kept under 'peak': checked, stored in order, ignored by hourly patterns,
  // counted as the day's highest.
  assert.equal(painDayProblem({ peak: { level: 4 }, '9:00': { level: 2 } }), '');
  assert.match(painDayProblem({ peak: { level: 11 } }), /0 to 10/);
  assert.deepEqual(normalizeDay({ peak: { level: 4, took: ['Heat pad'] } }), { peak: { level: 4, took: ['Heat pad'], reliever: null } });
  assert.deepEqual(byHour({ peak: { level: 9 }, '9:00': { level: 2 } }), { 9: { level: 2, last: 2 } });
  assert.equal(highestOf({ peak: { level: 6 }, '9:00': { level: 2 } }), 6);
  const withPeaks = new PainPredictor(new CyclePredictor(profile, periods(starts)), { [add(T, -40)]: { peak: { level: 8, took: [], reliever: null } } });
  assert.deepEqual(withPeaks.timeline({ day: T, hour: 12 }), {}, 'a worst-of-day entry has no time, so no hours come from it');

  // Saving it.
  const { services: s, factory } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -10) }));
  assert.equal(await s.pain.saveSlot(id, T, 'peak', { level: 5, took: ['Rest'] }), '');
  assert.deepEqual(await factory.getPainDAO().get(id, T), { peak: { level: 5, took: ['Rest'], reliever: null } });
  assert.equal(await s.pain.saveSlot(id, T, 'peak', null), '');
  assert.equal(await factory.getPainDAO().get(id, T), null);
});

test('the month view and back-logging; the "When" picker', async () => {
  const { services: s, factory } = await makeApp();
  const { PainPresenter } = await import('../src/presenter/PainPresenter.js');
  const { SampleHistoryService } = await import('../src/service/SampleHistoryService.js');
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -1), pain: 'Moderate' }));
  await s.pain.setTracker(id, 'any'); // before the sample history, which then adds daily worsts
  await new SampleHistoryService(factory, s.prediction).generate(id);
  const ctxFor = async () => {
    const me = await s.accounts.loadBundle(id);
    return { own: true, me, subject: me, predictor: s.prediction.fromData(me.profile, me.logs, me.habits) };
  };
  const app = { ui: {}, services: s, ctx: await ctxFor(), render: async () => {}, toast: async () => {}, focusId: () => {} };
  const pain = new PainPresenter(app);

  // For an "any day" account, sample history logs the day's worst on other days.
  const me = app.ctx.me;
  assert.ok(Object.values(me.pain).some((d) => d.peak), 'some days have a worst-of-day entry');
  const m = pain.monthModel(app.ctx);
  const days = m.cells.filter(Boolean);
  const [y, mo] = T.split('-').map(Number);
  assert.equal(days.length, new Date(y, mo, 0).getDate(), 'one cell per day of the month');
  assert.equal(m.cells.length % 7, 0, 'whole weeks');
  assert.equal(days.find((c) => c.today).day, T);
  assert.ok(days.filter((c) => c.future).every((c) => !c.tappable), 'no logging ahead');
  assert.ok(days.some((c) => c.period));
  assert.equal(m.canNext, false);
  assert.match(pain.insights(app.ctx, 'month'), /pm-grid/);

  // Back-logging a day away from the period opens the "worst that day" sheet.
  const other = days.find((c) => !c.future && !c.hourly && c.tappable);
  await pain.openSheet(other.day);
  assert.equal(app.ui.sheet.mode, 'peak');
  app.ui.sheet.level = 7;
  await pain.save();
  app.ctx = await ctxFor();
  assert.equal(app.ctx.me.pain[other.day].peak.level, 7);

  // A period day opens the time wheels for that day, starting at its last logged half-hour (or noon).
  const hourly = days.find((c) => !c.future && c.hourly && c.day !== T);
  await pain.openSheet(hourly.day);
  assert.deepEqual([app.ui.sheet.mode, app.ui.sheet.when], ['hourly', 'earlier']);
  assert.ok(app.ui.sheet.slot, 'the wheels start somewhere');
  let pk = pain.pickerModel();
  assert.equal(pk.canNow, false);
  assert.deepEqual(pk.cols.map((c) => c.col), ['hour', 'minute', 'ampm'], 'no day wheel for a day picked from the month');
  assert.deepEqual(pk.cols[0].items.map((x) => x.label), ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);
  pain.setWheel('ampm', 'PM');
  pain.setWheel('hour', '3');
  pain.setWheel('minute', '30');
  assert.equal(app.ui.sheet.slot, '15:30');
  pk = pain.pickerModel();
  assert.deepEqual(pk.cols.map((c) => c.items.find((x) => x.on).label), ['3', '30', 'PM']);
  pain.setWheel('ampm', 'AM');
  assert.equal(app.ui.sheet.slot, '3:30', 'AM/PM keeps the hour and minutes');
  pain.setWheel('ampm', 'PM');
  app.ui.sheet.level = 6;
  await pain.save();
  app.ctx = await ctxFor();
  assert.equal(app.ctx.me.pain[hourly.day]['15:30'].level, 6);
  await pain.openSheet(hourly.day);
  const latest = Object.keys(app.ctx.me.pain[hourly.day]).filter((k) => k !== 'peak').sort((x, y) => { const [a1, a2] = x.split(':'), [b1, b2] = y.split(':'); return a1 * 60 + +a2 - (b1 * 60 + +b2); }).pop();
  assert.equal(app.ui.sheet.slot, latest, 'starts at the last logged half-hour');
  pain.setWheel('hour', '3'); pain.setWheel('ampm', 'PM'); pain.setWheel('minute', '30');
  assert.equal(app.ui.sheet.level, 6, 'moving to a logged time loads its entry');
  await pain.actions.painLevel({ getAttribute: () => '2' });
  pain.setWheel('minute', '0');
  pain.setWheel('minute', '30');
  assert.equal(app.ui.sheet.level, 2, 'a number already chosen is kept');
  assert.match(pain.pickerModel().note, /You logged 6 for 3:30 PM/);

  // From the button: the time is now; "Change" shows the wheels, and a time still to come moves back to now.
  await pain.openSheet();
  assert.equal(app.ui.sheet.when, 'now');
  pain.pickEarlier();
  pk = pain.pickerModel();
  // The day wheel: the earlier days of this period, then today.
  const dayCol = pk.cols.find((c) => c.col === 'day');
  if (dayCol) {
    assert.equal(dayCol.items[dayCol.items.length - 1].label, 'Today');
    assert.ok(dayCol.items.every((x) => app.ctx.predictor && pain.state(app.ctx).pp.logKindOn(x.v, 'any') === 'hourly'));
    const first = dayCol.items[0].v;
    pain.setWheel('day', first);
    assert.equal(app.ui.sheet.day, first);
    pain.pickNow();
    pk = pain.pickerModel();
  }
  const h = new Date().getHours(), nowSlot = app.ui.sheet.slot;
  const hourItem = (hh) => pk.cols.find((c) => c.col === 'hour').items.find((x) => x.label === String(hh % 12 || 12));
  assert.equal(hourItem(h).on, true);
  if (h % 12 !== 11) {
    assert.equal(hourItem(h + 1).dim || hourItem(h + 1).disabled, true, 'the next hour is still to come');
    pain.setWheel('hour', String((h + 1) % 12 || 12));
    assert.equal(app.ui.sheet.slot, nowSlot, 'picking it moves back to now');
  }
});

test('the day wheel offers every day of this period so far', async () => {
  const { services: s } = await makeApp();
  const { PainPresenter } = await import('../src/presenter/PainPresenter.js');
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -3) }));
  await s.pain.setTracker(id, 'period');
  for (let i = 3; i >= 0; i--) await s.checkins.saveCheckin(id, add(T, -i), { period: 'Yes', flow: 'Light', text: '', removed: [], picked: [] });
  const me = await s.accounts.loadBundle(id);
  const app = { ui: {}, services: s, ctx: { own: true, me, subject: me, predictor: s.prediction.fromData(me.profile, me.logs, me.habits) }, render: async () => {}, toast: async () => {}, focusId: () => {} };
  const pain = new PainPresenter(app);
  await pain.openSheet();
  pain.pickEarlier();
  const col = pain.pickerModel().cols.find((c) => c.col === 'day');
  assert.deepEqual(col.items.map((x) => x.v), [add(T, -3), add(T, -2), add(T, -1), T]);
  assert.deepEqual(col.items.slice(2).map((x) => x.label), ['Yesterday', 'Today']);
  pain.setWheel('day', add(T, -3));
  assert.equal(app.ui.sheet.day, add(T, -3), 'an earlier period day can be picked');
});

test('"any day" mode away from a period: no Log pain button; the check-in asks for the peak', async () => {
  const { services: s } = await makeApp();
  const { PainPresenter } = await import('../src/presenter/PainPresenter.js');
  const { SheetPresenter } = await import('../src/presenter/SheetPresenter.js');
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -14) }));
  await s.pain.setTracker(id, 'any');
  const load = async () => { const me = await s.accounts.loadBundle(id); return { own: true, me, subject: me, predictor: s.prediction.fromData(me.profile, me.logs, me.habits) }; };
  const app = { ui: {}, services: s, ctx: await load(), render: async () => {}, toast: async () => {}, focusId: () => {} };
  const pain = new PainPresenter(app), sheets = new SheetPresenter(app);
  app.presenters = { pain, sheets };

  assert.equal(pain.fab(app.ctx, T), '', 'no floating button on a day that takes one number');
  assert.deepEqual(pain.peakAsked(app.ctx, T, 'No'), { level: null });
  assert.equal(pain.peakAsked(app.ctx, T, 'Yes'), null, 'a period day is logged by the hour instead');
  assert.equal(pain.peakAsked(app.ctx, T, null), null, 'asked once the period question is answered');

  await sheets.openCheckin(T);
  app.ui.sheet.period = 'No';
  assert.match(sheets.present(app.ctx), /What was the peak of your pain today\?/);
  await sheets.actions.ciPeak({ getAttribute: () => '5' });
  await sheets.saveCheckin();
  app.ctx = await load();
  assert.equal(app.ctx.me.pain[T].peak.level, 5);

  // Opening the check-in again shows it; clearing it removes it.
  await sheets.openCheckin(T);
  assert.equal(app.ui.sheet.peak, 5);
  await sheets.actions.ciPeak({ getAttribute: () => '5' });
  await sheets.saveCheckin();
  app.ctx = await load();
  assert.ok(!(app.ctx.me.pain[T] || {}).peak);

  // A day tapped in the month view asks only that one question.
  await pain.openSheet(add(T, -3));
  const html = pain.presentSheet();
  assert.match(html, /What was the peak of your pain that day\?/);
  assert.doesNotMatch(html, /What did you take or try/);

  // Tracking only around periods: never asked.
  await s.pain.setTracker(id, 'period');
  app.ctx = await load();
  assert.equal(pain.peakAsked(app.ctx, T, 'No'), null);
});

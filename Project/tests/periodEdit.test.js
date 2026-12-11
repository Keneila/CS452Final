/* Quick period editing (Calendar > Edit period days): CheckinService.setPeriodDays and the presenter's toggles. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { today, add } from '../src/util/dates.js';
import { makeApp, cycleAnswers } from './helpers.js';

const T = today();

test('setPeriodDays: adds, takes off and leaves the rest of a check-in alone', async () => {
  const { services: s } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -20) }));
  await s.checkins.saveCheckin(id, add(T, -10), { period: 'Yes', flow: 'Heavy', text: 'bad cramps', removed: [], picked: [] });
  await s.checkins.saveCheckin(id, add(T, -9), { period: 'No', flow: null, text: 'tired', removed: [], picked: [] });
  await s.checkins.setPeriodDays(id, { [add(T, -10)]: false, [add(T, -9)]: true, [add(T, -8)]: true, [add(T, -7)]: false, [add(T, 2)]: true });
  const logs = (await s.accounts.loadBundle(id)).logs;
  assert.deepEqual([logs[add(T, -10)].period, logs[add(T, -10)].flow, logs[add(T, -10)].text], ['No', null, 'bad cramps'], 'taken off: flow cleared, note kept');
  assert.deepEqual([logs[add(T, -9)].period, logs[add(T, -9)].text], ['Yes', 'tired'], 'added to a check-in: note kept');
  assert.deepEqual(logs[add(T, -8)], { period: 'Yes', flow: null, text: '', symptoms: [], removed: [], picked: [] }, 'a new day gets only the period answer');
  assert.equal(logs[add(T, -7)], undefined, 'taking off a day with no check-in adds nothing');
  assert.equal(logs[add(T, 2)], undefined, 'days still to come are ignored');
});

test('Calendar edit mode: tapping toggles, tapping back undoes, Save writes the changes', async () => {
  const { services: s } = await makeApp();
  const { CalendarPresenter } = await import('../src/presenter/CalendarPresenter.js');
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(T, -20) }));
  await s.checkins.saveCheckin(id, add(T, -3), { period: 'Yes', flow: 'Light', text: '', removed: [], picked: [] });
  const load = async () => { const me = await s.accounts.loadBundle(id); return { own: true, me, subject: me, predictor: s.prediction.fromData(me.profile, me.logs, me.habits) }; };
  let toast = '';
  const app = { ui: {}, services: s, ctx: await load(), render: async () => {}, toast: async (t) => { toast = t; } };
  const cal = new CalendarPresenter(app);
  const d0 = new Date();
  app.ui.cal = { y: d0.getFullYear(), m: d0.getMonth(), sel: T, topic: null };
  await cal.actions.periodEdit();
  const tap = (k) => cal.actions.periodToggle({ getAttribute: () => k });
  await tap(add(T, -2));
  await tap(add(T, -3));
  await tap(add(T, -1)); await tap(add(T, -1));
  await tap(add(T, 1));
  assert.deepEqual(app.ui.cal.edit.changes, { [add(T, -2)]: true, [add(T, -3)]: false }, 'tapping a day twice undoes it; future days do nothing');
  const html = cal.present(Object.assign({ content: { topic: () => null } }, app.ctx));
  assert.match(html, /Edit period days/);
  assert.match(html, /1 day added, 1 day taken off/);
  await cal.actions.periodEditSave();
  assert.equal(toast, 'Period days saved');
  assert.equal(app.ui.cal.edit, null);
  const logs = (await s.accounts.loadBundle(id)).logs;
  assert.equal(logs[add(T, -2)].period, 'Yes');
  assert.equal(logs[add(T, -3)].period, 'No');
});

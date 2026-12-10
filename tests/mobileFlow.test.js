/* The phone app's screens run the shared presenters through AppHost (mobile/ui/core/AppHost.js),
   with no DOM. These tests drive AppHost the way the phone screens do, so a presenter that still
   reaches for the browser (document, location) fails here. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStorage, cycleAnswers } from './helpers.js';
import { createDAOFactory } from '../src/dao/createDAOFactory.js';
import { HybridDAOFactory } from '../src/dao/hybrid/HybridDAOFactory.js';
import { SyncedDAOFactory } from '../src/dao/sync/SyncedDAOFactory.js';
import { DAOFactory } from '../src/dao/DAOFactory.js';
import { createServices } from '../src/service/createServices.js';
import { AppHost } from '../mobile/ui/core/AppHost.js';
import { today, add } from '../src/util/dates.js';

/** An AppHost whose actions throw instead of showing "Something went wrong", and that records navigation and files. */
async function makeHost(factory) {
  await factory.init();
  const host = new AppHost(createServices(factory), { flush: async () => {} });
  host.run = (fn, ...args) => Promise.resolve().then(() => fn(...args));
  host.routes = [];
  host.files = [];
  host.setNavigator((hash) => host.routes.push(hash));
  host.saveFile = async (name, text) => { host.files.push({ name, text }); return true; };
  await host.start();
  return host;
}

/** Fills in each sign-up step the way the phone's Onboarding screen does. */
async function signUp(host, a) {
  const P = host.presenters.onboarding;
  await host.act('obStart');
  await host.act('obRole', { 'data-v': 'cycle' });
  for (let guard = 0; host.ui.ob && guard < 12; guard++) {
    const st = P.steps()[host.ui.ob.step];
    if (st === 'storage') await host.act('obStorage', { 'data-v': 'device' });
    if (st === 'basics') Object.assign(host.ui.ob.a, { name: a.name, username: a.username, pw: a.pw, age: '20 to 29' });
    if (st === 'cycle') Object.assign(host.ui.ob.a, { cycleLen: '28', periodLen: '5', lastPeriod: a.lastPeriod });
    if (st === 'periods') P.addItems('symptoms', 'Cramps, headache');
    await P.next();
    assert.equal(host.ui.ob ? host.ui.ob.err : '', '', 'step ' + st + ' accepted');
  }
}

test('phone flow: sign up, check in, habits, calendar, profile, sign out and back in', async (t) => {
  const host = await makeHost(createDAOFactory('localStorage', { storage: new MemoryStorage() }));
  t.after(() => clearTimeout(host.toastTimer));
  const a = cycleAnswers({ lastPeriod: add(today(), -3) });
  await signUp(host, a);
  assert.ok(host.ctx.me, 'signed in after sign-up');
  assert.deepEqual(host.routes.slice(-1), ['#/today']);

  // Today
  let vm = host.presenters.today.model(host.ctx);
  assert.equal(vm.cycle.info.day, 4);
  assert.equal(vm.checkin.title, 'How are you doing today?');

  // Daily check-in: the sheet asks for the period answer first, reads the note, then celebrates.
  await host.act('openCheckin', { 'data-day': today() });
  await host.act('ciSave');
  assert.match(host.ui.sheet.err, /period/);
  await host.act('ciPeriod', { 'data-v': 'No' });
  host.ui.sheet.text = 'really bad cramps and a headache';
  const sheet = host.presenters.sheets.model(host.ctx);
  assert.ok(sheet.aiBox.items.some((x) => x.name === 'Cramps'), 'the note is read as the person types');
  await host.act('ciSave');
  assert.equal(host.ui.sheet.kind, 'celebrate');
  assert.equal(host.presenters.sheets.model(host.ctx).n, 1);

  // Habits for yesterday, from the celebration.
  const y = add(today(), -1);
  await host.act('celHabits');
  assert.equal(host.ui.sheet.kind, 'habits');
  Object.assign(host.ui.sheet, { food: 'toast and chocolate', sleep: '7.5' });
  await host.act('hbEx', { 'data-v': 'No' });
  await host.act('hbSave');
  assert.equal(host.ui.sheet, null);
  assert.equal(host.ctx.me.habits[y].sleep, 7.5);

  // Calendar: today's check-in shows, period days can be edited, topics open.
  let cal = host.presenters.calendar.model(host.ctx);
  assert.equal(cal.kind, 'month');
  assert.ok(cal.vm.logged.rows.some((r) => r.label === 'Symptoms' && /Cramps/.test(r.value)));
  await host.act('periodEdit');
  assert.equal(host.presenters.calendar.model(host.ctx).kind, 'edit');
  await host.act('periodToggle', { 'data-day': y });
  await host.act('periodEditSave');
  assert.equal(host.ctx.me.logs[y].period, 'Yes');
  await host.act('topic', { 'data-topic': 'cramps' });
  cal = host.presenters.calendar.model(host.ctx);
  assert.equal(cal.kind, 'topic');
  await host.act('topicClose');

  // Profile: theme, invite code, saving a copy of the data.
  await host.act('setTheme', { 'data-v': 'midnight' });
  assert.equal(host.ctx.me.account.theme, 'midnight');
  await host.act('newCode');
  assert.match(host.presenters.profile.model(host.ctx).owner.inviteCode, /^[A-Z0-9]{6}$/);
  await host.act('exportData');
  assert.equal(host.ui.dialog, 'export', 'asks for a passphrase first');
  await host.presenters.profile.submitExport('too short', 'too short', false);
  assert.match(host.ui.dialogErr, /at least 10/);
  await host.presenters.profile.submitExport('violet kettle on sunday', 'violet kettle on sunday', false);
  assert.equal(host.files.length, 1);
  assert.match(host.files[0].name, /\.encrypted\.json$/);
  assert.equal(JSON.parse(host.files[0].text).kind, 'encrypted-copy');
  assert.ok(!host.files[0].text.includes(a.username), 'nothing readable');

  // Sign out and back in through the Welcome presenter, with values passed in (no form fields).
  await host.act('askSignOut');
  await host.act('dlgOk');
  assert.equal(host.ctx.me, null);
  await host.presenters.welcome.submitSignin(undefined, a.username, 'wrong-password');
  assert.match(host.ui.err, /don't match/);
  await host.presenters.welcome.submitSignin(undefined, a.username, a.pw);
  assert.equal(host.ctx.me.account.username, a.username);
});

test('phone flow: the storage choice at sign-up keeps a device-only account off the server', async () => {
  const storage = new MemoryStorage();
  let serverCalls = 0;
  const unreachable = new (class extends DAOFactory {
    async init() { serverCalls++; throw Object.assign(new Error('unreachable'), { status: 0 }); }
    async checkConnection() { serverCalls++; return false; }
  })();
  const host = await makeHost(new HybridDAOFactory({ storage, cloud: new SyncedDAOFactory({ storage, remote: unreachable }) }));
  const before = serverCalls;
  await signUp(host, cycleAnswers({ lastPeriod: today() }));
  assert.equal(host.services.storage.kind(), 'device');
  const vm = host.presenters.profile.model(host.ctx);
  assert.equal(vm.noConnections, true, 'no close relationships for device-only accounts');
  assert.equal(serverCalls, before, 'nothing reached the server');
});

test('phone flow, pass 2: library, insights, the pain tracker and the reports', async (t) => {
  const { SampleHistoryService } = await import('../src/service/SampleHistoryService.js');
  const { reportArticle, foodReportArticle, habitReportArticle } = await import('../src/view/ReportView.js');
  const { reportDocument } = await import('../src/view/reportStyles.js');
  const factory = createDAOFactory('localStorage', { storage: new MemoryStorage() });
  const host = await makeHost(factory);
  t.after(() => clearTimeout(host.toastTimer));
  const a = cycleAnswers({ lastPeriod: add(today(), -10) });
  await signUp(host, a);
  await host.act('setPainTracker', { 'data-v': 'any' });
  await new SampleHistoryService(factory, host.services.prediction).generate(host.ctx.me.id);
  await host.render();

  // Library: categories, one category, one article.
  const L = host.presenters.library, lib = L.model(host.ctx, {});
  assert.ok(lib.library.length > 2 && !lib.cat);
  const cat = lib.library[0], sub = cat.subs[0];
  assert.equal(L.model(host.ctx, { a: cat.id }).cat.id, cat.id);
  assert.equal(L.model(host.ctx, { a: cat.id, b: sub.id }).sub.id, sub.id);

  // Insights: the next 7 days, patterns with the health check, one phase.
  const I = host.presenters.insights;
  const week = I.model(host.ctx, {});
  assert.equal(week.kind, 'main');
  assert.equal(week.vm.days.length, 7);
  await host.act('fcToggle', { 'data-i': 0 });
  assert.equal(I.model(host.ctx, {}).vm.days[0].open, true);
  const pats = I.model(host.ctx, { a: 'patterns' }).vm;
  assert.equal(pats.view, 'patterns');
  assert.ok(pats.health && pats.health.rows.length, 'health check rows');
  assert.ok(pats.phases.length >= 4);
  assert.equal(I.model(host.ctx, { a: 'phase', b: pats.phases[0].id }).kind, 'phase');

  // Pain tab: by hour and by month, as data (the phone draws the charts).
  const byHour = I.model(host.ctx, { a: 'pain' }).vm;
  assert.equal(byHour.view, 'pain');
  assert.equal(byHour.pain.view, 'day');
  assert.ok(byHour.pain.vm.usual || byHour.pain.vm.learning, 'a usual pattern or progress toward one');
  const month = I.model(host.ctx, { a: 'pain', b: 'month' }).vm.pain;
  assert.equal(month.view, 'month');
  assert.ok(month.vm.cells.filter(Boolean).length >= 28);

  // Log pain: the sheet for a back-logged day from the month view, saved.
  const day = add(today(), -2);
  await host.act('openPain', { 'data-day': day });
  assert.equal(host.ui.sheet.kind, 'pain');
  const sheet = host.presenters.pain.sheetModel();
  assert.ok(sheet.saveLabel);
  await host.act('painLevel', { 'data-v': 6 });
  await host.act('painSave');
  assert.equal(host.ui.sheet, null);
  const saved = host.ctx.me.pain[day];
  assert.ok(Object.values(saved).some((e) => e.level === 6), 'saved for that day');

  // Reports: each one as a printable document.
  const R = host.presenters.report;
  for (const [vm, article] of [[R.model(host.ctx), reportArticle], [R.foodModel(host.ctx), foodReportArticle], [R.habitModel(host.ctx), habitReportArticle]]) {
    assert.ok(!vm.none);
    const doc = reportDocument('Report', article(vm));
    assert.match(doc, /<article class="rp"/);
    assert.ok(doc.indexOf(a.name) > -1, 'names the person');
  }
  await host.act('reportRange', { 'data-v': 12 });
  assert.equal(R.model(host.ctx).months, 12);
});

test('phone flow: set up from a saved copy on a new device', async (t) => {
  const old = await makeHost(createDAOFactory('localStorage', { storage: new MemoryStorage() }));
  t.after(() => clearTimeout(old.toastTimer));
  const a = cycleAnswers({ lastPeriod: add(today(), -5) });
  await signUp(old, a);
  await old.act('openCheckin', { 'data-day': today() });
  await old.act('ciPeriod', { 'data-v': 'No' });
  old.ui.sheet.text = 'mild headache';
  await old.act('ciSave');
  await old.act('exportData');
  await old.presenters.profile.submitExport('violet kettle on sunday', 'violet kettle on sunday', false);
  const file = old.files[0];

  // A new device: the start screen, "Set up from a saved copy".
  const host = await makeHost(createDAOFactory('localStorage', { storage: new MemoryStorage() }));
  t.after(() => clearTimeout(host.toastTimer));
  const R = host.presenters.restore;
  await host.act('restoreStart');
  await R.loadFile(file.name, '{"not": "ours"}');
  assert.match(R.model().err, /isn't a Menstrual Manager file/);
  await R.loadFile(file.name, file.text);
  assert.equal(R.model().step, 'unlock');
  await R.unlock('the wrong passphrase');
  assert.match(R.model().err, /doesn't open/);
  await R.unlock('violet kettle on sunday');
  const vm = R.model();
  assert.equal(vm.step, 'details');
  assert.equal(vm.summary.name, a.name);
  assert.equal(vm.username, a.username);
  await R.finish(a.username, 'short');
  assert.match(R.model().err, /at least 8/);
  await R.finish(a.username, 'my new password 2');
  assert.equal(host.ui.restore, null);
  assert.equal(host.ctx.me.account.username, a.username);
  assert.equal(host.ctx.me.logs[today()].text, 'mild headache');
  assert.deepEqual(host.routes.slice(-1), ['#/today']);
});

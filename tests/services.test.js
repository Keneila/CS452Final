import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, cycleAnswers } from './helpers.js';
import { today, add } from '../src/util/dates.js';
import { buildCheckin, streakFrom } from '../src/service/CheckinService.js';
import { SampleHistoryService } from '../src/service/SampleHistoryService.js';

test('sign up, sign in and sign out', async () => {
  const { services: s } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ username: 'test.person', lastPeriod: add(today(), -3) }));
  assert.equal(await s.auth.currentAccountId(), null);
  assert.equal(await s.auth.signIn('test.person', 'wrong'), false);
  assert.equal(await s.auth.signIn('nobody', 'secret-pass'), false);
  assert.equal(await s.auth.signIn(' Test.Person ', 'secret-pass'), true, 'usernames ignore case and spaces');
  assert.equal(await s.auth.currentAccountId(), id);
  const session = await s.session.load();
  assert.equal(session.me.name, 'Test Person');
  assert.equal(session.own, true);
  await s.auth.signOut();
  assert.equal(await s.auth.currentAccountId(), null);
});

test('connection requests, approval and viewing', async () => {
  const { services: s } = await makeApp();
  const owner = await s.accounts.create('cycle', cycleAnswers({ name: 'Owner One', lastPeriod: today() }));
  const sup = await s.accounts.create('support', { name: 'Sup Two', username: 'sup.two', pw: 'secret-pass' });
  assert.match(await s.links.request(sup, 'NOPE00', 'Friend'), /doesn't match/);
  const code = await s.accounts.newInviteCode(owner);
  assert.match(await s.links.request(owner, code, 'Friend'), /your own code/);
  assert.equal(await s.links.request(sup, code, 'Friend'), '');
  assert.match(await s.links.request(sup, code, 'Friend'), /already sent/);

  await s.auth.signIn('sup.two', 'secret-pass');
  let view = await s.session.load();
  assert.equal(view.subject, null, 'nothing to see until approved');
  assert.equal(view.openRequests.length, 1);

  await s.links.answer(owner, sup, 'approved');
  view = await s.session.load();
  assert.equal(view.subject.id, owner);
  assert.equal(view.relWithSubject, 'Friend');
  assert.equal(view.own, false);

  await s.links.remove(owner, sup);
  view = await s.session.load();
  assert.equal(view.subject, null);
});

test('check-ins combine AI symptoms with tapped usual ones', () => {
  const log = buildCheckin({ period: 'Yes', flow: 'Heavy', text: ' really bad cramps and a headache ', removed: ['Headache'], picked: ['Mood changes'] }, ['Mood changes']);
  assert.deepEqual(log.symptoms, [{ name: 'Cramps', level: 'Severe' }, { name: 'Mood changes', level: null, mood: true }]);
  assert.equal(log.text, 'really bad cramps and a headache');
});

test('streaks count back from today or yesterday', () => {
  const t = today();
  assert.equal(streakFrom({ [t]: {}, [add(t, -1)]: {}, [add(t, -3)]: {} }), 2);
  assert.equal(streakFrom({ [add(t, -1)]: {}, [add(t, -2)]: {} }), 2);
  assert.equal(streakFrom({}), 0);
});

test('habits remember food groups the person changed', async () => {
  const { services: s, factory } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: today() }));
  const day = add(today(), -1);
  const answers = { food: 'Pizza and salad', fremoved: [], fcats: { pizza: ['Grains', 'Dairy'] }, meds: [], medOther: '', otherOn: false, sleep: '7', ex: 'No', exMin: '', types: [] };
  assert.equal(s.checkins.validateHabits(Object.assign({}, answers, { sleep: '30' })), 'Enter hours of sleep between 0 and 24.');
  await s.checkins.saveHabits(id, day, answers);
  const h = await factory.getHabitDAO().get(id, day);
  assert.deepEqual(h.items[0], { name: 'Pizza', cats: ['Grains', 'Dairy'], user: true });
  assert.deepEqual(await factory.getFoodPreferenceDAO().getAll(id), { pizza: ['Grains', 'Dairy'] });
});

test('sample history (developer command) fills about six months by default', async () => {
  const { services: s, factory } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: add(today(), -10) }));
  await new SampleHistoryService(factory, s.prediction).generate(id);
  const logs = await factory.getCheckinDAO().getAllForAccount(id);
  assert.ok(Object.keys(logs).length > 140, 'about 26 weeks, a few days skipped');
  assert.ok(Object.keys(logs).every((k) => k >= add(today(), -182)));
  assert.equal(await factory.getHabitDAO().get(id, add(today(), -1)), null, 'yesterday is left for the user');
});

test('each account keeps its own color theme', async () => {
  const { services: s, factory } = await makeApp();
  const a = await s.accounts.create('cycle', cycleAnswers({ lastPeriod: today() }));
  const b = await s.accounts.create('cycle', cycleAnswers({ name: 'Other Person', lastPeriod: today() }));
  assert.equal((await factory.getAccountDAO().getById(a)).theme, undefined, 'no choice yet means the default (warm)');
  await s.accounts.setTheme(a, 'midnight');
  assert.equal((await factory.getAccountDAO().getById(a)).theme, 'midnight');
  assert.equal((await factory.getAccountDAO().getById(b)).theme, undefined);
  await assert.rejects(s.accounts.setTheme(a, 'neon'), /Unknown theme/);
});

test('calendar and reminders are switched off for now (FEATURES.calendar)', async () => {
  const { FEATURES } = await import('../src/features.js');
  const { CalendarService } = await import('../src/service/CalendarService.js');
  const { OnboardingPresenter } = await import('../src/presenter/OnboardingPresenter.js');
  assert.equal(FEATURES.calendar, false);
  // Even someone who connected the (demo) calendar before gets no events, so no tips or reminder button.
  assert.deepEqual(new CalendarService().eventsFor({ cal: true }), {});
  const steps = (ob, choose = false) => new OnboardingPresenter({ ui: { ob }, services: { storage: { canChoose: () => choose } } }).steps();
  assert.deepEqual(steps({ role: 'cycle' }), ['role', 'basics', 'cycle', 'periods', 'health', 'goals']);
  assert.deepEqual(steps({ role: 'cycle', edit: true }), ['basics', 'cycle', 'periods', 'health', 'goals']);
  // Where data is kept is asked right after the role, when the app offers the choice; not when editing answers.
  assert.deepEqual(steps({ role: 'cycle' }, true), ['role', 'storage', 'basics', 'cycle', 'periods', 'health', 'goals']);
  assert.deepEqual(steps({ role: 'cycle', edit: true }, true), ['basics', 'cycle', 'periods', 'health', 'goals']);
  assert.deepEqual(steps({ role: 'support' }, true), ['role', 'supportBasics', 'supportCode']);
  // Turning it back on restores everything.
  FEATURES.calendar = true;
  try {
    assert.equal(Object.keys(new CalendarService().eventsFor({ cal: true })).length, 4);
    assert.ok(steps({ role: 'cycle' }).includes('calendar'));
  } finally { FEATURES.calendar = false; }
});

test('browser-only mode builds the same shared summary for supporters', async () => {
  const { services: s } = await makeApp();
  const owner = await s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today(), symptoms: ['Cramps', 'my own thing'] }));
  await s.checkins.saveCheckin(owner, today(), { period: 'Yes', flow: 'Heavy', text: 'private words', removed: [], picked: [] });
  const code = await s.accounts.newInviteCode(owner);
  const sup = await s.accounts.create('support', { name: 'Sam', username: 'sam', pw: 'secret-pass' });
  await s.links.request(sup, code, 'Partner');
  await s.links.answer(owner, sup, 'approved');
  assert.equal(await s.auth.signIn('sam', 'secret-pass'), true);
  const view = await s.session.load();
  assert.equal(view.subject.id, owner);
  assert.deepEqual(view.subject.logs, {});
  assert.ok(!JSON.stringify(view.subject).includes('private words'));
  // Usual symptoms from sign-up are shared for their typical days; a typed-in one is off by default.
  assert.deepEqual(view.subject.shared.likely[today()], ['Cramps']);
  const { shareChoices, DEFAULT_SHARED } = await import('../src/model/sharing.js');
  assert.ok(shareChoices({ symptoms: ['my own thing'] }).includes('my own thing'));
  assert.ok(!DEFAULT_SHARED.includes('my own thing') && !DEFAULT_SHARED.includes('Mood changes'));
});

test('approving a request saves the symptoms chosen on it', async () => {
  const { services: s } = await makeApp();
  const { ConnectionPresenter } = await import('../src/presenter/ConnectionPresenter.js');
  const owner = await s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const code = await s.accounts.newInviteCode(owner);
  const spouse = await s.accounts.create('support', { name: 'Sam', username: 'sam', pw: 'secret-pass' });
  const friend = await s.accounts.create('support', { name: 'Kim', username: 'kim', pw: 'secret-pass' });
  await s.links.request(spouse, code, 'Spouse');
  await s.links.request(friend, code, 'Friend');
  await s.auth.signIn('jane', 'secret-pass');

  const app = { services: s, ui: { approveShare: {} }, ctx: null, toast() {}, render() {} };
  const load = async () => { app.ctx = await s.session.load(); };
  await load();
  const c = new ConnectionPresenter(app), el = (id, v) => ({ getAttribute: (a) => (a === 'data-id' ? id : v) });
  const pending = (id) => app.ctx.ownerLinks.find((l) => l.supporter === id);

  // The request starts with the starting list; friends don't get symptom estimates at all.
  assert.ok(c.shareModel(pending(spouse)).items.find((x) => x.name === 'Cramps').on);
  assert.equal(c.shareModel(pending(friend)).sees, false);

  // Turn cramps off and mood on, then approve: that's what gets saved for this connection.
  await c.actions.approveShareSym(el(spouse, 'Cramps'));
  await c.actions.approveShareSym(el(spouse, 'Mood changes'));
  await c.actions.linkApprove(el(spouse));
  const saved = (await s.links.forOwner(owner)).find((l) => l.supporter === spouse).shared;
  assert.ok(!saved.includes('Cramps') && saved.includes('Mood changes'));
  assert.deepEqual(app.ui.approveShare, {}, 'the draft choice is cleared after approving');

  // After approval the chips change the saved list directly.
  await load();
  await c.actions.linkShareSym(el(spouse, 'Cramps'));
  assert.ok((await s.links.forOwner(owner)).find((l) => l.supporter === spouse).shared.includes('Cramps'));
});

test('download my data: everything about me, no password hash', async () => {
  const { services: s } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  await s.checkins.saveCheckin(id, today(), { period: 'Yes', flow: 'Light', text: 'cramps', removed: [], picked: [] });
  const sup = await s.accounts.create('support', { name: 'Sam', username: 'sam', pw: 'secret-pass' });
  await s.links.request(sup, await s.accounts.newInviteCode(id), 'Spouse');
  await s.links.answer(id, sup, 'approved', ['Cramps']);

  const data = await s.data.exportData(id);
  assert.equal(data.account.username, 'jane');
  assert.equal(data.signUpAnswers.cycleLen, '28');
  assert.equal(data.checkins[today()].flow, 'Light');
  assert.deepEqual(data.peopleWhoSupportMe, [{ name: 'Sam', relationship: 'Spouse', status: 'approved', requested: today(), answered: today(), symptomsTheyMaySee: ['Cramps'] }]);
  assert.ok(!/passwordHash|passwordSalt|"id"/.test(JSON.stringify(data)), 'no hashes or internal ids');
  assert.equal(s.data.exportFileName(data), 'menstrual-manager-jane-' + today() + '.json');
  // A supporter's download lists who they support.
  assert.deepEqual((await s.data.exportData(sup)).peopleISupport.map((l) => l.name), ['Jane Doe']);
});

test('delete my account: needs the password, then removes everything', async () => {
  const { services: s, factory } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  await s.checkins.saveCheckin(id, today(), { period: 'Yes', flow: 'Light', text: 'cramps', removed: [], picked: [] });
  const sup = await s.accounts.create('support', { name: 'Sam', username: 'sam', pw: 'secret-pass' });
  await s.links.request(sup, await s.accounts.newInviteCode(id), 'Spouse');
  await s.links.answer(id, sup, 'approved');
  await s.auth.signIn('sam', 'secret-pass');
  await s.session.load(); // Sam is now viewing Jane
  await s.auth.signIn('jane', 'secret-pass');

  assert.equal(await s.data.deleteAccount(id, ''), 'Enter your password to confirm.');
  assert.equal(await s.data.deleteAccount(id, 'wrong'), 'That password isn\'t right.');
  assert.ok(await s.accounts.getAccount(id), 'still there after a wrong password');

  assert.equal(await s.data.deleteAccount(id, 'secret-pass'), '');
  const d = factory.store.read();
  assert.equal(d.accounts[id], undefined);
  for (const t of ['profiles', 'checkins', 'habits', 'reminders', 'foodPrefs']) assert.equal(d[t][id], undefined, t);
  assert.equal(d.links.length, 0);
  assert.equal(d.session, null, 'signed out');
  assert.equal(d.accounts[sup].viewing, null, 'Sam no longer views her');
  assert.equal(await s.auth.signIn('jane', 'secret-pass'), false);
  // Sam's own account is untouched.
  assert.equal(await s.auth.signIn('sam', 'secret-pass'), true);
  assert.equal((await s.session.load()).subject, null);
});

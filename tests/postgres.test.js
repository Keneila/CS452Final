/* PostgreSQL and API tests. They use a separate test database (TEST_DATABASE_URL, default
   menstrual_manager_test; create it with npm run db:reset:test) and empty its user tables first,
   so your own data is never touched. They are skipped when that database can't be reached.

   Each "browser" below is its own ApiDAOFactory with its own cookie, so two of them act like two
   people on two devices talking to one real server. */
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as seed from '../src/data/contentSeed.js';
import { createPool, TEST_DATABASE_URL } from '../server/db.js';
import { createApp } from '../server/app.js';
import { SessionStore } from '../server/sessions.js';
import { PostgresDAOFactory } from '../src/dao/postgres/PostgresDAOFactory.js';
import { ApiDAOFactory } from '../src/dao/api/ApiDAOFactory.js';
import { createServices } from '../src/service/createServices.js';
import { SampleHistoryService } from '../src/service/SampleHistoryService.js';
import { MemoryStorage, cycleAnswers, legacyHash } from './helpers.js';
import { today, add } from '../src/util/dates.js';

const pool = createPool(TEST_DATABASE_URL);
pool.on('error', () => {});
const factory = new PostgresDAOFactory({ db: pool });
const dbUp = await factory.init().then(() => pool.query('SELECT username FROM account LIMIT 0')).then(() => true, () => false);
const needsDb = dbUp ? {} : { skip: 'test database not reachable or out of date (docker start mm-postgres, then npm run db:reset:test)' };

let server, base;
before(async () => {
  if (!dbUp) return;
  server = createApp(factory, new SessionStore(pool)).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = 'http://localhost:' + server.address().port + '/api';
});
after(async () => { if (server) server.close(); await pool.end(); });
beforeEach(async () => { if (dbUp) await pool.query('TRUNCATE account CASCADE'); });

/** A fresh "browser": its own cookie and its own localStorage for the DAOs that haven't moved yet. */
async function browser() {
  const f = new ApiDAOFactory({ storage: new MemoryStorage(), base });
  await f.init();
  return { f, s: createServices(f), http: f.http };
}
const raw = (path, init) => fetch(base + path, init);

test('Postgres content matches the seed file the browser uses', needsDb, async () => {
  const dao = factory.getContentDAO();
  assert.deepEqual(await dao.getTopics(), seed.TOPICS);
  assert.deepEqual(await dao.getLibrary(), seed.LIBRARY);
  assert.deepEqual(await dao.getStages(), seed.STAGES);
  assert.deepEqual(await dao.getTipLinks(), seed.TIP_LINKS);
});

test('content comes through the API, and only app files are served', needsDb, async () => {
  const { s } = await browser();
  const content = await s.content.load();
  assert.deepEqual(content.library, seed.LIBRARY);
  assert.equal((await raw('/nope')).status, 404);
  assert.equal((await fetch(base.replace('/api', '/server/db.js'))).status, 404, 'server files are not served');
  assert.equal((await fetch(base.replace('/api', '/db/postgres/schema.sql'))).status, 404);
});

test('sign up, sign in and sign out through the server', needsDb, async () => {
  const { s, http } = await browser();
  const answers = cycleAnswers({ name: 'Jane Doe', username: 'Jane', lastPeriod: today(), symptoms: ['Cramps', 'Bloating'] });
  const id = await s.accounts.create('cycle', answers);
  assert.equal(await s.auth.currentAccountId(), id, 'signing up signs you in');
  const me = await s.accounts.getAccount(id);
  assert.equal(me.username, 'jane', 'stored lowercase');
  assert.equal(me.passwordHash, undefined, 'no password hash in API responses');

  // The answers survive the trip into SMALLINT, DATE and TEXT[] columns unchanged.
  const local = await (await import('./helpers.js')).makeApp();
  const localId = await local.services.accounts.create('cycle', Object.assign({}, answers, { username: 'jane.local' }));
  assert.deepEqual(await s.accounts.loadBundle(id).then((b) => b.profile), await local.factory.getProfileDAO().get(localId));

  await s.auth.signOut();
  assert.equal(await s.auth.currentAccountId(), null);
  assert.equal(await s.auth.signIn('jane', 'wrong'), false);
  assert.equal(await s.auth.signIn('nobody', 'secret-pass'), false);
  assert.equal(await s.auth.signIn('JANE', 'secret-pass'), true);
  assert.equal((await s.session.load()).me.name, 'Jane Doe');
  assert.match(http.cookie, /^mm_session=/);

  const other = await browser();
  assert.match(await other.s.accounts.usernameProblem('jane'), /taken/);
  assert.match(await other.s.accounts.usernameProblem('a b'), /3 to 30/);
  assert.equal(await other.s.accounts.usernameProblem('jane2'), '');
});

test('the sign-in cookie is HttpOnly and the table stores only its hash', needsDb, async () => {
  const { s } = await browser();
  await s.accounts.create('cycle', cycleAnswers({ username: 'cookie.test', lastPeriod: today() }));
  const res = await raw('/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'cookie.test', password: 'secret-pass' }) });
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const token = cookie.split(';')[0].split('=')[1];
  const rows = (await pool.query('SELECT token_hash FROM session')).rows.map((r) => r.token_hash);
  assert.ok(rows.length >= 2 && !rows.includes(token), 'raw token is not stored');
});

test('connections work across two browsers, and the server enforces who sees what', needsDb, async () => {
  const jane = await browser(), sam = await browser(), eve = await browser();
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  const eveId = await eve.s.accounts.create('cycle', cycleAnswers({ name: 'Eve', username: 'eve', lastPeriod: today() }));
  const code = await jane.s.accounts.newInviteCode(janeId);

  // Before any connection, Sam can't see Jane at all.
  assert.equal(await sam.s.accounts.getAccount(janeId), null);
  await assert.rejects(sam.f.getProfileDAO().get(janeId), (e) => e.status === 403);

  // Sam asks to connect; both see the pending request, but Sam still can't see Jane's answers.
  assert.equal(await sam.s.links.request(samId, code, 'Spouse'), '');
  assert.equal((await jane.s.session.load()).ownerLinks[0].supporterName, 'Sam Lee');
  let view = await sam.s.session.load();
  assert.equal(view.openRequests.length, 1);
  assert.equal(view.subject, null);
  await assert.rejects(sam.f.getProfileDAO().get(janeId), (e) => e.status === 403);

  // Sam can't approve his own request, view Jane, or change Jane's account.
  await assert.rejects(sam.f.getLinkDAO().update(janeId, samId, { status: 'approved' }), (e) => e.status === 403);
  await assert.rejects(sam.f.getAccountDAO().update(samId, { viewing: janeId }), (e) => e.status === 403);
  await assert.rejects(sam.f.getAccountDAO().update(janeId, { name: 'Hacked' }), (e) => e.status === 403);
  // Nor can he send a request in someone else's name.
  await assert.rejects(sam.f.getLinkDAO().create({ owner: eveId, supporter: janeId, status: 'pending' }), (e) => e.status === 403);

  // Jane approves. Now Sam sees Jane's estimated cycle, but still not her answers.
  await jane.s.links.answer(janeId, samId, 'approved');
  view = await sam.s.session.load();
  assert.equal(view.subject.id, janeId);
  assert.equal(view.relWithSubject, 'Spouse');
  assert.equal(view.subject.shared.L, 28);
  assert.deepEqual(view.subject.profile, {});
  assert.equal(view.subject.account.inviteCode, undefined, 'only id, name and type of other people');
  await assert.rejects(sam.f.getProfileDAO().get(janeId), (e) => e.status === 403);

  // Eve, who isn't connected, still sees nothing of Jane's.
  assert.equal(await eve.s.accounts.getAccount(janeId), null);
  await assert.rejects(eve.f.getProfileDAO().get(janeId), (e) => e.status === 403);
  await assert.rejects(eve.f.getLinkDAO().get(janeId, samId), (e) => e.status === 403);
  await assert.rejects(eve.http.get('/links?owner=' + janeId), (e) => e.status === 403);

  await assert.rejects(eve.http.get('/shared/' + janeId), (e) => e.status === 403);

  // Removing the connection takes the access away again.
  await jane.s.links.remove(janeId, samId);
  assert.equal((await sam.s.session.load()).subject, null);
  await assert.rejects(sam.http.get('/shared/' + janeId), (e) => e.status === 403);
});

/** What a check-in looks like after the trip through the tables: every field present, symptoms as {name, level[, mood]}. */
const normalized = (c) => ({
  period: c.period, flow: c.period === 'Yes' ? c.flow || null : null, text: c.text || '', removed: c.removed || [], picked: c.picked || [],
  symptoms: (c.symptoms || []).map((x) => (x.mood ? { name: x.name, level: x.level || null, mood: true } : { name: x.name, level: x.level || null }))
});

test('check-ins are saved in PostgreSQL and come back the same', needsDb, async () => {
  const { s, f } = await browser();
  const id = await s.accounts.create('cycle', cycleAnswers({ username: 'logger', lastPeriod: today(), symptoms: ['Cramps', 'Headache'] }));

  // Sample history: about 8 weeks in one upload.
  await new SampleHistoryService(f, s.prediction).generate(id);
  const local = await (await import('./helpers.js')).makeApp();
  const sample = await f.getCheckinDAO().getAllForAccount(id);
  assert.ok(Object.keys(sample).length > 30, 'sample history reached the database');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM checkin WHERE account_id = $1', [id])).rows[0].n, Object.keys(sample).length);

  // Today's check-in, through the same service the check-in sheet uses.
  const answers = { period: 'Yes', flow: 'Heavy', text: 'really bad cramps and a headache, feeling moody', removed: ['Headache'], picked: ['Cramps'] };
  const streak = await s.checkins.saveCheckin(id, today(), answers);
  assert.ok(streak >= 1);
  const saved = await f.getCheckinDAO().get(id, today());
  assert.equal(saved.flow, 'Heavy');
  assert.deepEqual(saved.removed, ['Headache']);
  assert.equal(saved.symptoms[0].name, 'Cramps');
  assert.equal(saved.symptoms[0].level, 'Severe');

  // Same answers saved locally give the same record (after filling in missing fields).
  const lid = await local.services.accounts.create('cycle', cycleAnswers({ username: 'logger.local', lastPeriod: today(), symptoms: ['Cramps', 'Headache'] }));
  await local.services.checkins.saveCheckin(lid, today(), answers);
  assert.deepEqual(saved, normalized(await local.factory.getCheckinDAO().get(lid, today())));

  // Saving the day again replaces it, symptoms included.
  await s.checkins.saveCheckin(id, today(), { period: 'No', flow: 'Heavy', text: 'fine', removed: [], picked: [] });
  assert.deepEqual(await f.getCheckinDAO().get(id, today()), { period: 'No', flow: null, text: 'fine', symptoms: [], removed: [], picked: [] });
  assert.equal(await f.getCheckinDAO().get(id, '2001-01-01'), null);

  // The predictor reads them from the database too.
  await s.checkins.saveCheckin(id, today(), answers);
  assert.equal((await s.prediction.forAccount(id)).dayInfo(today()).phase, 'Period');
});

test('check-ins are private: only you can read or save them', needsDb, async () => {
  const jane = await browser(), sam = await browser(), eve = await browser();
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  await eve.s.accounts.create('cycle', cycleAnswers({ name: 'Eve', username: 'eve', lastPeriod: today() }));
  await jane.s.checkins.saveCheckin(janeId, today(), { period: 'Yes', flow: 'Light', text: 'cramps', removed: [], picked: [] });
  const code = await jane.s.accounts.newInviteCode(janeId);
  const samCheckins = sam.f.getCheckinDAO(), eveCheckins = eve.f.getCheckinDAO();

  // Not with a pending request, and not once approved either: supporters get a summary instead.
  await sam.s.links.request(samId, code, 'Spouse');
  await assert.rejects(samCheckins.getAllForAccount(janeId), (e) => e.status === 403);
  await jane.s.links.answer(janeId, samId, 'approved');
  await assert.rejects(samCheckins.getAllForAccount(janeId), (e) => e.status === 403);
  await assert.rejects(samCheckins.get(janeId, today()), (e) => e.status === 403);
  const view = await sam.s.session.load();
  assert.deepEqual(view.subject.logs, {}, 'the supporter screen gets no check-ins');
  assert.equal(view.subject.shared.starts[0], today(), 'only the latest period start');

  // Nobody else can write them, even an approved supporter.
  await assert.rejects(samCheckins.save(janeId, today(), { period: 'No' }), (e) => e.status === 403);
  await assert.rejects(samCheckins.replaceAll(janeId, {}), (e) => e.status === 403);
  await assert.rejects(eveCheckins.getAllForAccount(janeId), (e) => e.status === 403);
  await assert.rejects(eveCheckins.get(janeId, today()), (e) => e.status === 403);
  assert.equal((await jane.f.getCheckinDAO().get(janeId, today())).flow, 'Light');

  // Bad data is refused before it reaches the tables.
  const mine = jane.f.getCheckinDAO();
  await assert.rejects(mine.save(janeId, 'yesterday', { period: 'No' }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, today(), { period: 'Maybe' }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, today(), { period: 'Yes', flow: 'Gushing' }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, today(), { period: 'No', symptoms: [{ name: 'Cramps', level: 'Extreme' }] }), (e) => e.status === 400);
  await assert.rejects(mine.replaceAll(janeId, { '2026-02-30': { period: 'No' } }), (e) => e.status === 400);

});

/** Habits survey answers as the habits sheet holds them. */
const habitAnswers = (o = {}) => Object.assign({ food: 'Oatmeal, a turkey sandwich and some chocolate', fremoved: [], fcats: {}, meds: ['Ibuprofen'], otherOn: true, medOther: 'iron pill', sleep: '7.25', ex: 'Yes', exMin: '25', types: ['Aerobic', 'Yoga'] }, o);

test('habits are saved in PostgreSQL and come back exactly the same', needsDb, async () => {
  const { s, f } = await browser();
  const id = await s.accounts.create('cycle', cycleAnswers({ username: 'habits', lastPeriod: today() }));
  const local = await (await import('./helpers.js')).makeApp();
  const lid = await local.services.accounts.create('cycle', cycleAnswers({ username: 'habits.local', lastPeriod: today() }));

  // A food group corrected by hand is kept as set_by_user; 25 minutes is kept exactly (not rounded to 0.42 h).
  const answers = () => habitAnswers({ fremoved: ['some chocolate'], fcats: { oatmeal: ['Grains', 'Dairy'] } });
  await s.checkins.saveHabits(id, today(), answers());
  await local.services.checkins.saveHabits(lid, today(), answers());
  const saved = await f.getHabitDAO().get(id, today());
  assert.deepEqual(saved, await local.factory.getHabitDAO().get(lid, today()));
  assert.equal(saved.exHrs * 60, 25);
  assert.equal(saved.sleep, 7.25);
  assert.equal(saved.items.find((x) => x.name.toLowerCase() === 'oatmeal').user, true);

  // Saving again replaces the day, foods included; a blank survey keeps nulls.
  await s.checkins.saveHabits(id, today(), habitAnswers({ food: '', meds: [], otherOn: false, sleep: '', ex: null, exMin: '', types: [] }));
  assert.deepEqual(await f.getHabitDAO().get(id, today()), { food: '', items: [], foods: [], fremoved: [], meds: [], medOther: '', sleep: null, ex: null, exHrs: 0, types: [] });

  // Sample history uploads in one go, and the predictor and the person's own screens read it back.
  await new SampleHistoryService(f, s.prediction).generate(id);
  const all = await f.getHabitDAO().getAllForAccount(id);
  assert.ok(Object.keys(all).length > 15, 'sample habits reached the database');
  assert.equal(Object.keys((await s.session.load()).me.habits).length, Object.keys(all).length);
});

test('habits are private: not even an approved supporter can read them', needsDb, async () => {
  const jane = await browser(), sam = await browser();
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  await jane.s.checkins.saveHabits(janeId, today(), habitAnswers());
  await sam.s.links.request(samId, await jane.s.accounts.newInviteCode(janeId), 'Spouse');
  await jane.s.links.answer(janeId, samId, 'approved');

  const samHabits = sam.f.getHabitDAO();
  await assert.rejects(samHabits.getAllForAccount(janeId), (e) => e.status === 403);
  await assert.rejects(samHabits.get(janeId, today()), (e) => e.status === 403);
  await assert.rejects(samHabits.save(janeId, today(), {}), (e) => e.status === 403);
  await assert.rejects(samHabits.replaceAll(janeId, {}), (e) => e.status === 403);
  // Sam's own screen still loads Jane's cycle, without her habits.
  const view = await sam.s.session.load();
  assert.equal(view.subject.id, janeId);
  assert.deepEqual(view.subject.habits, {});

  // Bad data is refused before it reaches the tables.
  const mine = jane.f.getHabitDAO();
  await assert.rejects(mine.save(janeId, today(), { sleep: 30 }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, today(), { ex: 'Maybe' }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, today(), { exHrs: -1 }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, today(), { items: [{ name: '' }] }), (e) => e.status === 400);
  await assert.rejects(mine.save(janeId, 'today', {}), (e) => e.status === 400);
  assert.equal((await mine.get(janeId, today())).medOther, 'iron pill', 'nothing was overwritten');
});

test('food groups corrected by hand are saved in PostgreSQL, follow you to another browser, and stay private', needsDb, async () => {
  const jane = await browser(), sam = await browser();
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });

  // Correcting oatmeal on the habits sheet saves the preference and uses it right away.
  await jane.s.checkins.saveHabits(janeId, today(), habitAnswers({ fcats: { oatmeal: ['Grains', 'Dairy'] } }));
  assert.deepEqual(await jane.f.getFoodPreferenceDAO().getAll(janeId), { oatmeal: ['Grains', 'Dairy'] });

  // On a second browser, the same correction applies to a new day without being made again.
  const laptop = await browser();
  assert.equal(await laptop.s.auth.signIn('jane', 'secret-pass'), true);
  assert.deepEqual((await laptop.s.session.load()).me.foodPrefs, { oatmeal: ['Grains', 'Dairy'] });
  await laptop.s.checkins.saveHabits(janeId, '2026-01-02', habitAnswers({ food: 'oatmeal' }));
  assert.deepEqual((await laptop.f.getHabitDAO().get(janeId, '2026-01-02')).items, [{ name: 'Oatmeal', cats: ['Grains', 'Dairy'], user: true }]);

  // Changing it replaces the groups; "back to the app's guess" removes it.
  await laptop.s.checkins.saveHabits(janeId, '2026-01-03', habitAnswers({ fcats: { oatmeal: ['Grains'], chocolate: ['Sweets'] } }));
  assert.deepEqual(await jane.f.getFoodPreferenceDAO().getAll(janeId), { chocolate: ['Sweets'], oatmeal: ['Grains'] });
  await jane.s.checkins.saveHabits(janeId, '2026-01-04', habitAnswers({ fcats: { oatmeal: null } }));
  assert.deepEqual(await jane.f.getFoodPreferenceDAO().getAll(janeId), { chocolate: ['Sweets'] });

  // Private, even from an approved supporter.
  await sam.s.links.request(samId, await jane.s.accounts.newInviteCode(janeId), 'Spouse');
  await jane.s.links.answer(janeId, samId, 'approved');
  const samPrefs = sam.f.getFoodPreferenceDAO();
  await assert.rejects(samPrefs.getAll(janeId), (e) => e.status === 403);
  await assert.rejects(samPrefs.set(janeId, 'chocolate', ['Protein']), (e) => e.status === 403);
  await assert.rejects(samPrefs.remove(janeId, 'chocolate'), (e) => e.status === 403);
  assert.deepEqual((await sam.s.session.load()).subject.foodPrefs, {});

  // Only real food groups; names are stored lowercase.
  const mine = jane.f.getFoodPreferenceDAO();
  await assert.rejects(mine.set(janeId, 'chocolate', ['Candy']), (e) => e.status === 400);
  await assert.rejects(mine.set(janeId, 'chocolate', 'Sweets'), (e) => e.status === 400);
  await mine.set(janeId, 'Pizza', ['Grains', 'Dairy']);
  assert.deepEqual((await mine.getAll(janeId)).pizza, ['Grains', 'Dairy']);
});

test('supporters get likely symptoms from the server, never the check-ins behind them', needsDb, async () => {
  const jane = await browser(), sam = await browser(), kim = await browser();
  const t = today(), d = (n) => add(t, n);
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: d(-28), symptoms: [] }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  const kimId = await kim.s.accounts.create('support', { name: 'Kim', username: 'kim', pw: 'secret-pass' });
  // Two past cycles (starting 56 and 28 days ago) with cramps and a sad mood on cycle day 2, plus a private note.
  const logs = {};
  [-56, -28].forEach((s) => {
    for (let i = 0; i < 5; i++) logs[d(s + i)] = { period: 'Yes', flow: 'Medium', text: '', symptoms: [] };
    logs[d(s + 1)] = { period: 'Yes', flow: 'Heavy', text: 'secret diary words', symptoms: [{ name: 'Cramps', level: 'Severe' }, { name: 'Sad', mood: true }] };
  });
  logs[d(-20)] = { period: 'No', flow: null, text: '', symptoms: [{ name: 'Headache', level: 'Mild' }] };
  await jane.f.getCheckinDAO().replaceAll(janeId, logs);
  const code = await jane.s.accounts.newInviteCode(janeId);
  await sam.s.links.request(samId, code, 'Spouse');
  await kim.s.links.request(kimId, code, 'Friend');
  await jane.s.links.answer(janeId, samId, 'approved');
  await jane.s.links.answer(janeId, kimId, 'approved');

  // Sam (spouse) sees cramps coming tomorrow, on cycle day 2. Mood is off by default, and a
  // headache logged in only one cycle never shows. No counts, dates of check-ins or notes are sent.
  const summary = await sam.http.get('/shared/' + janeId);
  assert.deepEqual(summary.likely[d(1)], ['Cramps']);
  assert.ok(Object.keys(summary.likely).every((k) => k >= t), 'never past days');
  assert.ok(!Object.values(summary.likely).flat().includes('Headache'));
  const raw = JSON.stringify(summary);
  for (const secret of ['secret diary', 'Heavy', 'Severe', 'Sad', d(-55), d(-56)]) assert.ok(!raw.includes(secret), secret + ' must not be sent');
  assert.deepEqual(Object.keys(summary).sort(), ['L', 'P', 'fertile', 'id', 'likely', 'name', 'paused', 'rough', 'starts']);

  // His screens say it softly.
  const ctx = await sam.s.session.load();
  const note = sam.s.prediction.fromShared(ctx.subject.shared, 'Jane').symptomOutlook(d(1)).note;
  assert.equal(note, 'Based on past cycles, Jane may notice cramps.');
  assert.equal(sam.s.prediction.fromShared(ctx.subject.shared, 'Jane').symptomOutlook(d(-27)).note, '', 'past days get no personal note');

  // Kim is a friend: that view doesn't include "how they might feel", so the server sends none.
  assert.deepEqual((await kim.http.get('/shared/' + janeId)).likely, {});

  // Jane chooses: turning mood on shares it as "Mood changes" (never "Sad"); turning cramps off hides cramps.
  const me = async () => (await jane.s.session.load()).me;
  assert.equal((await jane.s.accounts.shareSettings(await me())).find((x) => x.name === 'Mood changes').on, false);
  await jane.s.accounts.toggleShared(await me(), 'Mood changes');
  await jane.s.accounts.toggleShared(await me(), 'Cramps');
  assert.deepEqual((await sam.http.get('/shared/' + janeId)).likely[d(1)], ['Mood changes']);
  await assert.rejects(sam.f.getAccountDAO().update(janeId, { sharedSymptoms: [] }), (e) => e.status === 403);
});

test('each connection has its own symptom list, chosen at approval and private to the owner', needsDb, async () => {
  const jane = await browser(), sam = await browser(), kim = await browser();
  const t = today(), d = (n) => add(t, n);
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: d(-28), symptoms: [] }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  const kimId = await kim.s.accounts.create('support', { name: 'Kim', username: 'kim', pw: 'secret-pass' });
  const logs = {};
  [-56, -28].forEach((s) => { logs[d(s + 1)] = { period: 'Yes', flow: 'Medium', text: '', symptoms: [{ name: 'Cramps', level: null }, { name: 'Sad', mood: true }] }; });
  await jane.f.getCheckinDAO().replaceAll(janeId, logs);
  const code = await jane.s.accounts.newInviteCode(janeId);
  await sam.s.links.request(samId, code, 'Spouse');
  await kim.s.links.request(kimId, code, 'Parent');

  // Jane shares only mood with Sam, and keeps the starting list (cramps, no mood) for Kim.
  await jane.s.links.answer(janeId, samId, 'approved', ['Mood changes']);
  await jane.s.links.answer(janeId, kimId, 'approved', (await jane.s.accounts.shareSettings((await jane.s.session.load()).me)).filter((x) => x.on).map((x) => x.name));
  assert.deepEqual((await sam.http.get('/shared/' + janeId)).likely[d(1)], ['Mood changes']);
  assert.deepEqual((await kim.http.get('/shared/' + janeId)).likely[d(1)], ['Cramps']);

  // Changing one person's list doesn't touch the other's.
  const ownerLinks = async () => (await jane.s.session.load()).ownerLinks;
  const me = async () => (await jane.s.session.load()).me;
  await jane.s.links.toggleShared(await me(), (await ownerLinks()).find((l) => l.supporter === samId), 'Cramps');
  assert.deepEqual((await sam.http.get('/shared/' + janeId)).likely[d(1)].sort(), ['Cramps', 'Mood changes']);
  assert.deepEqual((await kim.http.get('/shared/' + janeId)).likely[d(1)], ['Cramps']);
  // Nor does changing the starting list for new connections.
  await jane.s.accounts.toggleShared(await me(), 'Cramps');
  assert.deepEqual((await kim.http.get('/shared/' + janeId)).likely[d(1)], ['Cramps']);

  // Supporters can't see or change the owner's choices.
  assert.ok((await sam.s.links.forSupporter(samId)).every((l) => !('shared' in l)));
  assert.equal('shared' in (await sam.f.getLinkDAO().get(janeId, samId)), false);
  await assert.rejects(sam.f.getLinkDAO().update(janeId, samId, { shared: ['Cramps', 'Mood changes', 'Bloating'] }), (e) => e.status === 403);
  await assert.rejects(jane.f.getLinkDAO().update(janeId, samId, { shared: 'Cramps' }), (e) => e.status === 400);
});

test('hourly pain is saved in PostgreSQL and comes back the same as in browser-only mode', needsDb, async () => {
  const { s, f } = await browser();
  const id = await s.accounts.create('cycle', cycleAnswers({ username: 'pain', lastPeriod: today() }));
  const local = await (await import('./helpers.js')).makeApp();
  const lid = await local.services.accounts.create('cycle', cycleAnswers({ username: 'pain.local', lastPeriod: today() }));

  // The setting, through PATCH /accounts.
  await s.pain.setTracker(id, 'any');
  assert.deepEqual(s.pain.settingOf(await s.accounts.getAccount(id)), { on: true, when: 'any' });
  await assert.rejects(f.http.patch('/accounts/' + id, { painTracker: 'sometimes' }), (e) => e.status === 400);

  // Log now, fix an hour, the grid: the same results in both modes.
  const at = new Date(); at.setHours(9, 20, 0, 0);
  for (const [svc, who] of [[s, id], [local.services, lid]]) {
    assert.equal((await svc.pain.logNow(who, { level: 6, took: ['Rest', 'Pain reliever'], reliever: 'Ibuprofen' }, at)).error, '');
    assert.equal(await svc.pain.saveSlot(who, today(), 3, { level: 4 }), '');
    assert.equal(await svc.pain.saveDay(who, add(today(), -1), { 18: { level: 2 }, 0: { level: 1, took: ['Heat pad'] } }), '');
    assert.equal(await svc.pain.saveSlot(who, add(today(), -2), 'peak', { level: 4, took: ['Rest'] }), '');
    assert.equal(await svc.pain.saveDay(who, add(today(), -3), { peak: { level: 3 }, 9: { level: 2 } }), '');
  }
  const remote = await f.getPainDAO().getAllForAccount(id);
  assert.deepEqual(remote, await local.factory.getPainDAO().getAllForAccount(lid));
  assert.deepEqual(remote[today()]['9:00'], { level: 6, took: ['Pain reliever', 'Rest'], reliever: 'Ibuprofen' });

  // Logging again in the same half-hour replaces it, the other half-hour is a second row; clearing
  // removes the row; an empty grid clears the day.
  await s.pain.logNow(id, { level: 2 }, at);
  assert.deepEqual((await f.getPainDAO().get(id, today()))['9:00'], { level: 2, took: [], reliever: null });
  const later = new Date(at); later.setMinutes(50);
  await s.pain.logNow(id, { level: 5 }, later);
  await s.pain.saveSlot(id, today(), 3, null);
  assert.deepEqual(Object.keys(await f.getPainDAO().get(id, today())), ['9:00', '9:30']);
  assert.equal((await f.getPainDAO().get(id, today()))['9:30'].level, 5);
  await s.pain.saveDay(id, add(today(), -1), {});
  assert.equal(await f.getPainDAO().get(id, add(today(), -1)), null);

  // The hour a period started is kept with that day's check-in, and only on period days.
  await s.checkins.saveCheckin(id, today(), { period: 'Yes', flow: 'Light', text: '', removed: [], picked: [], startHour: 7 });
  assert.equal((await f.getCheckinDAO().get(id, today())).startHour, 7);
  await s.checkins.saveCheckin(id, add(today(), -1), { period: 'No', flow: null, text: '', removed: [], picked: [], startHour: 7 });
  assert.ok(!('startHour' in (await f.getCheckinDAO().get(id, add(today(), -1)))));
  await assert.rejects(f.getCheckinDAO().save(id, today(), { period: 'Yes', startHour: 24 }), (e) => e.status === 400);
  await assert.rejects(f.getCheckinDAO().save(id, today(), { period: 'Yes', startHour: 'morning' }), (e) => e.status === 400);

  // Sample history uploads pain in one go, and the patterns learn from it.
  await new SampleHistoryService(f, s.prediction).generate(id);
  const me = (await s.session.load()).me;
  assert.ok(Object.keys(me.pain).length >= 6);
  assert.equal(s.prediction.painFrom(s.prediction.fromData(me.profile, me.logs, me.habits), me.pain).isReady(), true);
});

test('hourly pain is private: not even an approved supporter can read it, and bad data is refused', needsDb, async () => {
  const jane = await browser(), sam = await browser();
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  await jane.s.pain.saveSlot(janeId, today(), 8, { level: 7 });
  await sam.s.links.request(samId, await jane.s.accounts.newInviteCode(janeId), 'Spouse');
  await jane.s.links.answer(janeId, samId, 'approved');

  const samPain = sam.f.getPainDAO();
  await assert.rejects(samPain.getAllForAccount(janeId), (e) => e.status === 403);
  await assert.rejects(samPain.get(janeId, today()), (e) => e.status === 403);
  await assert.rejects(samPain.saveSlot(janeId, today(), 8, { level: 0 }), (e) => e.status === 403);
  await assert.rejects(samPain.saveSlot(janeId, today(), 8, null), (e) => e.status === 403);
  await assert.rejects(samPain.saveDay(janeId, today(), {}), (e) => e.status === 403);
  await assert.rejects(samPain.replaceAll(janeId, {}), (e) => e.status === 403);
  const view = await sam.s.session.load();
  assert.deepEqual(view.subject.pain, {});
  assert.ok(!JSON.stringify(view.subject.shared).includes('"level"'));
  // Sam's account settings call can't turn Jane's tracker on or off either.
  await assert.rejects(sam.f.http.patch('/accounts/' + janeId, { painTracker: null }), (e) => e.status === 403);

  // Bad data is refused before it reaches the table.
  const mine = jane.f.getPainDAO();
  await assert.rejects(mine.saveSlot(janeId, today(), 24, { level: 1 }), (e) => e.status === 400);
  await assert.rejects(mine.saveSlot(janeId, today(), '8:45', { level: 1 }), (e) => e.status === 400);
  await assert.rejects(mine.saveSlot(janeId, today(), 8, { level: 11 }), (e) => e.status === 400);
  await assert.rejects(mine.saveSlot(janeId, today(), 8, { level: 3, took: ['Wine'] }), (e) => e.status === 400);
  await assert.rejects(mine.saveDay(janeId, today(), { '8:15': { level: 3 } }), (e) => e.status === 400);
  await assert.rejects(mine.saveDay(janeId, 'today', {}), (e) => e.status === 400);
  await assert.rejects(mine.replaceAll(janeId, { [today()]: { 8: { level: 'high' } } }), (e) => e.status === 400);
  assert.deepEqual(await mine.get(janeId, today()), { '8:00': { level: 7, took: [], reliever: null } }, 'nothing was overwritten');
  assert.equal((await raw('/pain/' + janeId)).status, 401, 'signed out: no access');
});

test('download my data and delete my account through the server', needsDb, async () => {
  const jane = await browser(), sam = await browser(), eve = await browser();
  const janeId = await jane.s.accounts.create('cycle', cycleAnswers({ name: 'Jane Doe', username: 'jane', lastPeriod: today() }));
  const samId = await sam.s.accounts.create('support', { name: 'Sam Lee', username: 'sam', pw: 'secret-pass' });
  await eve.s.accounts.create('cycle', cycleAnswers({ name: 'Eve', username: 'eve', lastPeriod: today() }));
  await jane.s.checkins.saveCheckin(janeId, today(), { period: 'Yes', flow: 'Light', text: 'cramps', removed: [], picked: [] });
  await jane.s.checkins.saveHabits(janeId, today(), { food: 'oatmeal', fremoved: [], fcats: { oatmeal: ['Grains'] }, meds: [], otherOn: false, medOther: '', sleep: '8', ex: 'No', exMin: '', types: [] });
  await sam.s.links.request(samId, await jane.s.accounts.newInviteCode(janeId), 'Spouse');
  await jane.s.links.answer(janeId, samId, 'approved', ['Cramps']);
  await jane.s.pain.setTracker(janeId, 'period');
  await jane.s.pain.saveSlot(janeId, today(), 8, { level: 7, took: ['Heat pad'] });

  // The download has everything, from the database, and nothing secret.
  const data = await jane.s.data.exportData(janeId);
  assert.equal(data.checkins[today()].flow, 'Light');
  assert.equal(data.habits[today()].sleep, 8);
  assert.deepEqual(data.foodGroupCorrections, { oatmeal: ['Grains'] });
  assert.deepEqual(data.hourlyPain, { tracker: 'period', byDayAndTime: { [today()]: { '8:00': { level: 7, took: ['Heat pad'], reliever: null } } } });
  assert.equal(data.peopleWhoSupportMe[0].name, 'Sam Lee');
  assert.ok(!/password|token/i.test(JSON.stringify(data)));
  // Sam's download lists Jane, but not the symptom list she chose for him.
  const samData = await sam.s.data.exportData(samId);
  assert.deepEqual(samData.peopleISupport.map((l) => l.name), ['Jane Doe']);
  assert.ok(!('symptomsTheyMaySee' in samData.peopleISupport[0]));

  // Only Jane can delete Jane, and only with her password.
  await assert.rejects(eve.http.delete('/accounts/' + janeId, { password: 'secret-pass' }), (e) => e.status === 403);
  assert.equal(await jane.s.data.deleteAccount(janeId, 'wrong'), 'That password isn\'t right.');
  const count = async (sql) => (await pool.query(sql, [janeId])).rows[0].n;
  assert.equal(await count('SELECT count(*)::int AS n FROM checkin WHERE account_id = $1'), 1);

  assert.equal(await jane.s.data.deleteAccount(janeId, 'secret-pass'), '');
  for (const t of ['account WHERE id', 'cycle_profile WHERE account_id', 'checkin WHERE account_id', 'checkin_symptom WHERE account_id', 'habit_log WHERE account_id',
    'habit_food WHERE account_id', 'pain_entry WHERE account_id', 'pain_peak WHERE account_id', 'food_group_override WHERE account_id', 'session WHERE account_id', 'support_link WHERE owner_id']) {
    assert.equal(await count('SELECT count(*)::int AS n FROM ' + t + ' = $1'), 0, t);
  }
  assert.equal(await jane.s.auth.currentAccountId(), null, 'signed out');
  assert.equal(await jane.s.auth.signIn('jane', 'secret-pass'), false);
  // Sam keeps his account but loses access, and the username is free again.
  assert.equal((await sam.s.session.load()).subject, null);
  assert.equal(await sam.s.auth.currentAccountId(), samId);
  assert.equal(await sam.s.accounts.usernameProblem('jane'), '');
});

test('stronger sign-in: password rules, wrong-password limits, hash upgrades, signing out other devices', needsDb, async () => {
  const signUp = (username, password) => raw('/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: { id: 'u' + username.replace(/\W/g, '') + 'x1', type: 'support', name: 'X', username }, password }) });
  assert.equal((await signUp('weakpw', 'short')).status, 400);
  assert.equal((await signUp('commonpw', 'password123')).status, 400);
  assert.equal((await signUp('samename', 'samename')).status, 400);
  assert.equal((await signUp('goodpw', 'purple otter tea')).status, 201);

  // Five wrong passwords pause that username for 15 minutes, even for the right password.
  const a = await browser();
  await a.s.accounts.create('cycle', cycleAnswers({ username: 'lock.me', lastPeriod: today() }));
  await a.s.auth.signOut();
  for (let i = 0; i < 5; i++) assert.equal(await a.s.auth.signIn('lock.me', 'wrong-guess'), false);
  await assert.rejects(a.s.auth.signIn('lock.me', 'secret-pass'), (e) => e.status === 429 && /Wait 15 minutes/.test(e.message));
  const res = await raw('/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'lock.me', password: 'secret-pass' }) });
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get('retry-after')) > 800);
  assert.equal(await a.s.auth.signIn('goodpw', 'purple otter tea'), true, 'other usernames still work');

  // An account from before the stronger hashing signs in and gets upgraded.
  const b = await browser();
  const id = await b.s.accounts.create('cycle', cycleAnswers({ username: 'old.hash', lastPeriod: today() }));
  const old = legacyHash('secret-pass');
  await pool.query('UPDATE account SET password_hash = $2, password_salt = $3 WHERE id = $1', [id, old.hash, old.salt]);
  await b.s.auth.signOut();
  assert.equal(await b.s.auth.signIn('old.hash', 'secret-pass'), true);
  assert.match((await pool.query('SELECT password_hash FROM account WHERE id = $1', [id])).rows[0].password_hash, /^pbkdf2\$600000\$/);

  // Signed in on three devices; signing out the others leaves only this one.
  const phone = await browser(), laptop = await browser();
  assert.equal(await phone.s.auth.signIn('old.hash', 'secret-pass'), true);
  assert.equal(await laptop.s.auth.signIn('old.hash', 'secret-pass'), true);
  assert.equal(await b.s.auth.signOutOthers(), 2);
  assert.equal(await phone.s.auth.currentAccountId(), null);
  assert.equal(await laptop.s.auth.currentAccountId(), null);
  assert.equal(await b.s.auth.currentAccountId(), id);

  // The delete-account password has the same limit.
  for (let i = 0; i < 5; i++) assert.equal(await b.s.data.deleteAccount(id, 'wrong-guess'), 'That password isn\'t right.');
  assert.match(await b.s.data.deleteAccount(id, 'secret-pass'), /Too many wrong passwords/);
  assert.equal(await b.s.auth.currentAccountId(), id, 'still there');
});

test('the API refuses unsigned, non-JSON and invalid requests', needsDb, async () => {
  assert.equal((await raw('/accounts/u12345')).status, 401);
  assert.equal((await raw('/links?owner=x')).status, 401);
  const form = await raw('/session', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'username=a&password=b' });
  assert.equal(form.status, 415, 'plain form posts are refused');
  const bad = await raw('/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ account: { id: 'u12345', type: 'cycle', name: 'X', username: 'no spaces allowed' }, password: 'secret-pass' }) });
  assert.equal(bad.status, 400);
  assert.equal((await raw('/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' })).status, 400);
});

test('the API factory explains when the server is down', async () => {
  const down = () => Promise.reject(new TypeError('fetch failed'));
  const f = new ApiDAOFactory({ storage: new MemoryStorage(), fetch: down });
  await assert.rejects(f.init(), /Could not reach the server/);
});

test('the API factory keeps reminders in localStorage for now', () => {
  const f = new ApiDAOFactory({ storage: new MemoryStorage() });
  assert.equal(f.getCheckinDAO().constructor.name, 'ApiCheckinDAO');
  assert.equal(f.getHabitDAO().constructor.name, 'ApiHabitDAO');
  assert.equal(f.getReminderDAO().constructor.name, 'LocalReminderDAO');
  assert.equal(f.getFoodPreferenceDAO().constructor.name, 'ApiFoodPreferenceDAO');
  assert.equal(f.getAccountDAO().constructor.name, 'ApiAccountDAO');
  assert.equal(f.getProfileDAO().constructor.name, 'ApiProfileDAO');
});

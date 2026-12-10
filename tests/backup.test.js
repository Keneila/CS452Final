/* Saving a copy of your data (encrypted with a passphrase) and setting up from it on another device. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStorage, cycleAnswers, FakeServer } from './helpers.js';
import { createDAOFactory } from '../src/dao/createDAOFactory.js';
import { HybridDAOFactory } from '../src/dao/hybrid/HybridDAOFactory.js';
import { SyncedDAOFactory } from '../src/dao/sync/SyncedDAOFactory.js';
import { createServices } from '../src/service/createServices.js';
import { SampleHistoryService } from '../src/service/SampleHistoryService.js';
import { today, add } from '../src/util/dates.js';

const PASS = 'violet kettle on sunday';

async function device(kind = 'localStorage') {
  const factory = createDAOFactory(kind, { storage: new MemoryStorage() });
  await factory.init();
  return { factory, s: createServices(factory) };
}

/** Someone with a few weeks of logs, settings and food corrections. */
async function personWithHistory() {
  const d = await device();
  const a = cycleAnswers({ name: 'Ana Ruiz', lastPeriod: add(today(), -12), symptoms: ['Cramps', 'Headache'] });
  const id = await d.s.accounts.create('cycle', a);
  await d.s.auth.signIn(a.username, a.pw);
  await d.s.pain.setTracker(id, 'any');
  await new SampleHistoryService(d.factory, d.s.prediction).generate(id);
  await d.s.accounts.setTheme(id, 'tide');
  await d.factory.getFoodPreferenceDAO().set(id, 'turkey sandwich', ['Protein', 'Grains']);
  await d.factory.getAccountDAO().update(id, { dismissedFlags: ['pain-rising:2026-11-01'] });
  return Object.assign(d, { id, a });
}

async function everything(f, id) {
  const account = await f.getAccountDAO().getById(id);
  return {
    profile: await f.getProfileDAO().get(id), checkins: await f.getCheckinDAO().getAllForAccount(id), habits: await f.getHabitDAO().getAllForAccount(id),
    pain: await f.getPainDAO().getAllForAccount(id), foodPrefs: await f.getFoodPreferenceDAO().getAll(id),
    settings: { theme: account.theme, painTracker: account.painTracker, dismissedFlags: account.dismissedFlags }
  };
}

test('an encrypted copy restores everything on another device', async () => {
  const old = await personWithHistory();
  assert.match((await old.s.backup.saveCopy(old.id, 'short', 'short')).error, /at least 10/);
  assert.match((await old.s.backup.saveCopy(old.id, PASS, PASS + '!')).error, /don't match/);
  const copy = await old.s.backup.saveCopy(old.id, PASS, PASS);
  assert.match(copy.name, /\.encrypted\.json$/);
  assert.ok(!copy.text.includes('Ana Ruiz') && !copy.text.includes('Cramps'), 'nothing readable in the file');

  const fresh = await device();
  assert.equal((await fresh.s.backup.open(copy.text)).status, 'locked');
  assert.match((await fresh.s.backup.open(copy.text, 'violet kettle on monday')).error, /doesn't open/);
  const opened = await fresh.s.backup.open(copy.text, PASS);
  assert.equal(opened.status, 'ok');
  assert.equal(opened.summary.name, 'Ana Ruiz');
  assert.match(opened.summary.lines[0], /^\d+ check-ins$/);

  assert.equal(await fresh.s.backup.restore(opened.data, 'ana.new', 'a new password 1'), '');
  const id = await fresh.s.auth.currentAccountId();
  assert.ok(id, 'signed in after restoring');
  const before = await everything(old.factory, old.id), after = await everything(fresh.factory, id);
  for (const k of ['profile', 'checkins', 'habits', 'pain', 'foodPrefs', 'settings']) assert.deepEqual(after[k], before[k], k + ' came back the same');
  assert.equal(await fresh.s.auth.signIn('ana.new', 'a new password 1'), true, 'the new password works');
});

test('a plain copy works too, and an edited file is refused before anything is saved', async () => {
  const old = await personWithHistory();
  const plain = await old.s.backup.saveCopy(old.id, null);
  assert.ok(plain.text.includes('Ana Ruiz'), 'readable');
  const fresh = await device();
  const opened = await fresh.s.backup.open(plain.text);
  assert.equal(opened.status, 'ok');
  assert.equal(opened.encrypted, false);

  const edited = JSON.parse(plain.text), day = Object.keys(edited.checkins)[0];
  edited.checkins[day].flow = 'Rivers';
  const bad = await fresh.s.backup.open(JSON.stringify(edited));
  assert.equal(bad.status, 'error');
  assert.match(bad.error, new RegExp('Check-ins for ' + day + ': Unknown flow'));
  assert.match((await fresh.s.backup.open('{"hello": 1}')).error, /isn't a Menstrual Manager file/);
  assert.match(await fresh.s.backup.restore(edited, 'ana.two', 'a new password 1'), /Unknown flow/);
  assert.equal(await fresh.factory.getAccountDAO().usernameTaken('ana.two'), false, 'nothing was created');
});

test('restoring needs a free username and a good password', async () => {
  const old = await personWithHistory();
  const opened = await old.s.backup.open((await old.s.backup.saveCopy(old.id, null)).text);
  assert.match(await old.s.backup.restore(opened.data, old.a.username, 'a new password 1'), /taken/);
  assert.match(await old.s.backup.restore(opened.data, 'ana.three', 'short'), /at least 8/);
});

test('a copy can be restored into the beta, one day at a time', async () => {
  const old = await personWithHistory();
  const text = (await old.s.backup.saveCopy(old.id, PASS, PASS)).text;
  const storage = new MemoryStorage(), server = new FakeServer();
  const factory = new HybridDAOFactory({ storage, cloud: new SyncedDAOFactory({ storage, remote: server }) });
  await factory.init();
  const s = createServices(factory);
  await s.storage.use('cloud');
  const opened = await s.backup.open(text, PASS);
  // The fake server doesn't sign new accounts in the way the real one does; do it for it.
  const create = server.real.getAccountDAO().create.bind(server.real.getAccountDAO());
  server.real.getAccountDAO().create = async (acc, pw) => { await create(acc, pw); await server.real.getSessionDAO().signIn(acc.username, pw); };
  assert.equal(await s.backup.restore(opened.data, 'ana.beta', 'a new password 1'), '');
  const id = await server.real.getSessionDAO().getCurrentAccountId();
  const before = await everything(old.factory, old.id), after = await everything(server.real, id);
  for (const k of ['checkins', 'habits', 'pain', 'foodPrefs']) assert.deepEqual(after[k], before[k], k + ' are on the server');
});

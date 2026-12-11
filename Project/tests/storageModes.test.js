/* Where data is kept: on this device only, or the beta (the server, with an offline copy).
   The "server" here is a LocalStorageDAOFactory in its own storage, behind a switch that makes
   every call fail the way the browser's Api DAOs do when the server can't be reached. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStorage, cycleAnswers, FakeServer } from './helpers.js';
import { HybridDAOFactory } from '../src/dao/hybrid/HybridDAOFactory.js';
import { SyncedDAOFactory, MIRROR_KEY, OUTBOX_KEY } from '../src/dao/sync/SyncedDAOFactory.js';
import { createServices } from '../src/service/createServices.js';
import { today, add } from '../src/util/dates.js';

async function makeHybrid() {
  const storage = new MemoryStorage(), server = new FakeServer();
  const factory = new HybridDAOFactory({ storage, cloud: new SyncedDAOFactory({ storage, remote: server }) });
  await factory.init();
  return { storage, server, factory, s: createServices(factory) };
}

/** Signs up through the services, as the sign-up screen does. */
async function signUp(s, kind, over = {}) {
  await s.storage.use(kind);
  const a = cycleAnswers(Object.assign({ lastPeriod: add(today(), -3) }, over));
  const id = await s.accounts.create('cycle', a);
  assert.equal(await s.auth.signIn(a.username, a.pw, kind === 'device' ? 'device' : 'any'), true);
  return { id, a };
}

const checkin = (text) => ({ period: 'No', flow: null, text, symptoms: [] });

test('on this device only: nothing reaches the server, not even sign-in', async () => {
  const { server, s, storage } = await makeHybrid();
  await s.storage.use('device');
  const before = server.calls;
  const { id, a } = await signUp(s, 'device');
  await s.session.load();
  assert.equal(server.calls, before, 'no calls to the server');
  assert.equal(s.storage.kind(), 'device');
  assert.equal(await server.real.getAccountDAO().getById(id), null);

  await s.auth.signOut();
  // A mistyped username on a device-only device is not sent to the server.
  assert.equal(await s.auth.signIn('not-' + a.username, a.pw, 'device'), false);
  assert.equal(server.calls, before);
  assert.equal(await s.auth.signIn(a.username, a.pw, 'device'), true);

  // The next start opens on the device side without contacting the server.
  const again = new HybridDAOFactory({ storage, cloud: new SyncedDAOFactory({ storage, remote: server }) });
  await again.init();
  assert.equal(again.storageKind(), 'device');
  assert.equal(server.calls, before);
});

test('beta account offline: reads from the copy, queues changes, sends them when back', async () => {
  const { server, s, factory } = await makeHybrid();
  const { id } = await signUp(s, 'cloud');
  const day1 = add(today(), -1), day0 = today();
  await factory.getCheckinDAO().save(id, day1, checkin('online day'));
  await s.session.load(); // reads fill the offline copy

  server.offline = true;
  const view = await s.session.load();
  assert.equal(view.me.id, id, 'still signed in offline');
  assert.equal(view.me.logs[day1].text, 'online day');
  assert.equal(s.storage.status().online, false);

  await factory.getCheckinDAO().save(id, day0, checkin('offline day'));
  await factory.getAccountDAO().update(id, { theme: 'tide' });
  assert.equal(s.storage.status().pending, 2);
  assert.equal((await s.session.load()).me.logs[day0].text, 'offline day', 'shown right away');
  assert.equal(await server.real.getCheckinDAO().get(id, day0), null, 'not on the server yet');
  // Things involving other people wait for a connection.
  await assert.rejects(s.accounts.newInviteCode(id), (e) => e.offline === true);
  await assert.rejects(s.links.request(id, 'ABCDEF', 'Friend'), (e) => e.offline === true);

  server.offline = false;
  assert.equal(await s.storage.checkConnection(), true);
  assert.equal(s.storage.status().pending, 0);
  assert.equal((await server.real.getCheckinDAO().get(id, day0)).text, 'offline day');
  assert.equal((await server.real.getAccountDAO().getById(id)).theme, 'tide');
});

test('signing out removes the offline copy; offline, the server session ends once it can be reached', async () => {
  const { server, s, storage, factory } = await makeHybrid();
  const { id } = await signUp(s, 'cloud');
  await factory.getCheckinDAO().save(id, today(), checkin('private note'));
  await s.session.load();
  assert.match(storage.getItem(MIRROR_KEY), /private note/);

  server.offline = true;
  await s.session.load();
  await factory.getCheckinDAO().save(id, add(today(), -2), checkin('unsent'));
  await s.auth.signOut();
  assert.equal(storage.getItem(MIRROR_KEY), null, 'offline copy gone');
  assert.doesNotMatch(storage.getItem(OUTBOX_KEY) || '', /unsent/, 'unsent changes gone too');
  assert.equal(await s.auth.currentAccountId(), null);

  assert.equal(await server.real.getSessionDAO().getCurrentAccountId(), id, 'the server still has the session');
  server.offline = false;
  await s.storage.checkConnection();
  assert.equal(await server.real.getSessionDAO().getCurrentAccountId(), null, 'ended once back online');
});

test('another person signing in on the same device never sees the last person\'s offline copy', async () => {
  const { server, s, storage, factory } = await makeHybrid();
  const first = await signUp(s, 'cloud', { name: 'First Person' });
  await factory.getCheckinDAO().save(first.id, today(), checkin('first person note'));
  await s.session.load();
  // The server session ends some other way (e.g. "sign out on other devices"), then someone else signs in.
  await server.real.getSessionDAO().signOut();
  const second = cycleAnswers({ name: 'Second Person', lastPeriod: today() });
  await server.real.getAccountDAO().create({ id: 'usecond1', type: 'cycle', username: second.username, name: second.name, created: today(), inviteCode: null, viewing: 'usecond1' }, second.pw);
  assert.equal(await s.auth.signIn(second.username, second.pw), true);
  await s.session.load();
  assert.doesNotMatch(storage.getItem(MIRROR_KEY), /first person note/);
});

test('joining the beta later moves everything to the server', async () => {
  const { server, s, factory } = await makeHybrid();
  const { id, a } = await signUp(s, 'device');
  const d = add(today(), -1);
  await factory.getCheckinDAO().save(id, d, checkin('logged on device'));
  await factory.getHabitDAO().save(id, d, { food: 'toast', items: [], foods: [], meds: [], medOther: '', sleep: 7, ex: 'No', exHrs: 0, types: [] });
  await factory.getPainDAO().saveSlot(id, d, '9:00', { level: 4, took: [], reliever: null });
  await factory.getFoodPreferenceDAO().set(id, 'toast', ['Grains']);
  await s.accounts.setTheme(id, 'midnight');

  assert.equal(await s.storage.joinBeta(id, a.username, 'wrong-password'), 'That password isn\'t right.');
  server.offline = true;
  assert.match(await s.storage.joinBeta(id, a.username, a.pw), /can't reach/);
  assert.equal(await server.real.getAccountDAO().getById(id), null);
  server.offline = false;

  assert.equal(await s.storage.joinBeta(id, a.username, a.pw), '');
  assert.equal(s.storage.kind(), 'cloud');
  const r = server.real;
  assert.equal((await r.getCheckinDAO().get(id, d)).text, 'logged on device');
  assert.equal((await r.getHabitDAO().get(id, d)).food, 'toast');
  assert.equal((await r.getPainDAO().get(id, d))['9:00'].level, 4);
  assert.deepEqual(await r.getFoodPreferenceDAO().getAll(id), { toast: ['Grains'] });
  assert.equal((await r.getAccountDAO().getById(id)).theme, 'midnight');
  assert.equal(await factory.device.getAccountDAO().getById(id), null, 'no longer kept only on the device');
  assert.equal((await s.session.load()).me.id, id, 'still signed in');
});

test('moving back to this device only deletes the account from the server', async () => {
  const { server, s, factory } = await makeHybrid();
  const { id, a } = await signUp(s, 'cloud');
  const d = add(today(), -1);
  await factory.getCheckinDAO().save(id, d, checkin('in the beta'));

  assert.equal(await s.storage.leaveBeta(id, 'wrong-password'), 'That password isn\'t right.');
  assert.ok(await server.real.getAccountDAO().getById(id), 'nothing deleted');
  assert.equal(await factory.device.getAccountDAO().getById(id), null, 'nothing copied');

  assert.equal(await s.storage.leaveBeta(id, a.pw), '');
  assert.equal(s.storage.kind(), 'device');
  assert.equal(await server.real.getAccountDAO().getById(id), null, 'gone from the server');
  assert.equal((await factory.device.getCheckinDAO().get(id, d)).text, 'in the beta');
  const before = server.calls;
  assert.equal((await s.session.load()).me.id, id);
  assert.equal(server.calls, before, 'and the app no longer contacts the server');
});

test('close relationship accounts always use the beta', async () => {
  const { s } = await makeHybrid();
  await s.storage.use('cloud');
  const id = await s.accounts.create('support', { name: 'Sup', username: 'sup.person', pw: 'secret-pass' });
  assert.match(await s.storage.leaveBeta(id, 'secret-pass'), /stay in the beta/);
});

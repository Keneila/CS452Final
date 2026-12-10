import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStorage, makeApp } from './helpers.js';
import { AccountDAO } from '../src/dao/interfaces/AccountDAO.js';
import { DAOFactory } from '../src/dao/DAOFactory.js';
import { createDAOFactory } from '../src/dao/createDAOFactory.js';
import { LEGACY_KEY } from '../src/dao/local/migrateLegacy.js';
import { STORE_KEY } from '../src/dao/local/LocalStore.js';

test('interfaces reject until implemented', async () => {
  await assert.rejects(new AccountDAO().getById('x'), /not implemented/);
  assert.throws(() => new DAOFactory().getLinkDAO(), /not implemented/);
});

test('the postgres factory explains that it needs a server', async () => {
  await assert.rejects(createDAOFactory('postgres').init(), /needs a server/);
});

test('local DAOs save, copy and persist', async () => {
  const { factory, storage } = await makeApp();
  const accounts = factory.getAccountDAO(), checkins = factory.getCheckinDAO();
  await accounts.create({ id: 'a1', type: 'cycle', username: 'aaa', name: 'A', inviteCode: 'ABC123' }, 'pw12');
  const got = await accounts.getById('a1');
  assert.equal(got.passwordHash, undefined, 'password hashes are never handed out');
  got.name = 'changed without saving';
  assert.equal((await accounts.getById('a1')).name, 'A', 'callers get copies');
  assert.equal((await accounts.findByInviteCode('ABC123')).id, 'a1');
  assert.equal(await accounts.usernameTaken('aaa'), true);
  await assert.rejects(accounts.create({ id: 'a2', type: 'cycle', username: 'aaa', name: 'B' }, 'pw12'), /taken/);
  assert.equal(await factory.getSessionDAO().signIn('aaa', 'pw12'), 'a1');
  await checkins.save('a1', '2026-01-02', { period: 'Yes', symptoms: [] });
  assert.equal((await checkins.get('a1', '2026-01-02')).period, 'Yes');
  assert.ok(JSON.parse(storage.getItem(STORE_KEY)).checkins.a1['2026-01-02'], 'written to storage');
});

test('links are unique per owner and supporter', async () => {
  const links = (await makeApp()).factory.getLinkDAO();
  await links.create({ owner: 'o', supporter: 's', status: 'pending' });
  await assert.rejects(links.create({ owner: 'o', supporter: 's', status: 'pending' }));
  await links.update('o', 's', { status: 'approved' });
  assert.equal((await links.get('o', 's')).status, 'approved');
  assert.equal((await links.getBySupporter('s')).length, 1);
  await links.delete('o', 's');
  assert.equal(await links.get('o', 's'), null);
});

test('old prototype data is moved over with hashed passwords', async () => {
  const storage = new MemoryStorage();
  storage.setItem(LEGACY_KEY, JSON.stringify({
    accounts: { u1: { id: 'u1', type: 'cycle', name: 'Jane', pw: 'test', profile: { cycleLen: '28' }, logs: { '2026-01-01': { period: 'Yes' } }, habits: {}, reminders: {}, foodCats: { pizza: ['Grains'] }, inviteCode: 'JANE22', viewing: 'u1' } },
    links: [{ owner: 'u1', supporter: 'u2', rel: 'Friend', status: 'pending', at: '2026-01-01', seen: true }],
    session: 'u1'
  }));
  const { services, factory } = await makeApp(storage);
  assert.equal(storage.getItem(LEGACY_KEY), null, 'old plain-text entry removed');
  const a = await factory.getAccountDAO().getById('u1');
  assert.equal(a.pw, undefined);
  assert.equal(a.username, 'jane', 'old accounts get a username from their name');
  assert.ok(JSON.parse(storage.getItem(STORE_KEY)).accounts.u1.passwordHash, 'stored hashed');
  assert.equal(await services.auth.signIn('jane', 'test'), true);
  assert.equal(await services.auth.signIn('jane', 'wrong'), false);
  assert.deepEqual(await factory.getFoodPreferenceDAO().getAll('u1'), { pizza: ['Grains'] });
  assert.equal((await factory.getCheckinDAO().get('u1', '2026-01-01')).period, 'Yes');
});

test('content comes through the content DAO', async () => {
  const content = await (await makeApp()).services.content.load();
  assert.ok(content.library.length > 0);
  assert.equal(content.topic('cramps').title, 'Cramps');
  assert.deepEqual(content.tipLink('supplies', 'Period'), ['basics/products', 'period products']);
  assert.deepEqual(content.tipLink('feel', 'Luteal'), ['phases/luteal', 'the luteal phase']);
  assert.ok(content.explanations('p1', true).help, 'supporters fall back to the self text');
});

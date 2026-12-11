/* Password rules, hashing upgrades and the wrong-password limiter (no database needed). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordProblem, hashPassword, verifyPassword, needsRehash, ITERATIONS, setHashRounds, hashRounds } from '../src/util/passwords.js';
import { FailureLimiter, tooManyMessage } from '../server/limits.js';
import { makeApp, cycleAnswers, legacyHash } from './helpers.js';

test('rules for new passwords', () => {
  assert.match(passwordProblem('short'), /at least 8/);
  assert.match(passwordProblem('x'.repeat(201)), /at most 200/);
  assert.match(passwordProblem('Jane.Doe', 'jane.doe'), /same as your username/);
  assert.match(passwordProblem('Password123'), /most common/);
  assert.equal(passwordProblem('purple otter tea', 'jane'), '');
});

test('hashes record their rounds; older ones still work and get flagged for an upgrade', async () => {
  const h = await hashPassword('purple otter tea');
  assert.match(h.hash, new RegExp('^pbkdf2\\$' + ITERATIONS + '\\$[0-9a-f]{64}$'));
  assert.equal(await verifyPassword('purple otter tea', h.hash, h.salt), true);
  assert.equal(await verifyPassword('purple otter te', h.hash, h.salt), false);
  assert.equal(needsRehash(h.hash), false);
  const old = legacyHash('purple otter tea');
  assert.equal(await verifyPassword('purple otter tea', old.hash, old.salt), true);
  assert.equal(needsRehash(old.hash), true);
});

test('the phone app can use fewer rounds; sign-in moves stored hashes to the current setting', async () => {
  assert.equal(hashRounds(), ITERATIONS, 'full strength unless an app lowers it');
  assert.throws(() => setHashRounds(500), /at least 10,000/);
  const full = await hashPassword('purple otter tea');
  setHashRounds(50000);
  try {
    const phone = await hashPassword('purple otter tea');
    assert.match(phone.hash, /^pbkdf2\$50000\$/);
    assert.equal(await verifyPassword('purple otter tea', phone.hash, phone.salt), true);
    assert.equal(needsRehash(phone.hash), false);
    assert.equal(await verifyPassword('purple otter tea', full.hash, full.salt), true, 'a full-strength hash still works');
    assert.equal(needsRehash(full.hash), true, 'and is moved to the phone setting at the next sign-in');
  } finally { setHashRounds(ITERATIONS); }
  // With the phone setting removed (native crypto), phone hashes go back up.
  assert.equal(needsRehash('pbkdf2$50000$' + '0'.repeat(64)), true);
});

test('browser-only sign-in upgrades an older hash', async () => {
  const { services: s, factory } = await makeApp();
  const id = await s.accounts.create('cycle', cycleAnswers({ username: 'jane', lastPeriod: '2026-01-01' }));
  const old = legacyHash('secret-pass');
  factory.store.write((d) => Object.assign(d.accounts[id], { passwordHash: old.hash, passwordSalt: old.salt }));
  assert.equal(await s.auth.signIn('jane', 'secret-pass'), true);
  assert.equal(needsRehash(factory.store.read().accounts[id].passwordHash), false);
  assert.equal(await s.auth.signIn('jane', 'secret-pass'), true, 'the new hash works');
  assert.equal(await s.auth.signOutOthers(), 0, 'nothing else to sign out without a server');
});

test('the limiter pauses a key after too many failures, until its window ends', () => {
  let now = 0;
  const lim = new FailureLimiter({ windowMinutes: 15, now: () => now });
  const pairs = [['user:jane', 5], ['ip:1.2.3.4', 30]];
  for (let i = 0; i < 4; i++) lim.fail(['user:jane', 'ip:1.2.3.4']);
  assert.equal(lim.waitSeconds(pairs), 0, '4 wrong tries are still allowed');
  lim.fail(['user:jane', 'ip:1.2.3.4']);
  assert.equal(lim.waitSeconds(pairs), 15 * 60);
  now += 10 * 60 * 1000;
  assert.equal(lim.waitSeconds(pairs), 5 * 60);
  assert.equal(lim.waitSeconds([['user:sam', 5], ['ip:5.6.7.8', 30]]), 0, 'other people are unaffected');
  now += 5 * 60 * 1000;
  assert.equal(lim.waitSeconds(pairs), 0, 'allowed again after the window');
  // One address trying many usernames hits the address limit.
  for (let i = 0; i < 30; i++) lim.fail(['user:u' + i, 'ip:9.9.9.9']);
  assert.ok(lim.waitSeconds([['user:new', 5], ['ip:9.9.9.9', 30]]) > 0);
  // A success clears the username.
  lim.fail(['user:kim']); lim.clear('user:kim');
  assert.equal(lim.failures.has('user:kim'), false);
  assert.equal(tooManyMessage(61), 'Too many wrong passwords. Wait 2 minutes and try again.');
});

/* Where a person's data is kept, and moving it.
     'device'  on this device only: nothing is sent to the server, and the app works fully offline
     'cloud'   the beta: kept on the server (helps refine predictions, lets close relationships
               connect), with an offline copy so the app still works without internet
   Only HybridDAOFactory can switch (canChoose()); other factories always report their one place. */
import { normalizeUsername, usernameFormatProblem } from '../util/usernames.js';
import { passwordProblem } from '../util/passwords.js';

export const OFFLINE_MESSAGE = 'We can\'t reach the beta server right now. Check your internet connection and try again.';
const PREFS = ['theme', 'painTracker', 'sharedSymptoms', 'dismissedFlags'];

/** Everything kept for one person tracking their cycle, read from one side. */
export async function readEverything(f, id) {
  const account = await f.getAccountDAO().getById(id);
  const [profile, checkins, habits, pain, foodPrefs] = await Promise.all([
    f.getProfileDAO().get(id), f.getCheckinDAO().getAllForAccount(id), f.getHabitDAO().getAllForAccount(id),
    f.getPainDAO().getAllForAccount(id), f.getFoodPreferenceDAO().getAll(id)
  ]);
  return { account, profile, checkins, habits, pain, foodPrefs };
}

/** Runs fn on each item, a few at a time. */
async function inBatches(items, fn, size = 6) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

/** Writes what readEverything read into an account that already exists on the other side.
    oneDayAtATime: the server limits how big one request may be, so days go one by one there. */
export async function writeEverything(f, id, s, oneDayAtATime) {
  const prefs = {};
  PREFS.forEach((k) => { if (s.account[k] !== undefined) prefs[k] = s.account[k]; });
  if (Object.keys(prefs).length) await f.getAccountDAO().update(id, prefs);
  await f.getProfileDAO().save(id, s.profile || {});
  if (oneDayAtATime) {
    await inBatches(Object.keys(s.checkins), (day) => f.getCheckinDAO().save(id, day, s.checkins[day]));
    await inBatches(Object.keys(s.habits), (day) => f.getHabitDAO().save(id, day, s.habits[day]));
    await inBatches(Object.keys(s.pain), (day) => f.getPainDAO().saveDay(id, day, s.pain[day]));
  } else {
    await f.getCheckinDAO().replaceAll(id, s.checkins);
    await f.getHabitDAO().replaceAll(id, s.habits);
    await f.getPainDAO().replaceAll(id, s.pain);
  }
  await inBatches(Object.keys(s.foodPrefs), (food) => f.getFoodPreferenceDAO().set(id, food, s.foodPrefs[food]));
}

function newAccount(a, username) {
  return { id: a.id, type: a.type, username, name: a.name, created: a.created || null, inviteCode: null, viewing: a.id };
}

export class StorageService {
  /** @param {import('../dao/DAOFactory.js').DAOFactory} f */
  constructor(f) { this.f = f; }

  canChoose() { return this.f.canChooseStorage(); }
  /** @returns {'device'|'cloud'} */
  kind() { return this.f.storageKind(); }
  /** Switches where new accounts and sign-ins go (sign-up calls this when the choice is made). */
  use(kind) { return this.f.useStorage(kind); }
  /** { kind, online, pending } */
  status() { return Object.assign({ kind: this.kind() }, this.f.syncStatus()); }
  /** @returns {Promise<boolean>} whether the server answers (it also sends changes made offline) */
  checkConnection() { return this.f.checkConnection(); }
  onChange(fn) { this.f.onSyncChange(fn); }

  /** Moves a device-only account into the beta: makes the account on the server, copies everything
      to it, then deletes the copy kept only on this device. Returns '' when done, or a message to show. */
  async joinBeta(id, username, password) {
    if (!this.canChoose() || this.kind() !== 'device') return 'Your data is already in the beta.';
    const device = await this.f.factoryFor('device'), cloud = await this.f.factoryFor('cloud');
    const acct = await device.getAccountDAO().getById(id);
    if (!acct) return 'Account not found.';
    const u = normalizeUsername(username || acct.username);
    if (!password) return 'Enter your password.';
    if (!(await device.getSessionDAO().signIn(acct.username, password))) return 'That password isn\'t right.';
    const problem = usernameFormatProblem(u) || passwordProblem(password, u);
    if (problem) return problem;
    if (!(await cloud.checkConnection())) return OFFLINE_MESSAGE;
    try { if (await cloud.getAccountDAO().usernameTaken(u)) return 'Someone in the beta already has the username "' + u + '". Choose another one.'; } catch (e) { if (e.offline) return OFFLINE_MESSAGE; throw e; }

    const snapshot = await readEverything(device, id);
    await cloud.getAccountDAO().create(newAccount(acct, u), password);
    await cloud.getSessionDAO().signIn(u, password); // the server needs to know who is copying the data in
    try { await writeEverything(cloud, id, snapshot, true); } catch (e) {
      // Undo, so a second try doesn't find a half-copied account. The device copy is untouched.
      try { await cloud.getAccountDAO().delete(id, password); } catch (e2) { console.warn(e2); }
      await device.getSessionDAO().signIn(acct.username, password);
      throw e;
    }
    await device.getAccountDAO().delete(id, password);
    await this.f.useStorage('cloud');
    return '';
  }

  /** Moves a beta account to this device only: copies everything here, then deletes the account
      and everything in it from the server (ending its connections). Returns '' or a message. */
  async leaveBeta(id, password) {
    if (!this.canChoose() || this.kind() !== 'cloud') return 'Your data is already kept on this device only.';
    const device = await this.f.factoryFor('device'), cloud = await this.f.factoryFor('cloud');
    if (!(await cloud.checkConnection())) return OFFLINE_MESSAGE;
    if (cloud.syncStatus().pending) return 'Some changes made offline haven\'t reached the server yet. Try again in a moment.';
    const acct = await cloud.getAccountDAO().getById(id);
    if (!acct) return 'Account not found.';
    if (acct.type !== 'cycle') return 'Close relationship accounts stay in the beta so they can connect.';
    if (!password) return 'Enter your password.';
    try { if (!(await cloud.getSessionDAO().signIn(acct.username, password))) return 'That password isn\'t right.'; } catch (e) { if (e.status === 429 || e.offline) return e.message; throw e; }
    if (await device.getAccountDAO().usernameTaken(acct.username)) return 'This device already keeps an account named "' + acct.username + '". Delete that one first, or stay in the beta.';

    const snapshot = await readEverything(cloud, id);
    await device.getAccountDAO().create(newAccount(acct, acct.username), password);
    const undo = () => device.getAccountDAO().delete(id, password);
    try { await writeEverything(device, id, snapshot, false); } catch (e) { await undo(); throw e; }
    let deleted;
    try { deleted = await cloud.getAccountDAO().delete(id, password); } catch (e) { await undo(); if (e.offline || e.status === 429) return e.message; throw e; }
    if (!deleted) { await undo(); return 'That password isn\'t right.'; }
    await device.getSessionDAO().signIn(acct.username, password);
    await this.f.useStorage('device');
    return '';
  }
}

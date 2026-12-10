/* Test helpers: an in-memory stand-in for window.localStorage, and a ready-to-use app model. */
import crypto from 'node:crypto';
import { createDAOFactory } from '../src/dao/createDAOFactory.js';
import { createServices } from '../src/service/createServices.js';
import { DAOFactory } from '../src/dao/DAOFactory.js';
import { LocalStorageDAOFactory } from '../src/dao/local/LocalStorageDAOFactory.js';
import { ApiError } from '../src/dao/api/http.js';

export class MemoryStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

export async function makeApp(storage = new MemoryStorage()) {
  const factory = createDAOFactory('localStorage', { storage });
  await factory.init();
  return { storage, factory, services: createServices(factory) };
}

let userCount = 0;
/** Sign-up answers for someone tracking their cycle. Each call gets a new username (user1, user2...). */
export function cycleAnswers(over = {}) {
  return Object.assign({ name: 'Test Person', username: 'user' + (++userCount), pw: 'secret-pass', age: '20 to 29', cycleLen: '28', unsure: false, periodLen: '5', periodUnsure: false, lastPeriod: '', flow: 'Medium', pain: 'Mild', symptoms: ['Cramps'], bc: 'No', pregnancy: 'None of these', meds: [], diagnoses: [], why: [], whyOther: '', cal: 'No' }, over);
}

/** A password hash in the format used before rounds were stored with it (plain hex, 100000 rounds). */
export function legacyHash(password) {
  const salt = crypto.randomBytes(16);
  return { hash: crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex'), salt: salt.toString('hex') };
}

/** A server stand-in that can go offline, and counts every call that reaches it. */
export class FakeServer extends DAOFactory {
  constructor() {
    super();
    this.real = new LocalStorageDAOFactory({ storage: new MemoryStorage() });
    this.offline = false;
    this.calls = 0;
    this.daos = {};
  }
  storageKind() { return 'cloud'; }
  async init() { this.calls++; if (this.offline) throw new ApiError(0, 'unreachable'); }
  async checkConnection() { this.calls++; return !this.offline; }
  _wrap(getter) {
    return this.daos[getter] || (this.daos[getter] = new Proxy({}, {
      get: (_, prop) => async (...args) => {
        this.calls++;
        if (this.offline) throw new ApiError(0, 'unreachable');
        const dao = this.real[getter]();
        return dao[prop](...JSON.parse(JSON.stringify(args)));
      }
    }));
  }
}
['getAccountDAO', 'getProfileDAO', 'getCheckinDAO', 'getHabitDAO', 'getPainDAO', 'getReminderDAO', 'getFoodPreferenceDAO', 'getLinkDAO', 'getSessionDAO', 'getSharedViewDAO', 'getContentDAO']
  .forEach((g) => { FakeServer.prototype[g] = function () { return this._wrap(g); }; });

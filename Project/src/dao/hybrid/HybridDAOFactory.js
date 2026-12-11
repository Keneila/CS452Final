/* DAO factory that lets each person choose where their data is kept (the app's default):

     'device'  On this device only: LocalStorageDAOFactory. Nothing is sent to the server, not even
               the Library (it comes from the copy built into the app), so it works fully offline.
     'cloud'   The beta: SyncedDAOFactory over ApiDAOFactory. Data is kept on the server (so close
               relationships can connect), with an offline copy and outbox for when it can't be reached.

   Services are built once, so the getters hand out routing DAOs that pass each call to whichever
   side is active. The active side is the one with someone signed in; with no one signed in it's
   the side used last (saved under MODE_KEY), and 'cloud' on a new device. */
import { DAOFactory } from '../DAOFactory.js';
import { SessionDAO } from '../interfaces/SessionDAO.js';
import { LocalStorageDAOFactory } from '../local/LocalStorageDAOFactory.js';
import { ApiDAOFactory } from '../api/ApiDAOFactory.js';
import { SyncedDAOFactory } from '../sync/SyncedDAOFactory.js';

export const MODE_KEY = 'menstrual-manager-storage';
const KINDS = ['device', 'cloud'];

/** A DAO whose every method runs on pick()'s DAO at the time of the call. */
function routedDAO(pick) {
  return new Proxy({}, {
    get(_, prop) {
      const dao = pick(), v = dao[prop];
      return typeof v === 'function' ? v.bind(dao) : v;
    }
  });
}

export class HybridDAOFactory extends DAOFactory {
  /** @param {{storage?: Storage, device?: DAOFactory, cloud?: SyncedDAOFactory, base?: string, fetch?: Function}} [options]
      tests pass their own device and cloud factories */
  constructor(options = {}) {
    super();
    this.storage = options.storage || globalThis.localStorage || null;
    this.device = options.device || new LocalStorageDAOFactory({ storage: this.storage });
    this.cloud = options.cloud || new SyncedDAOFactory({ storage: this.storage, remote: new ApiDAOFactory(options) });
    this.mode = 'cloud';
    this.cloudReady = null;
    this.listeners = [];
    this.daos = {};
  }

  async init() {
    await this.device.init();
    const onDevice = await this.device.getSessionDAO().getCurrentAccountId();
    this.mode = onDevice ? 'device' : this.savedMode() || 'cloud';
    // Device-only people never contact the server, so the beta side is only started when needed.
    if (this.mode === 'cloud') await this.cloudFactory();
  }

  savedMode() {
    try { const m = this.storage && this.storage.getItem(MODE_KEY); return KINDS.includes(m) ? m : null; } catch (e) { return null; }
  }

  /** The beta side, started the first time it's needed. */
  cloudFactory() {
    if (!this.cloudReady) {
      this.cloudReady = this.cloud.init().then(() => { this.cloud.onSyncChange(() => this.emit()); return this.cloud; });
    }
    return this.cloudReady;
  }

  /** @param {'device'|'cloud'} kind @returns {Promise<DAOFactory>} that side's factory (for moving data between them) */
  async factoryFor(kind) { return kind === 'device' ? this.device : this.cloudFactory(); }

  active() { return this.mode === 'device' ? this.device : this.cloud; }

  storageKind() { return this.mode; }
  canChooseStorage() { return true; }
  async useStorage(kind) {
    if (!KINDS.includes(kind)) throw new Error('Unknown storage: ' + kind);
    if (kind === 'cloud') await this.cloudFactory();
    if (this.mode === kind) return;
    this.mode = kind;
    try { if (this.storage) this.storage.setItem(MODE_KEY, kind); } catch (e) { /* storage blocked */ }
    this.emit();
  }

  syncStatus() { return this.mode === 'device' ? { online: true, pending: 0 } : this.cloud.syncStatus(); }
  async checkConnection() { return this.mode === 'device' ? true : (await this.cloudFactory()).checkConnection(); }
  onSyncChange(fn) { this.listeners.push(fn); }
  emit() { this.listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

  _routed(getter) { return this.daos[getter] || (this.daos[getter] = routedDAO(() => this.active()[getter]())); }

  getAccountDAO() { return this._routed('getAccountDAO'); }
  getProfileDAO() { return this._routed('getProfileDAO'); }
  getCheckinDAO() { return this._routed('getCheckinDAO'); }
  getHabitDAO() { return this._routed('getHabitDAO'); }
  getPainDAO() { return this._routed('getPainDAO'); }
  getReminderDAO() { return this._routed('getReminderDAO'); }
  getFoodPreferenceDAO() { return this._routed('getFoodPreferenceDAO'); }
  getLinkDAO() { return this._routed('getLinkDAO'); }
  getSharedViewDAO() { return this._routed('getSharedViewDAO'); }
  getContentDAO() { return this._routed('getContentDAO'); }
  getSessionDAO() { return this.daos.session || (this.daos.session = new HybridSessionDAO(this)); }
}

/** Signing in looks on this device first, so a device-only password is never sent to the server. */
class HybridSessionDAO extends SessionDAO {
  /** @param {HybridDAOFactory} h */
  constructor(h) { super(); this.h = h; }

  getCurrentAccountId() { return this.h.active().getSessionDAO().getCurrentAccountId(); }

  /** where: 'device' only checks accounts kept on this device (nothing is sent anywhere);
      'any' checks this device first, then the beta server. Signing in on one side signs the
      other side out, so only one person is signed in at a time. */
  async signIn(username, password, where = 'any') {
    const h = this.h;
    if (await h.device.getAccountDAO().usernameTaken(username)) {
      const id = await h.device.getSessionDAO().signIn(username, password);
      if (id) {
        if (h.cloud.hasLocalSession()) await (await h.cloudFactory()).getSessionDAO().signOut();
        await h.useStorage('device');
        return id;
      }
    }
    if (where === 'device') return null;
    const cloud = await h.cloudFactory();
    const id = await cloud.getSessionDAO().signIn(username, password);
    if (id) {
      await h.device.getSessionDAO().signOut();
      await h.useStorage('cloud');
    }
    return id;
  }

  /** The new account is on the active side (sign-up chose it); the other side is signed out. */
  async startNewSession(accountId) {
    const h = this.h, id = await h.active().getSessionDAO().startNewSession(accountId);
    if (h.mode === 'device') { if (h.cloud.hasLocalSession()) await (await h.cloudFactory()).getSessionDAO().signOut(); }
    else await h.device.getSessionDAO().signOut();
    return id;
  }

  signOut() { return this.h.active().getSessionDAO().signOut(); }
  signOutOthers() { return this.h.active().getSessionDAO().signOutOthers(); }
}

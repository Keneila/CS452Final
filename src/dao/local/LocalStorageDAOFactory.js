/* DAO factory for the browser-only version: user data in localStorage, content from the seed file. */
import { DAOFactory } from '../DAOFactory.js';
import { LocalStore, STORE_KEY } from './LocalStore.js';
import { migrateLegacy, addMissingUsernames } from './migrateLegacy.js';
import { LocalAccountDAO } from './LocalAccountDAO.js';
import { LocalProfileDAO } from './LocalProfileDAO.js';
import { LocalCheckinDAO } from './LocalCheckinDAO.js';
import { LocalHabitDAO } from './LocalHabitDAO.js';
import { LocalPainDAO } from './LocalPainDAO.js';
import { LocalReminderDAO } from './LocalReminderDAO.js';
import { LocalFoodPreferenceDAO } from './LocalFoodPreferenceDAO.js';
import { LocalLinkDAO } from './LocalLinkDAO.js';
import { LocalSessionDAO } from './LocalSessionDAO.js';
import { InMemoryContentDAO } from './InMemoryContentDAO.js';
import { ComposedSharedViewDAO } from '../common/ComposedSharedViewDAO.js';

export class LocalStorageDAOFactory extends DAOFactory {
  /** @param {{storage?: Storage, storeKey?: string}} [options] tests pass a fake storage; storeKey
      picks another localStorage entry (the offline copy of a beta account, see SyncedDAOFactory) */
  constructor(options = {}) {
    super();
    this.storage = options.storage || globalThis.localStorage || null;
    this.store = new LocalStore(this.storage, options.storeKey || STORE_KEY);
    this.daos = {};
  }

  /** Everything here stays in this browser. */
  storageKind() { return 'device'; }

  async init() {
    if (this.store.key !== STORE_KEY) return; // an offline copy: nothing old to move over
    try { await migrateLegacy(this.storage); } catch (e) { console.warn('Could not move old prototype data:', e); }
    this.store.data = null; // re-read after a migration
    if (addMissingUsernames(this.store.read())) this.store.persist();
  }

  /** One instance of each DAO, created on first use. */
  _dao(name, Cls) { return this.daos[name] || (this.daos[name] = new Cls(this.store)); }

  getAccountDAO() { return this._dao('account', LocalAccountDAO); }
  getProfileDAO() { return this._dao('profile', LocalProfileDAO); }
  getCheckinDAO() { return this._dao('checkin', LocalCheckinDAO); }
  getHabitDAO() { return this._dao('habit', LocalHabitDAO); }
  getPainDAO() { return this._dao('pain', LocalPainDAO); }
  getReminderDAO() { return this._dao('reminder', LocalReminderDAO); }
  getFoodPreferenceDAO() { return this._dao('food', LocalFoodPreferenceDAO); }
  getLinkDAO() { return this._dao('link', LocalLinkDAO); }
  getSessionDAO() { return this._dao('session', LocalSessionDAO); }
  getSharedViewDAO() { return this.daos.shared || (this.daos.shared = new ComposedSharedViewDAO(this)); }
  getContentDAO() { return this.daos.content || (this.daos.content = new InMemoryContentDAO()); }
}

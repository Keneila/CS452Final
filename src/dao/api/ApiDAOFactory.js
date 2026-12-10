/* DAO factory for the browser when the app is served by server/index.js. DAOs that have moved to
   PostgreSQL call the server's API; the rest still use localStorage until their Postgres version
   is written.
     Moved: content, accounts, sign-in sessions, sign-up answers (profiles), connections (links),
            check-ins, habits, food preferences, hourly pain.
     Still local: reminders.
   To move another one, write Api<Name>DAO and override its getter below. */
import { LocalStorageDAOFactory } from '../local/LocalStorageDAOFactory.js';
import { Http } from './http.js';
import { ApiContentDAO } from './ApiContentDAO.js';
import { ApiCheckinDAO } from './ApiCheckinDAO.js';
import { ApiHabitDAO } from './ApiHabitDAO.js';
import { ApiPainDAO } from './ApiPainDAO.js';
import { ApiFoodPreferenceDAO } from './ApiFoodPreferenceDAO.js';
import { ApiSharedViewDAO } from './ApiSharedViewDAO.js';
import { ApiAccountDAO, ApiSessionDAO, ApiProfileDAO, ApiLinkDAO } from './ApiPeopleDAOs.js';

export class ApiDAOFactory extends LocalStorageDAOFactory {
  /** @param {{storage?: Storage, base?: string, fetch?: Function}} [options] */
  constructor(options = {}) {
    super(options);
    this.http = new Http(options.base || '/api', options.fetch);
  }

  async init() {
    await super.init();
    await this.http.get('/health'); // clear message if the server or database is down
  }

  /** Data that has moved to PostgreSQL lives on the server. */
  storageKind() { return 'cloud'; }

  /** Whether the server (and its database) answers. */
  async checkConnection() {
    try { await this.http.get('/health'); return true; } catch (e) { return false; }
  }

  _api(name, Cls) { return this.daos['api-' + name] || (this.daos['api-' + name] = new Cls(this.http)); }

  getContentDAO() { return this._api('content', ApiContentDAO); }
  getAccountDAO() { return this._api('account', ApiAccountDAO); }
  getSessionDAO() { return this._api('session', ApiSessionDAO); }
  getProfileDAO() { return this._api('profile', ApiProfileDAO); }
  getLinkDAO() { return this._api('link', ApiLinkDAO); }
  getCheckinDAO() { return this._api('checkin', ApiCheckinDAO); }
  getHabitDAO() { return this._api('habit', ApiHabitDAO); }
  getPainDAO() { return this._api('pain', ApiPainDAO); }
  getFoodPreferenceDAO() { return this._api('foodPreference', ApiFoodPreferenceDAO); }
  getSharedViewDAO() { return this._api('shared', ApiSharedViewDAO); }
}

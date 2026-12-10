/* DAO factory for PostgreSQL. It runs on the server (server/index.js), because a browser can't
   connect to PostgreSQL directly; the browser reaches these DAOs through the HTTP API instead
   (see src/dao/api/ApiDAOFactory.js). The tables are in db/postgres/schema.sql.

   Done so far: content, accounts, sign-up answers (profiles), connections (links), check-ins,
   habits, hourly pain and food preferences. Sign-in sessions are kept by server/sessions.js. Still to write:
   reminders. Until then those getters throw "not implemented" (inherited from DAOFactory). */
import { DAOFactory } from '../DAOFactory.js';
import { PostgresContentDAO } from './PostgresContentDAO.js';
import { PostgresAccountDAO } from './PostgresAccountDAO.js';
import { PostgresProfileDAO } from './PostgresProfileDAO.js';
import { PostgresLinkDAO } from './PostgresLinkDAO.js';
import { PostgresCheckinDAO } from './PostgresCheckinDAO.js';
import { PostgresHabitDAO } from './PostgresHabitDAO.js';
import { PostgresPainDAO } from './PostgresPainDAO.js';
import { PostgresFoodPreferenceDAO } from './PostgresFoodPreferenceDAO.js';
import { ComposedSharedViewDAO } from '../common/ComposedSharedViewDAO.js';

export class PostgresDAOFactory extends DAOFactory {
  /** @param {{db?: {query: Function}}} [options] db is a pg Pool (or anything with query()) */
  constructor(options = {}) { super(); this.db = options.db || null; this.daos = {}; }

  async init() {
    if (!this.db) throw new Error('PostgreSQL storage needs a server with a database connection. Run it with `npm start` (server/index.js).');
    await this.db.query('SELECT 1'); // fail early if the database isn't reachable
  }

  _dao(name, Cls) { return this.daos[name] || (this.daos[name] = new Cls(this.db)); }

  getContentDAO() { return this._dao('content', PostgresContentDAO); }
  /** @returns {PostgresAccountDAO} */
  getAccountDAO() { return this._dao('account', PostgresAccountDAO); }
  getProfileDAO() { return this._dao('profile', PostgresProfileDAO); }
  getLinkDAO() { return this._dao('link', PostgresLinkDAO); }
  getCheckinDAO() { return this._dao('checkin', PostgresCheckinDAO); }
  getHabitDAO() { return this._dao('habit', PostgresHabitDAO); }
  getPainDAO() { return this._dao('pain', PostgresPainDAO); }
  getFoodPreferenceDAO() { return this._dao('foodPreference', PostgresFoodPreferenceDAO); }
  /** What close relationships see, built here on the server from the DAOs above. */
  getSharedViewDAO() { return this.daos.shared || (this.daos.shared = new ComposedSharedViewDAO(this)); }
}

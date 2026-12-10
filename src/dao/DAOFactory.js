/* Abstract DAO factory. Services ask a factory for DAOs and never name a concrete DAO class,
   so switching storage (localStorage today, PostgreSQL through a server later) is a one-line change
   in createDAOFactory.js. */

function missing(name) { throw new Error('DAOFactory.' + name + '() is not implemented by this factory.'); }

export class DAOFactory {
  /** Prepares storage (opens connections, runs migrations). Call once before using any DAO. */
  async init() {}

  // ----- Where data is kept (see HybridDAOFactory, which lets each person choose) -----
  /** 'device': this browser only, nothing sent anywhere. 'cloud': the server (the beta). */
  storageKind() { return 'cloud'; }
  /** Whether the person may choose between 'device' and 'cloud' (only HybridDAOFactory). */
  canChooseStorage() { return false; }
  /** Switches where data is read and written. Only HybridDAOFactory can switch. */
  async useStorage(kind) { if (kind !== this.storageKind()) throw new Error('This app only keeps data in one place: ' + this.storageKind()); }
  /** { online, pending }: whether the server can be reached, and how many changes wait to be sent. */
  syncStatus() { return { online: true, pending: 0 }; }
  /** Checks whether the server can be reached again (and sends waiting changes). @returns {Promise<boolean>} online */
  async checkConnection() { return true; }
  /** Calls fn() whenever syncStatus() changes. */
  onSyncChange(fn) {}
  /** @returns {import('./interfaces/AccountDAO.js').AccountDAO} */
  getAccountDAO() { return missing('getAccountDAO'); }
  /** @returns {import('./interfaces/ProfileDAO.js').ProfileDAO} */
  getProfileDAO() { return missing('getProfileDAO'); }
  /** @returns {import('./interfaces/CheckinDAO.js').CheckinDAO} */
  getCheckinDAO() { return missing('getCheckinDAO'); }
  /** @returns {import('./interfaces/HabitDAO.js').HabitDAO} */
  getHabitDAO() { return missing('getHabitDAO'); }
  /** @returns {import('./interfaces/PainDAO.js').PainDAO} */
  getPainDAO() { return missing('getPainDAO'); }
  /** @returns {import('./interfaces/ReminderDAO.js').ReminderDAO} */
  getReminderDAO() { return missing('getReminderDAO'); }
  /** @returns {import('./interfaces/FoodPreferenceDAO.js').FoodPreferenceDAO} */
  getFoodPreferenceDAO() { return missing('getFoodPreferenceDAO'); }
  /** @returns {import('./interfaces/LinkDAO.js').LinkDAO} */
  getLinkDAO() { return missing('getLinkDAO'); }
  /** @returns {import('./interfaces/SessionDAO.js').SessionDAO} */
  getSessionDAO() { return missing('getSessionDAO'); }
  /** @returns {import('./interfaces/SharedViewDAO.js').SharedViewDAO} */
  getSharedViewDAO() { return missing('getSharedViewDAO'); }
  /** @returns {import('./interfaces/ContentDAO.js').ContentDAO} */
  getContentDAO() { return missing('getContentDAO'); }
}

/* DAO factory for a beta (cloud) account that keeps working offline.

   Online, every call goes to the server (`remote`, normally ApiDAOFactory), and what comes back is
   also copied into an offline copy on this device (`mirror`: Local DAOs in their own localStorage
   entry, MIRROR_KEY). When the server can't be reached:
     - reads come from the offline copy
     - everyday changes (check-ins, habits, hourly pain, answers, food groups, settings) are saved to
       the copy and to an outbox (OUTBOX_KEY), which is sent in order once the server answers again
     - anything that involves other people or needs the server's checks (signing in, connections,
       invite codes, deleting the account) fails with OfflineError, whose message can be shown
   Signing out wipes the copy and the outbox, so nothing personal stays on a shared device. When a
   different account signs in, the copy is wiped first. */
import { DAOFactory } from '../DAOFactory.js';
import { LocalStorageDAOFactory } from '../local/LocalStorageDAOFactory.js';
import { InMemoryContentDAO } from '../local/InMemoryContentDAO.js';
import { copy } from '../local/LocalStore.js';

export const MIRROR_KEY = 'menstrual-manager-offline-v1';
export const OUTBOX_KEY = 'menstrual-manager-outbox-v1';

export class OfflineError extends Error {
  constructor(message) {
    super(message || 'You\'re offline. This needs an internet connection, so try again once you\'re back online.');
    this.offline = true;
    this.status = 0;
  }
}

/** The server couldn't be reached (no network, or a proxy saying the app is down). */
export function isNetworkError(e) { return !!e && (e.status === 0 || e.status === 502 || e.status === 503 || e.status === 504); }

/** Puts one day's record into a { [accountId]: { [day]: record } } table, or removes it for null. */
function putDay(table, id, day, r) {
  const m = (table[id] = table[id] || {});
  if (r == null) delete m[day]; else m[day] = r;
}
/** Replaces the links seen from one side (owner or supporter) with what the server sent. */
function putLinks(d, side, id, list) { d.links = d.links.filter((l) => l[side] !== id).concat(list || []); }

/* For each DAO: which reads are copied into the mirror (and how), which changes may wait in the
   outbox while offline, and which need the server. */
const SPECS = {
  account: {
    getter: 'getAccountDAO',
    reads: { getById: (d, [id], r) => { if (r) d.accounts[id] = r; else delete d.accounts[id]; } },
    onlineReads: ['findByInviteCode', 'usernameTaken'],
    queued: ['update'],
    onlineOnly: ['create', 'delete']
  },
  profile: { getter: 'getProfileDAO', reads: { get: (d, [id], r) => { d.profiles[id] = r || {}; } }, queued: ['save'] },
  checkin: {
    getter: 'getCheckinDAO',
    reads: { getAllForAccount: (d, [id], r) => { d.checkins[id] = r || {}; }, get: (d, [id, day], r) => putDay(d.checkins, id, day, r) },
    queued: ['save', 'replaceAll']
  },
  habit: {
    getter: 'getHabitDAO',
    reads: { getAllForAccount: (d, [id], r) => { d.habits[id] = r || {}; }, get: (d, [id, day], r) => putDay(d.habits, id, day, r) },
    queued: ['save', 'replaceAll']
  },
  pain: {
    getter: 'getPainDAO',
    reads: { getAllForAccount: (d, [id], r) => { d.pain[id] = r || {}; }, get: (d, [id, day], r) => putDay(d.pain, id, day, r) },
    queued: ['saveDay', 'saveSlot', 'replaceAll']
  },
  foodPreference: { getter: 'getFoodPreferenceDAO', reads: { getAll: (d, [id], r) => { d.foodPrefs[id] = r || {}; } }, queued: ['set', 'remove'] },
  link: {
    getter: 'getLinkDAO',
    reads: {
      getByOwner: (d, [id], r) => putLinks(d, 'owner', id, r),
      getBySupporter: (d, [id], r) => putLinks(d, 'supporter', id, r),
      get: (d, [o, s], r) => { d.links = d.links.filter((l) => !(l.owner === o && l.supporter === s)).concat(r ? [r] : []); }
    },
    // Approving, sharing choices and requests change what someone else sees, so they wait for the server.
    onlineOnly: ['create', 'update', 'delete']
  }
};

export class SyncedDAOFactory extends DAOFactory {
  /** @param {{remote: DAOFactory, mirror?: LocalStorageDAOFactory, storage?: Storage}} options */
  constructor(options) {
    super();
    this.storage = options.storage || globalThis.localStorage || null;
    this.remote = options.remote;
    this.mirror = options.mirror || new LocalStorageDAOFactory({ storage: this.storage, storeKey: MIRROR_KEY });
    this.online = true;
    this.listeners = [];
    this.daos = {};
    this.flushing = null;
    this.outbox = null;
  }

  storageKind() { return 'cloud'; }

  async init() {
    await this.mirror.init();
    const nav = globalThis.navigator;
    if (nav && nav.onLine === false) { this.online = false; return; } // no network at all: don't wait for a timeout
    try { await this.remote.init(); this.online = true; } catch (e) {
      console.warn('Working offline: the server could not be reached.', e && e.message);
      this.online = false;
    }
  }

  // ----- Status -----
  syncStatus() { return { online: this.online, pending: this.box().ops.length }; }
  onSyncChange(fn) { this.listeners.push(fn); }
  emit() { this.listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }
  setOnline(v) { if (this.online !== v) { this.online = v; this.emit(); } }

  /** Asks the server whether it's back, then sends anything waiting. */
  async checkConnection() {
    let ok = false;
    try { ok = await this.remote.checkConnection(); } catch (e) { ok = false; }
    this.setOnline(ok);
    if (ok) await this.flushQuietly();
    return this.online;
  }

  // ----- The outbox: { account, ops: [{ dao, method, args }], signOut } -----
  box() {
    if (this.outbox) return this.outbox;
    let b = null;
    try { const raw = this.storage && this.storage.getItem(OUTBOX_KEY); if (raw) b = JSON.parse(raw); } catch (e) { /* unreadable: start empty */ }
    return (this.outbox = Object.assign({ account: null, ops: [], signOut: false }, b || {}));
  }
  saveBox() {
    const b = this.box();
    try {
      if (!this.storage) return;
      if (!b.ops.length && !b.signOut) this.storage.removeItem(OUTBOX_KEY); else this.storage.setItem(OUTBOX_KEY, JSON.stringify(b));
    } catch (e) { /* storage full or blocked */ }
  }
  enqueue(op) {
    const b = this.box();
    b.account = this.mirror.store.read().session || b.account;
    b.ops.push(copy(op));
    this.saveBox();
    this.emit();
  }

  /** Sends waiting changes in order. Stops (keeping the rest) when the network drops or when the
      account that made them isn't the one signed in. */
  flush() {
    if (this.flushing) return this.flushing;
    const run = async () => {
      const b = this.box();
      if (b.signOut) { await this.remote.getSessionDAO().signOut(); b.signOut = false; this.saveBox(); }
      if (!b.ops.length) return;
      if ((await this.remote.getSessionDAO().getCurrentAccountId()) !== b.account) return; // sent after they sign in again
      while (b.ops.length) {
        const op = b.ops[0];
        try { await this.remote[SPECS[op.dao].getter]()[op.method](...copy(op.args)); } catch (e) {
          if (isNetworkError(e)) throw e;
          if (e.status === 401 || e.status === 403) return; // signed out meanwhile: keep the rest for later
          console.warn('The server refused a change made offline, so it was dropped:', op.dao + '.' + op.method, e.message);
        }
        b.ops.shift();
        this.saveBox();
        this.emit();
      }
    };
    this.flushing = run().finally(() => { this.flushing = null; });
    return this.flushing;
  }
  async flushQuietly() {
    try { await this.flush(); } catch (e) { if (isNetworkError(e)) this.setOnline(false); else console.warn('Could not send changes made offline:', e); }
  }

  /** Whether to try the server now. Sends anything waiting first, so the server sees changes in order. */
  async reachable() {
    if (!this.online) return false;
    const b = this.box();
    if (b.ops.length || b.signOut) await this.flushQuietly();
    return this.online;
  }

  // ----- The offline copy -----
  /** Records who the server says is signed in. A different person means the copy is wiped first. */
  adopt(id) {
    const d = this.mirror.store.read();
    if (d.session === (id || null)) return;
    this.mirror.store.wipe();
    if (id) {
      this.mirror.store.write((x) => { x.session = id; });
      const b = this.box();
      if (b.account && b.account !== id) { b.ops = []; b.account = null; this.saveBox(); this.emit(); } // someone else's unsent changes
    }
  }
  /** Removes the offline copy and the outbox from this device. */
  forget() {
    this.mirror.store.wipe();
    const b = this.box();
    b.ops = []; b.account = null;
    this.saveBox();
    this.emit();
  }
  /** Whether this device holds a signed-in beta session, without asking the server. */
  hasLocalSession() { return !!this.mirror.store.read().session; }

  // ----- Calls -----
  async read(remoteFn, localFn, save) {
    if (await this.reachable()) {
      try {
        const r = await remoteFn();
        if (save) this.mirror.store.write((d) => { d.shared = d.shared || {}; save(d, copy(r)); });
        return r;
      } catch (e) { if (!isNetworkError(e)) throw e; this.setOnline(false); }
    }
    return localFn();
  }

  async onlineCall(fn) {
    if (await this.reachable()) {
      try { return await fn(); } catch (e) { if (!isNetworkError(e)) throw e; this.setOnline(false); }
    }
    throw new OfflineError();
  }

  /** queued: may wait in the outbox while offline. */
  async write(op, queued) {
    if (await this.reachable()) {
      try {
        const r = await this.remote[SPECS[op.dao].getter]()[op.method](...op.args);
        await this.applyLocal(op, r);
        return r;
      } catch (e) { if (!isNetworkError(e)) throw e; this.setOnline(false); }
    }
    if (!queued) throw new OfflineError();
    await this.applyLocal(op);
    this.enqueue(op);
  }

  /** Makes the same change to the offline copy, so it matches the server. */
  async applyLocal(op, result) {
    if (op.dao === 'account' && op.method === 'create') return; // the copy fills in as the account is read
    if (op.dao === 'account' && op.method === 'delete') { if (result) this.forget(); return; }
    try { await this.mirror[SPECS[op.dao].getter]()[op.method](...copy(op.args)); } catch (e) { console.warn('Offline copy not updated:', e.message); }
  }

  _synced(name) {
    if (this.daos[name]) return this.daos[name];
    const spec = SPECS[name], dao = {};
    const remote = () => this.remote[spec.getter](), local = () => this.mirror[spec.getter]();
    Object.keys(spec.reads || {}).forEach((m) => {
      dao[m] = (...args) => this.read(() => remote()[m](...args), () => local()[m](...args), (d, r) => spec.reads[m](d, args, r));
    });
    (spec.onlineReads || []).forEach((m) => { dao[m] = (...args) => this.onlineCall(() => remote()[m](...args)); });
    (spec.queued || []).forEach((m) => { dao[m] = (...args) => this.write({ dao: name, method: m, args }, true); });
    (spec.onlineOnly || []).forEach((m) => { dao[m] = (...args) => this.write({ dao: name, method: m, args }, false); });
    return (this.daos[name] = dao);
  }

  getAccountDAO() { return this._synced('account'); }
  getProfileDAO() { return this._synced('profile'); }
  getCheckinDAO() { return this._synced('checkin'); }
  getHabitDAO() { return this._synced('habit'); }
  getPainDAO() { return this._synced('pain'); }
  getFoodPreferenceDAO() { return this._synced('foodPreference'); }
  getLinkDAO() { return this._synced('link'); }
  /** Reminders are switched off and never left the device (see FEATURES.calendar). */
  getReminderDAO() { return this.remote.getReminderDAO(); }

  getSharedViewDAO() {
    if (this.daos.shared) return this.daos.shared;
    const key = (o, s) => o + '|' + s;
    return (this.daos.shared = {
      get: (o, s) => this.read(() => this.remote.getSharedViewDAO().get(o, s), async () => copy(((this.mirror.store.read().shared || {})[key(o, s)]) || null),
        (d, r) => { if (r) d.shared[key(o, s)] = r; else delete d.shared[key(o, s)]; })
    });
  }

  /** Content is the same for everyone: from the server when it answers, otherwise the copy built into the app. */
  getContentDAO() {
    if (this.daos.content) return this.daos.content;
    const builtIn = new InMemoryContentDAO(), dao = {};
    ['getTopics', 'getLibrary', 'getStages', 'getTipLinks'].forEach((m) => {
      dao[m] = () => this.read(() => this.remote.getContentDAO()[m](), () => builtIn[m]());
    });
    return (this.daos.content = dao);
  }

  getSessionDAO() {
    if (this.daos.session) return this.daos.session;
    const remote = () => this.remote.getSessionDAO();
    return (this.daos.session = {
      getCurrentAccountId: async () => {
        if (await this.reachable()) {
          try { const id = await remote().getCurrentAccountId(); this.adopt(id); return id; } catch (e) { if (!isNetworkError(e)) throw e; this.setOnline(false); }
        }
        return this.mirror.store.read().session || null;
      },
      signIn: async (username, password) => {
        if (!(await this.reachable())) throw new OfflineError('You\'re offline. Signing in to a beta account needs an internet connection the first time on a device.');
        let id;
        try { id = await remote().signIn(username, password); } catch (e) {
          if (!isNetworkError(e)) throw e;
          this.setOnline(false);
          throw new OfflineError('We can\'t reach the beta server right now. Try signing in again in a little while.');
        }
        if (id) { this.adopt(id); await this.flushQuietly(); }
        return id;
      },
      /** Offline, the server session is ended the next time the server can be reached. */
      signOut: async () => {
        let done = false;
        if (await this.reachable()) {
          try { await remote().signOut(); done = true; } catch (e) { if (!isNetworkError(e)) throw e; this.setOnline(false); }
        }
        this.forget();
        if (!done) { this.box().signOut = true; this.saveBox(); }
      },
      signOutOthers: () => this.onlineCall(() => remote().signOutOthers()),
      startNewSession: async (accountId) => {
        const id = await this.onlineCall(() => remote().startNewSession(accountId));
        this.adopt(id);
        return id;
      }
    });
  }
}

/* The browser "database": one localStorage entry laid out like the PostgreSQL tables in
   db/postgres/schema.sql, so each Local DAO maps closely to a real one.

   {
     version: 3,
     accounts:  { [id]: Account },
     profiles:  { [accountId]: Profile },
     checkins:  { [accountId]: { [day]: Checkin } },
     habits:    { [accountId]: { [day]: Habits } },
     pain:      { [accountId]: { [day]: { [hour]: PainEntry } } },
     reminders: { [accountId]: { [day]: true } },
     foodPrefs: { [accountId]: { [food]: string[] } },
     links:     Link[],
     session:   accountId | null
   } */

export const STORE_KEY = 'menstrual-manager-v3';

export function blankData() {
  return { version: 3, accounts: {}, profiles: {}, checkins: {}, habits: {}, pain: {}, reminders: {}, foodPrefs: {}, links: [], session: null };
}

/** Deep copy so callers can't change stored data without going through a DAO. */
export function copy(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

export class LocalStore {
  /** @param {Storage} [storage] defaults to window.localStorage (tests pass a fake)
      @param {string} [key] the localStorage entry; the offline copy of a beta account uses its own */
  constructor(storage, key = STORE_KEY) {
    this.storage = storage || globalThis.localStorage || null;
    this.key = key;
    this.data = null;
  }

  /** The live data object. Read through copy() before handing it out. */
  read() {
    if (this.data) return this.data;
    let d = null;
    try { const raw = this.storage && this.storage.getItem(this.key); if (raw) d = JSON.parse(raw); } catch (e) { /* no storage */ }
    this.data = d && d.version === 3 ? Object.assign(blankData(), d) : blankData();
    return this.data;
  }

  /** Runs a change against the live data, then saves. */
  write(change) {
    const d = this.read();
    const result = change(d);
    this.persist();
    return result;
  }

  persist() {
    try { if (this.storage) this.storage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* storage full or blocked */ }
  }

  /** Removes everything in this entry from the device. */
  wipe() {
    this.data = blankData();
    try { if (this.storage) this.storage.removeItem(this.key); } catch (e) { /* no storage */ }
  }
}

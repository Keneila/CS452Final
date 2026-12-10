import { copy } from './LocalStore.js';

/** Shared code for records stored per account, per day (check-ins and habits). */
export function dayRecordMethods(table) {
  return {
    async getAllForAccount(accountId) { return copy(this.store.read()[table][accountId] || {}); },
    async get(accountId, day) { const m = this.store.read()[table][accountId]; return copy((m && m[day]) || null); },
    async save(accountId, day, record) {
      this.store.write((d) => { (d[table][accountId] = d[table][accountId] || {})[day] = copy(record); });
    },
    async replaceAll(accountId, byDay) { this.store.write((d) => { d[table][accountId] = copy(byDay || {}); }); }
  };
}

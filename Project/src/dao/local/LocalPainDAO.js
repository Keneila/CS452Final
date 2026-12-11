/* PainDAO in localStorage: { pain: { [accountId]: { [day]: { [slot]: PainEntry } } } }, slot = '9:30'. */
import { PainDAO } from '../interfaces/PainDAO.js';
import { copy } from './LocalStore.js';

export class LocalPainDAO extends PainDAO {
  constructor(store) { super(); this.store = store; }

  async getAllForAccount(accountId) { return copy(this.store.read().pain[accountId] || {}); }

  async get(accountId, day) { const m = this.store.read().pain[accountId]; return copy((m && m[day]) || null); }

  async saveDay(accountId, day, slots) {
    this.store.write((d) => {
      const m = (d.pain[accountId] = d.pain[accountId] || {});
      if (slots && Object.keys(slots).length) m[day] = copy(slots); else delete m[day];
    });
  }

  async saveSlot(accountId, day, slot, entry) {
    this.store.write((d) => {
      const m = (d.pain[accountId] = d.pain[accountId] || {});
      if (entry) (m[day] = m[day] || {})[slot] = copy(entry);
      else if (m[day]) { delete m[day][slot]; if (!Object.keys(m[day]).length) delete m[day]; }
    });
  }

  async replaceAll(accountId, byDay) { this.store.write((d) => { d.pain[accountId] = copy(byDay || {}); }); }
}

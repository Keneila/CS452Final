import { ReminderDAO } from '../interfaces/ReminderDAO.js';
import { copy } from './LocalStore.js';

export class LocalReminderDAO extends ReminderDAO {
  constructor(store) { super(); this.store = store; }
  async getAllForAccount(accountId) { return copy(this.store.read().reminders[accountId] || {}); }
  async set(accountId, day, on) {
    this.store.write((d) => {
      const m = (d.reminders[accountId] = d.reminders[accountId] || {});
      if (on) m[day] = true; else delete m[day];
    });
  }
}

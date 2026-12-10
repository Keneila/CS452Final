/* Browser HabitDAO: each call goes to the server (server/routes/habits.js), which only lets you
   read and save your own habits. */
import { HabitDAO } from '../interfaces/HabitDAO.js';
import { seg } from './http.js';

export class ApiHabitDAO extends HabitDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  getAllForAccount(accountId) { return this.http.get('/habits/' + seg(accountId)); }
  get(accountId, day) { return this.http.getOrNull('/habits/' + seg(accountId) + '/' + seg(day)); }
  async save(accountId, day, habits) { await this.http.put('/habits/' + seg(accountId) + '/' + seg(day), { habits }); }
  async replaceAll(accountId, habitsByDay) { await this.http.put('/habits/' + seg(accountId), { habits: habitsByDay || {} }); }
}

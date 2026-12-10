/* Browser PainDAO: each call goes to the server (server/routes/pain.js), which only lets you read
   and save your own hourly pain. Nobody else can read it, not even approved close relationships. */
import { PainDAO } from '../interfaces/PainDAO.js';
import { seg } from './http.js';

export class ApiPainDAO extends PainDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  getAllForAccount(accountId) { return this.http.get('/pain/' + seg(accountId)); }
  get(accountId, day) { return this.http.getOrNull('/pain/' + seg(accountId) + '/' + seg(day)); }
  async saveDay(accountId, day, slots) { await this.http.put('/pain/' + seg(accountId) + '/' + seg(day), { slots: slots || {} }); }
  async saveSlot(accountId, day, slot, entry) {
    const path = '/pain/' + seg(accountId) + '/' + seg(day) + '/' + seg(String(slot));
    if (entry) await this.http.put(path, { entry }); else await this.http.delete(path);
  }
  async replaceAll(accountId, byDay) { await this.http.put('/pain/' + seg(accountId), { days: byDay || {} }); }
}

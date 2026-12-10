/* Browser CheckinDAO: each call goes to the server (server/routes/checkins.js), which checks that
   you are saving your own check-ins and that you may read the ones you ask for. */
import { CheckinDAO } from '../interfaces/CheckinDAO.js';
import { seg } from './http.js';

export class ApiCheckinDAO extends CheckinDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  getAllForAccount(accountId) { return this.http.get('/checkins/' + seg(accountId)); }
  get(accountId, day) { return this.http.getOrNull('/checkins/' + seg(accountId) + '/' + seg(day)); }
  async save(accountId, day, checkin) { await this.http.put('/checkins/' + seg(accountId) + '/' + seg(day), { checkin }); }
  async replaceAll(accountId, checkinsByDay) { await this.http.put('/checkins/' + seg(accountId), { checkins: checkinsByDay || {} }); }
}

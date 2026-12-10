/* Browser SharedViewDAO: asks the server (server/routes/shared.js) for the summary. The server
   works out who is asking from the sign-in cookie, so supporterId isn't sent. */
import { SharedViewDAO } from '../interfaces/SharedViewDAO.js';
import { seg } from './http.js';

export class ApiSharedViewDAO extends SharedViewDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  get(ownerId) { return this.http.getOrNull('/shared/' + seg(ownerId)); }
}

/* ContentDAO for the browser that asks the server (server/app.js), which reads PostgreSQL. */
import { ContentDAO } from '../interfaces/ContentDAO.js';

export class ApiContentDAO extends ContentDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  getTopics() { return this.http.get('/content/topics'); }
  getLibrary() { return this.http.get('/content/library'); }
  getStages() { return this.http.get('/content/stages'); }
  getTipLinks() { return this.http.get('/content/tip-links'); }
}

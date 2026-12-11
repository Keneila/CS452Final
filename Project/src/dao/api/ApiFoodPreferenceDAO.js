/* Browser FoodPreferenceDAO: each call goes to the server (server/routes/foodPreferences.js),
   which only lets you read and change your own. */
import { FoodPreferenceDAO } from '../interfaces/FoodPreferenceDAO.js';
import { seg } from './http.js';

export class ApiFoodPreferenceDAO extends FoodPreferenceDAO {
  /** @param {import('./http.js').Http} http */
  constructor(http) { super(); this.http = http; }
  getAll(accountId) { return this.http.get('/food-preferences/' + seg(accountId)); }
  async set(accountId, foodName, groups) { await this.http.put('/food-preferences/' + seg(accountId) + '/' + seg(foodName), { groups }); }
  async remove(accountId, foodName) { await this.http.delete('/food-preferences/' + seg(accountId) + '/' + seg(foodName)); }
}

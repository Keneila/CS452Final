import { FoodPreferenceDAO } from '../interfaces/FoodPreferenceDAO.js';
import { copy } from './LocalStore.js';

export class LocalFoodPreferenceDAO extends FoodPreferenceDAO {
  constructor(store) { super(); this.store = store; }
  async getAll(accountId) { return copy(this.store.read().foodPrefs[accountId] || {}); }
  async set(accountId, foodName, groups) {
    this.store.write((d) => { (d.foodPrefs[accountId] = d.foodPrefs[accountId] || {})[foodName] = copy(groups); });
  }
  async remove(accountId, foodName) {
    this.store.write((d) => { if (d.foodPrefs[accountId]) delete d.foodPrefs[accountId][foodName]; });
  }
}

/* FoodPreferenceDAO backed by the food_group_override table. Runs on the server only.
   One row per food the person re-sorted by hand: lowercase food name and the groups they chose. */
import { FoodPreferenceDAO } from '../interfaces/FoodPreferenceDAO.js';

export class PostgresFoodPreferenceDAO extends FoodPreferenceDAO {
  constructor(db) { super(); this.db = db; }

  async getAll(accountId) {
    const rows = (await this.db.query('SELECT food_name, food_groups FROM food_group_override WHERE account_id = $1 ORDER BY food_name', [accountId])).rows;
    const out = {};
    for (const r of rows) out[r.food_name] = r.food_groups;
    return out;
  }

  async set(accountId, foodName, groups) {
    await this.db.query(
      `INSERT INTO food_group_override (account_id, food_name, food_groups) VALUES ($1, $2, $3)
       ON CONFLICT (account_id, food_name) DO UPDATE SET food_groups = EXCLUDED.food_groups`,
      [accountId, foodName, (groups || []).map(String)]
    );
  }

  async remove(accountId, foodName) {
    await this.db.query('DELETE FROM food_group_override WHERE account_id = $1 AND food_name = $2', [accountId, foodName]);
  }
}

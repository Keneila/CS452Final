import { ProfileDAO } from '../interfaces/ProfileDAO.js';
import { copy } from './LocalStore.js';

export class LocalProfileDAO extends ProfileDAO {
  constructor(store) { super(); this.store = store; }
  async get(accountId) { return copy(this.store.read().profiles[accountId] || {}); }
  async save(accountId, profile) { this.store.write((d) => { d.profiles[accountId] = copy(profile || {}); }); }
}

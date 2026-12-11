import { LinkDAO } from '../interfaces/LinkDAO.js';
import { copy } from './LocalStore.js';

export class LocalLinkDAO extends LinkDAO {
  constructor(store) { super(); this.store = store; }
  async getByOwner(ownerId) { return copy(this.store.read().links.filter((l) => l.owner === ownerId)); }
  async getBySupporter(supporterId) { return copy(this.store.read().links.filter((l) => l.supporter === supporterId)); }
  async get(ownerId, supporterId) {
    return copy(this.store.read().links.filter((l) => l.owner === ownerId && l.supporter === supporterId)[0] || null);
  }
  async create(link) {
    this.store.write((d) => {
      if (d.links.some((l) => l.owner === link.owner && l.supporter === link.supporter)) throw new Error('Link already exists');
      d.links.push(copy(link));
    });
  }
  async update(ownerId, supporterId, changes) {
    this.store.write((d) => { d.links.forEach((l) => { if (l.owner === ownerId && l.supporter === supporterId) Object.assign(l, copy(changes)); }); });
  }
  async delete(ownerId, supporterId) {
    this.store.write((d) => { d.links = d.links.filter((l) => !(l.owner === ownerId && l.supporter === supporterId)); });
  }
}

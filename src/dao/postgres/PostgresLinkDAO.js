/* LinkDAO backed by the support_link table. Runs on the server only. */
import { LinkDAO } from '../interfaces/LinkDAO.js';

const UPDATABLE = { rel: 'relationship', status: 'status', answered: 'answered_on', seen: 'seen', shared: 'shared_symptoms' };

function toLink(r) {
  const l = { owner: r.owner_id, supporter: r.supporter_id, rel: r.relationship, status: r.status, at: r.requested_on, seen: r.seen };
  if (r.answered_on) l.answered = r.answered_on;
  if (r.shared_symptoms) l.shared = r.shared_symptoms;
  return l;
}

export class PostgresLinkDAO extends LinkDAO {
  constructor(db) { super(); this.db = db; }

  async _all(where, params) {
    return (await this.db.query('SELECT * FROM support_link WHERE ' + where + ' ORDER BY requested_on, owner_id, supporter_id', params)).rows.map(toLink);
  }

  getByOwner(ownerId) { return this._all('owner_id = $1', [ownerId]); }
  getBySupporter(supporterId) { return this._all('supporter_id = $1', [supporterId]); }
  async get(ownerId, supporterId) { return (await this._all('owner_id = $1 AND supporter_id = $2', [ownerId, supporterId]))[0] || null; }

  async create(l) {
    await this.db.query(
      'INSERT INTO support_link (owner_id, supporter_id, relationship, status, requested_on, answered_on, seen) VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6, $7)',
      [l.owner, l.supporter, l.rel || 'Other', l.status, l.at || null, l.answered || null, l.seen !== false]
    );
  }

  async update(ownerId, supporterId, changes) {
    const sets = [], params = [ownerId, supporterId];
    Object.keys(changes || {}).forEach((k) => {
      if (!UPDATABLE[k]) return;
      params.push(changes[k] === undefined ? null : changes[k]);
      sets.push(UPDATABLE[k] + ' = $' + params.length);
    });
    if (sets.length) await this.db.query('UPDATE support_link SET ' + sets.join(', ') + ' WHERE owner_id = $1 AND supporter_id = $2', params);
  }

  async delete(ownerId, supporterId) {
    await this.db.query('DELETE FROM support_link WHERE owner_id = $1 AND supporter_id = $2', [ownerId, supporterId]);
  }
}

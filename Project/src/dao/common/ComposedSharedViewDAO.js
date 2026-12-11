/* SharedViewDAO built from the other DAOs of the same factory: used where the person's data is
   (the server's PostgreSQL factory, or the browser-only localStorage factory). It reads the full
   answers and check-ins, and returns only the summary from model/sharing.js. */
import { SharedViewDAO } from '../interfaces/SharedViewDAO.js';
import { buildSharedSummary } from '../../model/sharing.js';

export class ComposedSharedViewDAO extends SharedViewDAO {
  /** @param {import('../DAOFactory.js').DAOFactory} factory */
  constructor(factory) { super(); this.factory = factory; }

  async get(ownerId, supporterId) {
    const f = this.factory, link = await f.getLinkDAO().get(ownerId, supporterId);
    if (!link || link.status !== 'approved') return null;
    const account = await f.getAccountDAO().getById(ownerId);
    if (!account || account.type !== 'cycle') return null;
    const [profile, logs] = await Promise.all([f.getProfileDAO().get(ownerId), f.getCheckinDAO().getAllForAccount(ownerId)]);
    return buildSharedSummary({ account, profile, logs, link });
  }
}

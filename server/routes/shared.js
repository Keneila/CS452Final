/* What close relationships receive: GET /api/shared/:ownerId gives an approved supporter the
   summary from model/sharing.js (cycle dates and likely shared symptoms from today on). Supporters
   can't read the person's answers or check-ins themselves; see profiles and checkins routes. */
import express from 'express';
import { HttpError } from './people.js';

/** @param {import('../../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory */
export function sharedRoutes(factory) {
  const r = express.Router();
  r.get('/shared/:id', async (req, res) => {
    if (!req.me) throw new HttpError(401, 'Please sign in.');
    const summary = await factory.getSharedViewDAO().get(req.params.id, req.me);
    if (!summary) throw new HttpError(403, 'Only people this person approved can see their estimate.');
    res.set('Cache-Control', 'no-store').json(summary);
  });
  return r;
}

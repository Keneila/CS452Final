/* Routes for daily check-ins. Only you can read or save your check-ins. Close relationships get
   a summary worked out from them instead (server/routes/shared.js, src/model/sharing.js). */
import express from 'express';
import { HttpError } from './people.js';
import { checkinProblem, MAX_DAYS } from '../../src/model/records.js';

export { checkinProblem };

const fail = (status, message) => { throw new HttpError(status, message); };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** @param {import('../../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory */
export function checkinRoutes(factory) {
  const r = express.Router();
  const checkins = factory.getCheckinDAO();

  const own = (req) => {
    if (!req.me) fail(401, 'Please sign in.');
    if (req.params.id !== req.me) fail(403, 'Check-ins are private. Close relationships get a summary instead.');
    return req.me;
  };
  const validDay = (day) => { if (!DAY.test(day)) fail(400, 'Invalid date.'); return day; };

  r.get('/checkins/:id', async (req, res) => res.json(await checkins.getAllForAccount(own(req))));

  r.get('/checkins/:id/:day', async (req, res) => {
    const c = await checkins.get(own(req), validDay(req.params.day));
    if (!c) fail(404, 'No check-in that day.');
    res.json(c);
  });

  // Save one day.
  r.put('/checkins/:id/:day', async (req, res) => {
    const me = own(req), day = validDay(req.params.day), c = (req.body || {}).checkin;
    const problem = checkinProblem(c);
    if (problem) fail(400, problem);
    await checkins.save(me, day, c);
    res.json({ ok: true });
  });

  // Replace every day (sample history at sign-up).
  r.put('/checkins/:id', async (req, res) => {
    const me = own(req), all = (req.body || {}).checkins;
    if (!all || typeof all !== 'object' || Array.isArray(all)) fail(400, 'Missing check-ins.');
    const days = Object.keys(all);
    if (days.length > MAX_DAYS) fail(400, 'Too many check-ins.');
    for (const day of days) {
      validDay(day);
      const problem = checkinProblem(all[day]);
      if (problem) fail(400, day + ': ' + problem);
    }
    await checkins.replaceAll(me, all);
    res.json({ ok: true });
  });

  return r;
}

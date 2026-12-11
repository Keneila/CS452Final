/* Routes for the daily habits survey. Habits are private: only you can read or save yours.
   (Supporters' screens never ask for them; see AccountService.loadBundle and InsightsPresenter.) */
import express from 'express';
import { HttpError } from './people.js';
import { habitsProblem } from '../../src/model/records.js';

export { habitsProblem };

const fail = (status, message) => { throw new HttpError(status, message); };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 3660; // about ten years in one upload

/** @param {import('../../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory */
export function habitRoutes(factory) {
  const r = express.Router();
  const habits = factory.getHabitDAO();

  const own = (req) => {
    if (!req.me) fail(401, 'Please sign in.');
    if (req.params.id !== req.me) fail(403, 'Habits are private.');
    return req.me;
  };
  const validDay = (day) => { if (!DAY.test(day)) fail(400, 'Invalid date.'); return day; };

  r.get('/habits/:id', async (req, res) => res.json(await habits.getAllForAccount(own(req))));

  r.get('/habits/:id/:day', async (req, res) => {
    const h = await habits.get(own(req), validDay(req.params.day));
    if (!h) fail(404, 'No habits that day.');
    res.json(h);
  });

  // Save one day.
  r.put('/habits/:id/:day', async (req, res) => {
    const me = own(req), day = validDay(req.params.day), h = (req.body || {}).habits;
    const problem = habitsProblem(h);
    if (problem) fail(400, problem);
    await habits.save(me, day, h);
    res.json({ ok: true });
  });

  // Replace every day (sample history at sign-up).
  r.put('/habits/:id', async (req, res) => {
    const me = own(req), all = (req.body || {}).habits;
    if (!all || typeof all !== 'object' || Array.isArray(all)) fail(400, 'Missing habits.');
    const days = Object.keys(all);
    if (days.length > MAX_DAYS) fail(400, 'Too many days.');
    for (const day of days) {
      validDay(day);
      const problem = habitsProblem(all[day]);
      if (problem) fail(400, day + ': ' + problem);
    }
    await habits.replaceAll(me, all);
    res.json({ ok: true });
  });

  return r;
}

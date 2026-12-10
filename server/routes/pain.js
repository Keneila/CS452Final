/* Routes for the optional hourly pain tracker. Only you can read or save your hourly pain. Unlike
   check-ins, nothing is worked out from it for close relationships: it is never shared.
   Entries are kept per half-hour slot ('9:00', '9:30'), plus 'peak' for a day's worst pain (see
   src/model/pain.js). */
import express from 'express';
import { HttpError } from './people.js';
import { PEAK, painEntryProblem, painDayProblem, normalizeEntry, normalizeDay, parseSlot, slotKey } from '../../src/model/pain.js';

const fail = (status, message) => { throw new HttpError(status, message); };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 3660; // about ten years in one upload

/** @param {import('../../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory */
export function painRoutes(factory) {
  const r = express.Router();
  const pain = factory.getPainDAO();

  const own = (req) => {
    if (!req.me) fail(401, 'Please sign in.');
    if (req.params.id !== req.me) fail(403, 'Hourly pain is private. It is never shared, not even with close relationships.');
    return req.me;
  };
  const validDay = (day) => { if (!DAY.test(day)) fail(400, 'Invalid date.'); return day; };
  const validSlot = (k) => {
    if (k === PEAK) return PEAK;
    const s = parseSlot(k);
    if (!s) fail(400, 'Times go from 0:00 to 23:30, on the hour or half-hour.');
    return slotKey(s.hour, s.minute);
  };

  r.get('/pain/:id', async (req, res) => res.json(await pain.getAllForAccount(own(req))));

  r.get('/pain/:id/:day', async (req, res) => {
    const slots = await pain.get(own(req), validDay(req.params.day));
    if (!slots) fail(404, 'No pain logged that day.');
    res.json(slots);
  });

  // Replace one day's entries (the hour grid).
  r.put('/pain/:id/:day', async (req, res) => {
    const me = own(req), day = validDay(req.params.day), slots = (req.body || {}).slots;
    const problem = painDayProblem(slots);
    if (problem) fail(400, problem);
    await pain.saveDay(me, day, normalizeDay(slots));
    res.json({ ok: true });
  });

  // Save or clear one half-hour ("Log pain now", or fixing one entry), or the day's worst ('peak').
  r.put('/pain/:id/:day/:slot', async (req, res) => {
    const me = own(req), day = validDay(req.params.day), slot = validSlot(req.params.slot), e = (req.body || {}).entry;
    const problem = painEntryProblem(e);
    if (problem) fail(400, problem);
    await pain.saveSlot(me, day, slot, normalizeEntry(e));
    res.json({ ok: true });
  });

  r.delete('/pain/:id/:day/:slot', async (req, res) => {
    await pain.saveSlot(own(req), validDay(req.params.day), validSlot(req.params.slot), null);
    res.json({ ok: true });
  });

  // Replace every day (sample history).
  r.put('/pain/:id', async (req, res) => {
    const me = own(req), days = (req.body || {}).days;
    if (!days || typeof days !== 'object' || Array.isArray(days)) fail(400, 'Missing days.');
    const keys = Object.keys(days);
    if (keys.length > MAX_DAYS) fail(400, 'Too many days.');
    const clean = {};
    for (const day of keys) {
      validDay(day);
      const problem = painDayProblem(days[day]);
      if (problem) fail(400, day + ': ' + problem);
      clean[day] = normalizeDay(days[day]);
    }
    await pain.replaceAll(me, clean);
    res.json({ ok: true });
  });

  return r;
}

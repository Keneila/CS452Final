/* Routes for food preferences: the food groups a person chose by hand when the app sorted a food
   wrong. Private like habits: only you can read or change yours. */
import express from 'express';
import { HttpError } from './people.js';
import { FOOD_GROUPS } from '../../src/model/ai/foodReader.js';

const fail = (status, message) => { throw new HttpError(status, message); };

/** @param {import('../../src/dao/postgres/PostgresDAOFactory.js').PostgresDAOFactory} factory */
export function foodPreferenceRoutes(factory) {
  const r = express.Router();
  const prefs = factory.getFoodPreferenceDAO();

  const own = (req) => {
    if (!req.me) fail(401, 'Please sign in.');
    if (req.params.id !== req.me) fail(403, 'Food preferences are private.');
    return req.me;
  };
  // Food names are stored lowercase, as the app looks them up.
  const food = (req) => {
    const name = String(req.params.food).trim().toLowerCase();
    if (!name || name.length > 100) fail(400, 'Invalid food name.');
    return name;
  };

  r.get('/food-preferences/:id', async (req, res) => res.json(await prefs.getAll(own(req))));

  r.put('/food-preferences/:id/:food', async (req, res) => {
    const me = own(req), name = food(req), groups = (req.body || {}).groups;
    if (!Array.isArray(groups) || groups.length > FOOD_GROUPS.length || !groups.every((g) => FOOD_GROUPS.includes(g))) fail(400, 'Unknown food group.');
    await prefs.set(me, name, [...new Set(groups)]);
    res.json({ ok: true });
  });

  r.delete('/food-preferences/:id/:food', async (req, res) => {
    await prefs.remove(own(req), food(req));
    res.json({ ok: true });
  });

  return r;
}

/* HabitDAO backed by the habit_log and habit_food tables. Runs on the server only.
   One day's habits survey is a habit_log row (food note, food groups, foods removed, medications,
   sleep, exercise) plus one habit_food row per food found in the note, in the order shown. */
import { HabitDAO } from '../interfaces/HabitDAO.js';
import { inTransaction } from './transaction.js';

const strings = (v) => (Array.isArray(v) ? v.map(String) : []);
const hoursOrNull = (v) => (v === '' || v == null ? null : Number(v));

/** Builds the app's shape ({food, items, foods, fremoved, meds, medOther, sleep, ex, exHrs, types}) from table rows. */
function toHabits(rows, foodRows) {
  const out = {};
  for (const r of rows) {
    out[r.day] = {
      food: r.food_note, items: [], foods: r.food_groups, fremoved: r.foods_removed, meds: r.medications, medOther: r.medication_other,
      sleep: r.sleep_hours, ex: r.exercised, exHrs: r.exercise_hours, types: r.exercise_types
    };
  }
  for (const f of foodRows) {
    const h = out[f.day];
    if (h) h.items.push(f.set_by_user ? { name: f.name, cats: f.food_groups, user: true } : { name: f.name, cats: f.food_groups });
  }
  return out;
}

/** Writes the given days (replacing them). One INSERT per table, however many days. */
async function writeDays(client, accountId, byDay) {
  const days = Object.keys(byDay);
  if (!days.length) return;
  await client.query('DELETE FROM habit_log WHERE account_id = $1 AND day = ANY($2::date[])', [accountId, days]);
  const rows = days.map((day) => {
    const h = byDay[day] || {};
    return {
      day, food_note: String(h.food || ''), food_groups: strings(h.foods), foods_removed: strings(h.fremoved), medications: strings(h.meds),
      medication_other: String(h.medOther || ''), sleep_hours: hoursOrNull(h.sleep), exercised: h.ex || null,
      exercise_hours: Number(h.exHrs) || 0, exercise_types: strings(h.types)
    };
  });
  const foods = [];
  days.forEach((day) => (byDay[day].items || []).forEach((x, i) => foods.push({ day, position: i, name: String(x.name), food_groups: strings(x.cats), set_by_user: !!x.user })));
  await client.query(
    `INSERT INTO habit_log (account_id, day, food_note, food_groups, foods_removed, medications, medication_other,
       sleep_hours, exercised, exercise_hours, exercise_types)
     SELECT $1, r.day, r.food_note, r.food_groups, r.foods_removed, r.medications, r.medication_other,
       r.sleep_hours, r.exercised, r.exercise_hours, r.exercise_types
     FROM jsonb_to_recordset($2::jsonb) AS r(day date, food_note text, food_groups text[], foods_removed text[], medications text[],
       medication_other text, sleep_hours double precision, exercised text, exercise_hours double precision, exercise_types text[])`,
    [accountId, JSON.stringify(rows)]
  );
  if (foods.length) {
    await client.query(
      `INSERT INTO habit_food (account_id, day, position, name, food_groups, set_by_user)
       SELECT $1, f.day, f.position, f.name, f.food_groups, f.set_by_user
       FROM jsonb_to_recordset($2::jsonb) AS f(day date, position smallint, name text, food_groups text[], set_by_user boolean)`,
      [accountId, JSON.stringify(foods)]
    );
  }
}

export class PostgresHabitDAO extends HabitDAO {
  constructor(db) { super(); this.db = db; }

  async _read(accountId, day) {
    const where = day ? 'account_id = $1 AND day = $2' : 'account_id = $1', params = day ? [accountId, day] : [accountId];
    const [rows, foods] = await Promise.all([
      this.db.query('SELECT * FROM habit_log WHERE ' + where + ' ORDER BY day', params),
      this.db.query('SELECT * FROM habit_food WHERE ' + where + ' ORDER BY day, position', params)
    ]);
    return toHabits(rows.rows, foods.rows);
  }

  getAllForAccount(accountId) { return this._read(accountId); }

  async get(accountId, day) { return (await this._read(accountId, day))[day] || null; }

  async save(accountId, day, habits) {
    await inTransaction(this.db, (c) => writeDays(c, accountId, { [day]: habits }));
  }

  async replaceAll(accountId, byDay) {
    await inTransaction(this.db, async (c) => {
      await c.query('DELETE FROM habit_log WHERE account_id = $1', [accountId]);
      await writeDays(c, accountId, byDay || {});
    });
  }
}

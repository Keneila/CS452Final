/* CheckinDAO backed by the checkin and checkin_symptom tables. Runs on the server only.
   A check-in is one checkin row (period, flow, note, chips turned off, symptoms tapped) plus one
   checkin_symptom row per saved symptom, in the order they were shown. */
import { CheckinDAO } from '../interfaces/CheckinDAO.js';
import { inTransaction } from './transaction.js';

const strings = (v) => (Array.isArray(v) ? v.map(String) : []);

/** Builds the app's shape ({period, flow, text, symptoms, removed, picked}) from table rows. */
function toCheckins(rows, symptomRows) {
  const out = {};
  for (const r of rows) {
    out[r.day] = { period: r.on_period ? 'Yes' : 'No', flow: r.flow, text: r.note, symptoms: [], removed: r.ai_removed, picked: r.picked };
    if (r.period_start_hour != null) out[r.day].startHour = r.period_start_hour;
  }
  for (const s of symptomRows) {
    const c = out[s.day];
    if (c) c.symptoms.push(s.is_mood ? { name: s.name, level: s.level, mood: true } : { name: s.name, level: s.level });
  }
  return out;
}

/** Writes the given days (replacing them). One INSERT per table, however many days. */
async function writeDays(client, accountId, byDay) {
  const days = Object.keys(byDay);
  if (!days.length) return;
  await client.query('DELETE FROM checkin WHERE account_id = $1 AND day = ANY($2::date[])', [accountId, days]);
  const rows = days.map((day) => {
    const c = byDay[day] || {};
    return { day, on_period: c.period === 'Yes', flow: c.period === 'Yes' ? c.flow || null : null, note: String(c.text || ''), ai_removed: strings(c.removed), picked: strings(c.picked), period_start_hour: c.period === 'Yes' && Number.isInteger(c.startHour) ? c.startHour : null };
  });
  const symptoms = [];
  days.forEach((day) => (byDay[day].symptoms || []).forEach((s, i) => symptoms.push({ day, position: i, name: String(s.name), level: s.level || null, is_mood: !!s.mood })));
  await client.query(
    `INSERT INTO checkin (account_id, day, on_period, flow, note, ai_removed, picked, period_start_hour)
     SELECT $1, r.day, r.on_period, r.flow, r.note, r.ai_removed, r.picked, r.period_start_hour
     FROM jsonb_to_recordset($2::jsonb) AS r(day date, on_period boolean, flow text, note text, ai_removed text[], picked text[], period_start_hour smallint)`,
    [accountId, JSON.stringify(rows)]
  );
  if (symptoms.length) {
    await client.query(
      `INSERT INTO checkin_symptom (account_id, day, position, name, level, is_mood)
       SELECT $1, s.day, s.position, s.name, s.level, s.is_mood
       FROM jsonb_to_recordset($2::jsonb) AS s(day date, position smallint, name text, level text, is_mood boolean)`,
      [accountId, JSON.stringify(symptoms)]
    );
  }
}

export class PostgresCheckinDAO extends CheckinDAO {
  constructor(db) { super(); this.db = db; }

  async _read(accountId, day) {
    const where = day ? 'account_id = $1 AND day = $2' : 'account_id = $1', params = day ? [accountId, day] : [accountId];
    const [rows, symptoms] = await Promise.all([
      this.db.query('SELECT * FROM checkin WHERE ' + where + ' ORDER BY day', params),
      this.db.query('SELECT * FROM checkin_symptom WHERE ' + where + ' ORDER BY day, position', params)
    ]);
    return toCheckins(rows.rows, symptoms.rows);
  }

  getAllForAccount(accountId) { return this._read(accountId); }

  async get(accountId, day) { return (await this._read(accountId, day))[day] || null; }

  async save(accountId, day, checkin) {
    await inTransaction(this.db, (c) => writeDays(c, accountId, { [day]: checkin }));
  }

  async replaceAll(accountId, byDay) {
    await inTransaction(this.db, async (c) => {
      await c.query('DELETE FROM checkin WHERE account_id = $1', [accountId]);
      await writeDays(c, accountId, byDay || {});
    });
  }
}

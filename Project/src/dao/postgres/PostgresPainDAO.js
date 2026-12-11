/* PainDAO backed by two tables: pain_entry (one row per account, day, hour and half-hour, minute 0
   or 30) and pain_peak (a day's worst pain, "any day" mode). Runs on the server only. Slot keys
   ('9:30') are split into hour and minute here; the worst-of-day entry is the day's 'peak' key. */
import { PainDAO } from '../interfaces/PainDAO.js';
import { inTransaction } from './transaction.js';
import { PEAK, parseSlot, slotKey } from '../../model/pain.js';

const entryOf = (r) => ({ level: r.level, took: r.took, reliever: r.pain_reliever });

/** Builds { day: { slot: entry, peak: entry } } from pain_entry and pain_peak rows. */
function toDays(rows, peaks) {
  const out = {};
  for (const r of rows) (out[r.day] = out[r.day] || {})[slotKey(r.hour, r.minute)] = entryOf(r);
  for (const r of peaks) (out[r.day] = out[r.day] || {})[PEAK] = entryOf(r);
  return out;
}

/** Inserts the given days' entries. The days must already be cleared. */
async function insertDays(client, accountId, byDay) {
  const rows = [], peaks = [];
  for (const day of Object.keys(byDay)) {
    for (const k of Object.keys(byDay[day] || {})) {
      const e = byDay[day][k], row = { day, level: e.level, took: e.took || [], pain_reliever: e.reliever || null };
      if (k === PEAK) { peaks.push(row); continue; }
      const s = parseSlot(k);
      rows.push(Object.assign(row, { hour: s.hour, minute: s.minute }));
    }
  }
  if (rows.length) {
    await client.query(
      `INSERT INTO pain_entry (account_id, day, hour, minute, level, took, pain_reliever)
       SELECT $1, r.day, r.hour, r.minute, r.level, r.took, r.pain_reliever
       FROM jsonb_to_recordset($2::jsonb) AS r(day date, hour smallint, minute smallint, level smallint, took text[], pain_reliever text)`,
      [accountId, JSON.stringify(rows)]
    );
  }
  if (peaks.length) {
    await client.query(
      `INSERT INTO pain_peak (account_id, day, level, took, pain_reliever)
       SELECT $1, r.day, r.level, r.took, r.pain_reliever
       FROM jsonb_to_recordset($2::jsonb) AS r(day date, level smallint, took text[], pain_reliever text)`,
      [accountId, JSON.stringify(peaks)]
    );
  }
}

export class PostgresPainDAO extends PainDAO {
  constructor(db) { super(); this.db = db; }

  async getAllForAccount(accountId) {
    const [rows, peaks] = await Promise.all([
      this.db.query('SELECT * FROM pain_entry WHERE account_id = $1 ORDER BY day, hour, minute', [accountId]),
      this.db.query('SELECT * FROM pain_peak WHERE account_id = $1 ORDER BY day', [accountId])
    ]);
    return toDays(rows.rows, peaks.rows);
  }

  async get(accountId, day) {
    const [rows, peaks] = await Promise.all([
      this.db.query('SELECT * FROM pain_entry WHERE account_id = $1 AND day = $2 ORDER BY hour, minute', [accountId, day]),
      this.db.query('SELECT * FROM pain_peak WHERE account_id = $1 AND day = $2', [accountId, day])
    ]);
    return toDays(rows.rows, peaks.rows)[day] || null;
  }

  async saveDay(accountId, day, slots) {
    await inTransaction(this.db, async (c) => {
      await c.query('DELETE FROM pain_entry WHERE account_id = $1 AND day = $2', [accountId, day]);
      await c.query('DELETE FROM pain_peak WHERE account_id = $1 AND day = $2', [accountId, day]);
      await insertDays(c, accountId, { [day]: slots || {} });
    });
  }

  async saveSlot(accountId, day, slot, entry) {
    if (slot === PEAK) {
      if (!entry) { await this.db.query('DELETE FROM pain_peak WHERE account_id = $1 AND day = $2', [accountId, day]); return; }
      await this.db.query(
        `INSERT INTO pain_peak (account_id, day, level, took, pain_reliever) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (account_id, day) DO UPDATE SET level = EXCLUDED.level, took = EXCLUDED.took, pain_reliever = EXCLUDED.pain_reliever`,
        [accountId, day, entry.level, entry.took || [], entry.reliever || null]
      );
      return;
    }
    const s = parseSlot(slot);
    if (!entry) {
      await this.db.query('DELETE FROM pain_entry WHERE account_id = $1 AND day = $2 AND hour = $3 AND minute = $4', [accountId, day, s.hour, s.minute]);
      return;
    }
    await this.db.query(
      `INSERT INTO pain_entry (account_id, day, hour, minute, level, took, pain_reliever) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (account_id, day, hour, minute) DO UPDATE SET level = EXCLUDED.level, took = EXCLUDED.took, pain_reliever = EXCLUDED.pain_reliever`,
      [accountId, day, s.hour, s.minute, entry.level, entry.took || [], entry.reliever || null]
    );
  }

  async replaceAll(accountId, byDay) {
    await inTransaction(this.db, async (c) => {
      await c.query('DELETE FROM pain_entry WHERE account_id = $1', [accountId]);
      await c.query('DELETE FROM pain_peak WHERE account_id = $1', [accountId]);
      await insertDays(c, accountId, byDay || {});
    });
  }
}

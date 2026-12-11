/* ProfileDAO backed by the cycle_profile table. Runs on the server only.
   The app keeps lengths as strings ('' when unsure) and dates as 'YYYY-MM-DD'; the table uses
   SMALLINT and DATE with NULL for "not given". Support accounts have no row (an empty profile). */
import { ProfileDAO } from '../interfaces/ProfileDAO.js';

const num = (v) => (v === '' || v == null ? null : Number(v));
const str = (v) => (v == null ? '' : String(v));
const list = (v) => (Array.isArray(v) ? v.map(String) : []);

export class PostgresProfileDAO extends ProfileDAO {
  constructor(db) { super(); this.db = db; }

  async get(accountId) {
    const r = (await this.db.query('SELECT * FROM cycle_profile WHERE account_id = $1', [accountId])).rows[0];
    if (!r) return {};
    return {
      age: r.age_range, cycleLen: str(r.cycle_length), unsure: r.cycle_unsure, periodLen: str(r.period_length), periodUnsure: r.period_unsure,
      lastPeriod: str(r.last_period_start), flow: r.usual_flow, pain: r.usual_pain, symptoms: r.usual_symptoms, bc: r.birth_control,
      pregnancy: r.life_stage, meds: r.medications, diagnoses: r.diagnoses, why: r.goals, whyOther: r.goal_other, cal: r.calendar_connected
    };
  }

  async save(accountId, p) {
    if (!p || !Object.keys(p).length) {
      await this.db.query('DELETE FROM cycle_profile WHERE account_id = $1', [accountId]);
      return;
    }
    await this.db.query(
      `INSERT INTO cycle_profile (account_id, age_range, cycle_length, cycle_unsure, period_length, period_unsure, last_period_start,
         usual_flow, usual_pain, usual_symptoms, birth_control, life_stage, medications, diagnoses, goals, goal_other, calendar_connected)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       ON CONFLICT (account_id) DO UPDATE SET
         age_range = EXCLUDED.age_range, cycle_length = EXCLUDED.cycle_length, cycle_unsure = EXCLUDED.cycle_unsure,
         period_length = EXCLUDED.period_length, period_unsure = EXCLUDED.period_unsure, last_period_start = EXCLUDED.last_period_start,
         usual_flow = EXCLUDED.usual_flow, usual_pain = EXCLUDED.usual_pain, usual_symptoms = EXCLUDED.usual_symptoms,
         birth_control = EXCLUDED.birth_control, life_stage = EXCLUDED.life_stage, medications = EXCLUDED.medications,
         diagnoses = EXCLUDED.diagnoses, goals = EXCLUDED.goals, goal_other = EXCLUDED.goal_other, calendar_connected = EXCLUDED.calendar_connected`,
      [accountId, p.age ?? null, num(p.cycleLen), !!p.unsure, num(p.periodLen), !!p.periodUnsure, p.lastPeriod || null,
        p.flow ?? null, p.pain ?? null, list(p.symptoms), p.bc ?? null, p.pregnancy ?? null, list(p.meds), list(p.diagnoses),
        list(p.why), str(p.whyOther), !!p.cal]
    );
  }
}

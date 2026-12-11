/* For development and testing only, not part of the app: made-up check-ins, habits and hourly pain
   that follow a person's answers (about 6 months by default, so about 6 periods), so the calendar,
   streak, patterns, pain charts and reports have something to show.
   Run it with `npm run sample-history -- <username>` (tools/sample-history.mjs). */
import { add, diff, today } from '../util/dates.js';
import { stageOf } from '../model/prediction/CyclePredictor.js';
import { typicallyIn } from '../model/prediction/symptomPatterns.js';
import { PAINFUL, symptomLabel } from '../model/ai/symptomReader.js';
import { readFoodItems, foodGroupsOf } from '../model/ai/foodReader.js';
import { slotKey, PEAK, TRIED } from '../model/pain.js';

export class SampleHistoryService {
  /** @param {import('../model/prediction/PredictionService.js').PredictionService} prediction */
  constructor(f, prediction) {
    this.accounts = f.getAccountDAO();
    this.profiles = f.getProfileDAO();
    this.checkins = f.getCheckinDAO();
    this.habits = f.getHabitDAO();
    this.pain = f.getPainDAO();
    this.prediction = prediction;
  }

  /** @param {{weeks?: number}} [options] how far back to go (default 26 weeks) */
  async generate(accountId, { weeks = 26 } = {}) {
    const days = Math.max(14, Math.min(104, Math.round(weeks)) * 7);
    const account = await this.accounts.getById(accountId), p = await this.profiles.get(accountId);
    const seed = (account.name || 'x').length * 7 + 3;
    const rnd = (i) => { const x = Math.sin(i * 12.9898 + seed) * 43758.5453; return x - Math.floor(x); };
    // Dates come from the sign-up answers alone, as if nothing had been logged yet.
    const predictor = this.prediction.fromData(p, {});
    const t = today(), mine = p.symptoms && p.symptoms.length ? p.symptoms : ['Cramps', 'Bloating', 'Fatigue'];
    const lvl = p.pain && p.pain !== 'None' ? p.pain : 'Mild';
    const flows = p.flow === 'Heavy' ? ['Heavy', 'Heavy', 'Medium', 'Light', 'Spotting'] : p.flow === 'Light' ? ['Light', 'Medium', 'Light', 'Spotting', 'Spotting'] : ['Medium', 'Heavy', 'Medium', 'Light', 'Spotting'];
    const foods = ['Oatmeal, a turkey sandwich and some chocolate', 'Pasta with chicken, a salad and a latte', 'Eggs, yogurt with fruit and pizza for dinner', 'Rice and beans, chips and a soda', 'Cereal with milk, a burger and fries'];
    const logs = {}, habits = {}, pain = {};
    // Each sample period starts at its own hour, 6 AM to 1 PM, logged with the first day's check-in.
    const startHourOf = (start) => 6 + Math.floor(rnd(diff(start, t) + 500) * 8);
    for (let i = days; i >= 1; i--) {
      const k = add(t, -i), c = predictor.dayInfo(k), st = stageOf(c);
      // Some days are skipped, but never a period day or the 2 days before one (the pain log needs them).
      if (i > 6 && c.phase !== 'Period' && c.until > 2 && rnd(i) < 0.15) continue;
      const sym = mine.filter((s) => typicallyIn(s, st)).slice(0, 3).map((s) => ({ name: s, level: PAINFUL.indexOf(s) > -1 ? (st === 'p1' ? lvl : 'Mild') : null }));
      if (st === 'late' && rnd(i + 99) < 0.6) sym.push({ name: 'Irritable', mood: true });
      logs[k] = { period: c.phase === 'Period' ? 'Yes' : 'No', flow: c.phase === 'Period' ? flows[Math.min(c.day, 5) - 1] : null, text: sym.length ? 'Sample entry: ' + sym.map(symptomLabel).join(', ').toLowerCase() : 'Sample entry: feeling fine', symptoms: sym };
      if (c.phase === 'Period' && c.day === 1) logs[k].startHour = startHourOf(k);
      if (rnd(i + 7) < 0.6) {
        const ft = foods[Math.floor(rnd(i + 3) * foods.length)];
        const fi = readFoodItems(ft);
        habits[k] = { food: ft, items: fi, foods: foodGroupsOf(fi), meds: st === 'p1' ? (p.meds || []).slice(0, 1) : [], medOther: '', sleep: Math.round((6 + rnd(i + 5) * 3) * 2) / 2, ex: rnd(i + 11) < 0.5 ? 'Yes' : 'No', exHrs: 0.5, types: ['Aerobic'] };
      }
    }
    // Hourly pain on period days and the 2 days before, following hours since the period started:
    // building through the 2 days before, worst in the first few hours, easing over the next days.
    // A different set of waking hours each day (7 to 12 of them), now and then a night hour, and each
    // period a little worse or milder than the last, so the usual range has something to show.
    const peak = { Severe: 8, Moderate: 6, Mild: 4, None: 1 }[p.pain] || 4;
    const WAKING = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22], NIGHT = [0, 2, 3, 5];
    const hoursFor = (i) => {
      let hs = WAKING.filter((h) => rnd(i * 31 + h) < 0.6);
      if (hs.length < 7) hs = hs.concat(WAKING.filter((h) => hs.indexOf(h) < 0).slice(0, 7 - hs.length));
      return NIGHT.filter((h) => rnd(i * 17 + h) < 0.12).concat(hs).sort((a, b) => a - b);
    };
    const tookFor = (level, n) => (level >= 6 ? [TRIED[n % 2 ? 0 : 1]] : level >= 4 && n % 3 === 0 ? [TRIED[1 + (n % 3)]] : []);
    const shape = (h) => (h < 0 ? Math.max(0, 0.4 * (1 + h / 48)) : h <= 4 ? 0.6 + 0.1 * h : Math.max(0.1, Math.exp(-(h - 4) / 36)));
    // Only on days with a sample check-in (and today), so the logged period starts match. Days 1-3
    // are always logged; some days before are skipped.
    for (let i = days; i >= 0; i--) {
      const k = add(t, -i), c = predictor.dayInfo(k);
      const start = c.phase === 'Period' ? add(k, 1 - c.day) : c.until <= 2 ? add(k, c.until) : null;
      if (!start || (c.phase === 'Period' && c.day > 3) || (i > 0 && !logs[k]) || (c.phase !== 'Period' && rnd(i + 31) < 0.3)) continue;
      const hours = {}, base = diff(k, start) * 24 - startHourOf(start);
      const thisPeriod = peak * (0.8 + rnd(diff(start, t) + 900) * 0.4);
      hoursFor(i).forEach((h, j) => {
        if (i === 0 && h > new Date().getHours()) return;
        const level = Math.max(0, Math.min(10, Math.round(shape(base + h) * thisPeriod + (rnd(i * 24 + h) - 0.5) * 2)));
        const took = tookFor(level, i + j);
        hours[slotKey(h)] = { level, took, reliever: took[0] === 'Pain reliever' ? (rnd(i + j) < 0.5 ? 'Ibuprofen' : 'Naproxen') : null };
        // Now and then a second entry in the same hour, half an hour later, a little different.
        if (rnd(i * 48 + h) < 0.2 && !(i === 0 && h === new Date().getHours() && new Date().getMinutes() < 30)) hours[slotKey(h, 30)] = { level: Math.max(0, level - 1), took: [], reliever: null };
      });
      if (Object.keys(hours).length) pain[k] = hours;
    }
    // For an account that tracks pain any day: on most other days with a check-in, the day's worst
    // pain, a little higher late in the cycle and around ovulation.
    for (let i = days; account.painTracker === 'any' && i >= 0; i--) {
      const k = add(t, -i);
      if (pain[k] || !logs[k] || rnd(i + 61) < 0.3) continue;
      const st = stageOf(predictor.dayInfo(k)), base = st === 'late' ? 3 : st === 'ov' ? 2 : 1;
      const level = Math.max(0, Math.min(10, Math.round(base + (rnd(i + 71) - 0.4) * 3)));
      pain[k] = { [PEAK]: { level, took: level >= 4 ? ['Heat pad'] : [], reliever: null } };
    }
    delete habits[add(t, -1)];
    await this.checkins.replaceAll(accountId, logs);
    await this.habits.replaceAll(accountId, habits);
    await this.pain.replaceAll(accountId, pain);
  }
}

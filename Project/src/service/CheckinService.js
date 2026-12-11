/* Daily check-ins, the habits survey and calendar reminders. */
import { add, today } from '../util/dates.js';
import { readSymptoms } from '../model/ai/symptomReader.js';
import { readFoodItems, foodGroupsOf } from '../model/ai/foodReader.js';

/** Days in a row with a check-in, counting back from today (or yesterday if today isn't done yet). */
export function streakFrom(logs) {
  let k = today(), n = 0;
  if (!logs[k]) k = add(k, -1);
  while (logs[k]) { n++; k = add(k, -1); }
  return n;
}

/** Turns check-in sheet answers into the record that's saved.
    startHour (optional) is about when the period started, 0-23; it's kept only on a period day.
    @param {{period:string, flow:string|null, text:string, removed:string[], picked:string[], startHour?:number|null}} a
    @param {string[]} usualSymptoms */
export function buildCheckin(a, usualSymptoms) {
  const items = readSymptoms(a.text, usualSymptoms).filter((i) => a.removed.indexOf(i.name) < 0);
  a.picked.forEach((u) => { if (!items.some((i) => i.name === u)) items.push({ name: u, level: null, mood: u === 'Mood changes' }); });
  const c = { period: a.period, flow: a.period === 'Yes' ? a.flow : null, text: a.text.trim(), symptoms: items, removed: a.removed.slice(), picked: a.picked.slice() };
  if (a.period === 'Yes' && Number.isInteger(a.startHour) && a.startHour >= 0 && a.startHour <= 23) c.startHour = a.startHour;
  return c;
}

export class CheckinService {
  constructor(f) {
    this.checkins = f.getCheckinDAO();
    this.habits = f.getHabitDAO();
    this.reminders = f.getReminderDAO();
    this.foodPrefs = f.getFoodPreferenceDAO();
    this.profiles = f.getProfileDAO();
  }

  /** Saves a check-in and returns the new streak. */
  async saveCheckin(accountId, day, answers) {
    const profile = await this.profiles.get(accountId);
    await this.checkins.save(accountId, day, buildCheckin(answers, profile.symptoms));
    return streakFrom(await this.checkins.getAllForAccount(accountId));
  }

  /** Quick period editing (Calendar > Edit periods): marks days as period days or not.
      changes = { day: true | false }. A day already checked in keeps its symptoms and note; taking
      the period off also clears its flow. A new day gets a check-in with only the period answer.
      Days still to come are ignored. */
  async setPeriodDays(accountId, changes) {
    const t = today(), all = await this.checkins.getAllForAccount(accountId);
    for (const day of Object.keys(changes || {}).sort()) {
      if (day > t) continue;
      const on = !!changes[day], log = all[day];
      if (log) {
        if ((log.period === 'Yes') === on) continue;
        const next = Object.assign({}, log, { period: on ? 'Yes' : 'No' });
        if (!on) { next.flow = null; delete next.startHour; }
        await this.checkins.save(accountId, day, next);
      } else if (on) {
        await this.checkins.save(accountId, day, { period: 'Yes', flow: null, text: '', symptoms: [], removed: [], picked: [] });
      }
    }
  }

  /** Returns an error message, or '' when the habits answers are fine. */
  validateHabits(a) {
    const sl = String(a.sleep).trim(), em = String(a.exMin).trim();
    if (sl !== '' && !(+sl >= 0 && +sl <= 24)) return 'Enter hours of sleep between 0 and 24.';
    if (a.ex === 'Yes' && em !== '' && !(+em >= 0 && +em <= 1440)) return 'Enter exercise minutes between 0 and 1440.';
    return '';
  }

  /** Saves the habits survey. Food groups the person changed by hand (a.fcats; null = back to AI's guess)
      are remembered for next time. */
  async saveHabits(accountId, day, a) {
    for (const k of Object.keys(a.fcats)) {
      if (a.fcats[k] === null) await this.foodPrefs.remove(accountId, k);
      else await this.foodPrefs.set(accountId, k, a.fcats[k]);
    }
    const prefs = await this.foodPrefs.getAll(accountId);
    const sl = String(a.sleep).trim(), em = String(a.exMin).trim();
    const items = readFoodItems(a.food, prefs).filter((x) => a.fremoved.indexOf(x.name) < 0);
    await this.habits.save(accountId, day, {
      food: a.food.trim(), items, foods: foodGroupsOf(items), fremoved: a.fremoved.slice(), meds: a.meds.slice(),
      medOther: a.otherOn ? a.medOther.trim() : '', sleep: sl === '' ? null : +sl, ex: a.ex,
      exHrs: a.ex === 'Yes' && em !== '' ? +em / 60 : 0, types: a.ex === 'Yes' ? a.types.slice() : []
    });
  }

  async toggleReminder(accountId, day) {
    const all = await this.reminders.getAllForAccount(accountId);
    await this.reminders.set(accountId, day, !all[day]);
  }
}

/* Setting up from a saved copy: checking an export (DataService.exportData) before anything is
   saved, and turning it back into what each DAO stores. The same rules as the server's routes
   (model/records.js, model/pain.js), so a damaged or edited file is refused as a whole instead of
   being half restored. */
import { checkinProblem, habitsProblem, MAX_DAYS } from './records.js';
import { painDayProblem, TRACKER_WHEN } from './pain.js';
import { FOOD_GROUPS } from './ai/foodReader.js';
import { isTheme } from './appearance.js';
import { EXPORT_FORMAT } from '../service/DataService.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v, max) => typeof v === 'string' && v.length <= max;
const textList = (v, n, max = 100) => Array.isArray(v) && v.length <= n && v.every((x) => isText(x, max));

/** Checks every day of a { day: record } table. @returns '' or a message naming the day */
function daysProblem(table, what, problem) {
  if (table == null) return '';
  if (!isObj(table)) return what + ' are missing.';
  const days = Object.keys(table);
  if (days.length > MAX_DAYS) return 'There are too many ' + what.toLowerCase() + '.';
  for (const d of days) {
    if (!DAY.test(d)) return what + ': "' + d + '" isn\'t a date.';
    const p = problem(table[d]);
    if (p) return what + ' for ' + d + ': ' + p;
  }
  return '';
}

function profileProblem(p) {
  if (p == null) return '';
  if (!isObj(p)) return 'The sign-up answers are missing.';
  if (p.lastPeriod && !(isText(p.lastPeriod, 10) && DAY.test(p.lastPeriod))) return 'The last period date isn\'t a date.';
  for (const k of ['symptoms', 'meds', 'diagnoses', 'why']) if (p[k] != null && !textList(p[k], 100)) return 'The sign-up answers have an invalid list.';
  for (const k of ['age', 'flow', 'pain', 'bc', 'pregnancy', 'whyOther']) if (p[k] != null && !isText(p[k], 500)) return 'The sign-up answers have an invalid answer.';
  return '';
}

/** Why an export can't be restored, or ''. */
export function backupProblem(data) {
  if (!isObj(data) || data.app !== 'Menstrual Manager') return 'This isn\'t a Menstrual Manager file.';
  if (data.format !== EXPORT_FORMAT) return 'This file was saved by a different version of the app.';
  const a = data.account;
  if (!isObj(a) || (a.type !== 'cycle' && a.type !== 'support')) return 'The account in this file is missing.';
  if (!isText(a.name, 100) || !a.name.trim()) return 'The name in this file is missing.';
  if (a.theme != null && !isTheme(a.theme)) return 'The color theme in this file is unknown.';
  if (a.dismissedHealthCards != null && !textList(a.dismissedHealthCards, 50, 80)) return 'The health check settings in this file are invalid.';
  const prob = profileProblem(data.signUpAnswers)
    || daysProblem(data.checkins, 'Check-ins', checkinProblem)
    || daysProblem(data.habits, 'Habits', habitsProblem)
    || (data.hourlyPain == null ? '' : !isObj(data.hourlyPain) || !(data.hourlyPain.tracker === 'off' || TRACKER_WHEN.includes(data.hourlyPain.tracker)) ? 'The pain tracker setting is invalid.'
      : daysProblem(data.hourlyPain.byDayAndTime, 'Hourly pain', painDayProblem));
  if (prob) return 'This file can\'t be used. ' + prob;
  const foods = data.foodGroupCorrections;
  if (foods != null) {
    if (!isObj(foods) || Object.keys(foods).length > 2000) return 'This file can\'t be used. The food groups are invalid.';
    for (const [name, groups] of Object.entries(foods)) {
      if (!name || name.length > 100 || !Array.isArray(groups) || !groups.every((g) => FOOD_GROUPS.includes(g))) return 'This file can\'t be used. The food groups for "' + name.slice(0, 40) + '" are invalid.';
    }
  }
  if (data.sharing != null && !(isObj(data.sharing) && (data.sharing.symptomsNewConnectionsMaySee == null || textList(data.sharing.symptomsNewConnectionsMaySee, 60)))) return 'This file can\'t be used. The sharing choices are invalid.';
  return '';
}

/** What's in a file, to show before restoring. */
export function backupSummary(data) {
  const n = (t) => Object.keys(t || {}).length, plural = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const cycle = data.account.type === 'cycle';
  return {
    name: data.account.name, username: data.account.username || '', type: data.account.type, savedOn: data.exportedOn || null,
    lines: cycle ? [plural(n(data.checkins), 'check-in'), plural(n(data.habits), 'day') + ' of habits', plural(n(data.hourlyPain && data.hourlyPain.byDayAndTime), 'day') + ' of pain logged'] : ['A close relationship account'],
    connections: (data.peopleWhoSupportMe || []).length + (data.peopleISupport || []).length
  };
}

/** The export as each DAO stores it: { account (settings), profile, checkins, habits, pain, foodPrefs }
    (the shape StorageService's writeEverything takes). Connections aren't included: they belong to
    the other person's account too, so they're made again with an invite code. */
export function backupToSnapshot(data) {
  const a = data.account, hp = data.hourlyPain;
  const account = { theme: a.theme || 'warm', dismissedFlags: a.dismissedHealthCards || [] };
  if (hp) account.painTracker = hp.tracker === 'off' ? null : hp.tracker;
  if (data.sharing && data.sharing.symptomsNewConnectionsMaySee) account.sharedSymptoms = data.sharing.symptomsNewConnectionsMaySee.slice();
  return {
    account, profile: data.signUpAnswers || {},
    checkins: data.checkins || {}, habits: data.habits || {},
    pain: (hp && hp.byDayAndTime) || {}, foodPrefs: data.foodGroupCorrections || {}
  };
}

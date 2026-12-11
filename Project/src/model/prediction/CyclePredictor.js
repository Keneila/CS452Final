/* Cycle prediction for one person. It runs the approaches chosen in config.js and turns their
   results into what the screens ask for. To change HOW something is estimated, edit or swap an
   approach (see config.js); this file only wires them together and does the phase arithmetic.

   Built from:
     profile  sign-up answers
     logs     daily check-ins   { 'YYYY-MM-DD': { period: 'Yes' | 'No', symptoms: [...] } }
     habits   habits surveys    { 'YYYY-MM-DD': { sleep, ex, foods, meds, ... } } (only for the person's own view)
   Everything is calculated on first use and cached. Methods have no side effects. */
import { diff } from '../../util/dates.js';
import { PREDICTION_CONFIG } from './config.js';
import { findPeriodStarts, cycleGaps, periodRuns } from './history.js';
import { summarizePhases, phaseTiming } from './phases.js';

export const PHASES = ['Period', 'Follicular', 'Ovulation window', 'Luteal'];

/** Narrows a phase into the stage used to pick tips: p1, p2, fol, ov, early or late. */
export function stageOf(info) {
  if (info.phase === 'Period') return info.day <= 2 ? 'p1' : 'p2';
  if (info.phase === 'Follicular') return 'fol';
  if (info.phase === 'Ovulation window') return 'ov';
  return info.L - info.day < 7 ? 'late' : 'early';
}

export class CyclePredictor {
  /** pain: the pain tracker log (model/pain.js), used only to compare habits with pain. */
  constructor(profile, logs, habits, config, pain) {
    this.profile = profile || {};
    this.logs = logs || {};
    this.habits = habits || {};
    this.pain = pain || {};
    this.config = config || PREDICTION_CONFIG;
    this._model = null;
    this._habitPatterns = null;
  }

  /** Starting point, learned cycle and period length, and the period starts they're based on. */
  model() {
    if (this._model) return this._model;
    const c = this.config, s = c.settings;
    const start = c.startingPoint(this.profile, s);
    const starts = findPeriodStarts(this.profile, this.logs);
    const cycle = c.cycleLength({ start, gaps: cycleGaps(starts), settings: s });
    const period = c.periodLength({ start, runs: periodRuns(this.logs), settings: s });
    const L = cycle.days;
    const P = Math.min(period.days, L - 8); // leave room for the rest of the cycle
    return (this._model = { start, starts, cycle, period, L, P });
  }

  /** Average cycle length (L) and period length (P) in days. */
  settings() { const m = this.model(); return { L: m.L, P: m.P }; }

  /** Known period start days, oldest first. */
  periodStarts() { return this.model().starts; }

  /** The most recent known period start on or before day k. */
  anchorFor(k) {
    const l = this.periodStarts();
    let base = l[0];
    l.forEach((d) => { if (d <= k) base = d; });
    return base;
  }

  /** Estimate for one day:
      { day, L, P, ov, phase, fertile, until }
      day = cycle day (1-based), ov = estimated ovulation day, until = days until the next period (0 during one). */
  dayInfo(k) {
    const c = this.settings(), n = diff(k, this.anchorFor(k));
    const day = ((n % c.L) + c.L) % c.L + 1;
    const ov = Math.max(c.L - 14, c.P + 3);
    const phase = day <= c.P ? 'Period' : day < ov - 2 ? 'Follicular' : day <= ov + 1 ? 'Ovulation window' : 'Luteal';
    return { day, L: c.L, P: c.P, ov, phase, fertile: day > c.P && day >= ov - 5 && day <= ov + 1, until: day <= c.P ? 0 : c.L - day + 1 };
  }

  stageOn(k) { return stageOf(this.dayInfo(k)); }

  /** Pregnancy and menopause turn predictions off. */
  isPaused() { return this.profile.pregnancy === 'Pregnant' || this.profile.pregnancy === 'Menopause'; }

  /** Show dates as rough when the answers suggest it or logged cycles vary a lot. */
  isUncertain() { const m = this.model(); return !!(m.start.rough || m.cycle.irregular); }

  /** Personal symptom hints for day k: { stage, note, mine } (see symptoms/ in config.js). */
  symptomOutlook(k, info) {
    const c = info || this.dayInfo(k), stage = stageOf(c);
    const r = this.config.symptoms({ k, info: c, stage, profile: this.profile, logs: this.logs, dayInfo: (d) => this.dayInfo(d), settings: this.config.settings });
    return { stage, note: r.note, mine: r.mine };
  }

  /** Patterns between habits and symptoms (and pain), strongest first (see habits/ in config.js). */
  habitPatterns() {
    if (!this._habitPatterns) {
      this._habitPatterns = this.config.habits({ logs: this.logs, habits: this.habits, pain: this.pain, stageOn: (d) => this.stageOn(d), settings: this.config.settings });
    }
    return this._habitPatterns;
  }

  /** The strongest habit pattern that matters for a stage, optionally only one group ('sleep', 'move', 'eat'). */
  habitTip(stage, group) {
    return this.habitPatterns().filter((p) => p.stages.indexOf(stage) > -1 && (!group || p.group === group))[0] || null;
  }

  /** What's usually logged in each phase (see phases.js). */
  phaseSummary() {
    if (!this._phases) this._phases = summarizePhases(this.logs, (d) => this.stageOn(d));
    return this._phases;
  }

  /** When a phase group happens next: { fromDay, toDay, startsIn }. */
  phaseTiming(group) { return phaseTiming(group, this); }

  /** Everything the app has learned, for Profile and Insights. */
  learned() {
    const m = this.model();
    return { start: m.start, cycle: m.cycle, period: m.period, L: m.L, P: m.P, habits: this.habitPatterns(), maxShown: this.config.settings.habits.maxShown, extraSymptomBonus: this.config.settings.habits.extraSymptomBonus || 0 };
  }
}

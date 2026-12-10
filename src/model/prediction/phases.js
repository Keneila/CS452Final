/* Phases as people talk about them, built from the stages the predictor uses
   (p1/p2 = period, fol = follicular, ov = ovulation, early/late = luteal). */
import { today, add, diff } from '../../util/dates.js';

export const PHASE_GROUPS = [
  { id: 'period', name: 'Period', stages: ['p1', 'p2'], phrase: 'during your period', tips: 'your period' },
  { id: 'follicular', name: 'Follicular', stages: ['fol'], phrase: 'in your follicular phase', tips: 'the follicular phase' },
  { id: 'ovulation', name: 'Ovulation', stages: ['ov'], phrase: 'around ovulation', tips: 'ovulation' },
  { id: 'after', name: 'After ovulation', stages: ['early'], phrase: 'after ovulation', tips: 'after ovulation' },
  { id: 'before', name: 'Before your period', stages: ['late'], phrase: 'before your period', tips: 'before your period' }
];

export function phaseGroup(id) { return PHASE_GROUPS.filter((g) => g.id === id)[0] || null; }
export function groupOfStage(stage) { return PHASE_GROUPS.filter((g) => g.stages.indexOf(stage) > -1)[0]; }

/** "before your period" or "during your period and before your period" for a pattern's stages. */
export function phrasesFor(stages) {
  const names = PHASE_GROUPS.filter((g) => g.stages.some((s) => stages.indexOf(s) > -1)).map((g) => g.phrase);
  if (names.length > 2) return 'at several points in your cycle';
  return names.join(' and ');
}

/** For each phase: how many past days were logged in it and how often each symptom came up.
    Returns [{ ...group, days, symptoms: [{ name, count, share }] }], symptoms most common first. */
export function summarizePhases(logs, stageOn) {
  const t = today(), out = PHASE_GROUPS.map((g) => Object.assign({}, g, { days: 0, counts: {} }));
  Object.keys(logs).forEach((d) => {
    if (d > t) return;
    const g = out.filter((x) => x.stages.indexOf(stageOn(d)) > -1)[0];
    g.days++;
    (logs[d].symptoms || []).forEach((s) => { g.counts[s.name] = (g.counts[s.name] || 0) + 1; });
  });
  return out.map((g) => {
    const symptoms = Object.keys(g.counts).map((name) => ({ name, count: g.counts[name], share: g.counts[name] / g.days })).sort((a, b) => b.count - a.count);
    const { counts, ...rest } = g;
    return Object.assign(rest, { symptoms });
  });
}

/** When a phase happens: { fromDay, toDay } cycle days, and startsIn (0 = happening now). */
export function phaseTiming(group, predictor) {
  const t = today(), L = predictor.settings().L, days = [];
  let startsIn = null;
  for (let i = 0; i < L; i++) {
    const k = add(t, i), info = predictor.dayInfo(k);
    if (group.stages.indexOf(predictor.stageOn(k)) > -1) { days.push(info.day); if (startsIn === null) startsIn = diff(k, t); }
  }
  return { fromDay: days.length ? Math.min(...days) : null, toDay: days.length ? Math.max(...days) : null, startsIn };
}

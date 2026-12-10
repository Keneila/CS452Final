/* View-model helpers used by more than one presenter. */
import { healthCheck } from '../model/healthCheck.js';
import { firstName } from '../util/names.js';
import { ENERGY_WORDS } from '../service/ContentService.js';

/** A form field's value on the website. The phone app passes values in instead. */
export function field(id) {
  const e = typeof document !== 'undefined' && document.getElementById(id);
  return e ? e.value : '';
}

/** Data for the "Viewing X's cycle" button, or null to hide it. */
export function viewingPillModel(ctx) {
  const s = ctx.subject, opts = ctx.viewOptions, own = ctx.own;
  if (!s || (own && opts.length < 2)) return null;
  const index = opts.map((o) => o.id).indexOf(s.id);
  const next = opts[(index + 1) % opts.length];
  return {
    own, name: firstName(s), rel: own ? '' : ctx.relWithSubject, count: opts.length, index,
    nextName: next && next.id === ctx.me.id ? 'your own cycle' : firstName(next) + '\'s cycle'
  };
}

/** "You might feel" for a day: the stage's usual feelings plus personal notes from the predictor.
    @returns {{ text, note, topic, mine }} */
export function feelFor(ctx, k, info) {
  const o = ctx.predictor.symptomOutlook(k, info), S = ctx.content.stage(o.stage);
  return { text: S.summary.feel, note: o.note, topic: S.feelTopic, mine: o.mine };
}

/** A habit pattern as a sentence: "After nights with 8+ hours of sleep, you logged headache less often (2 of 9 days vs 6 of 10)." */
export function habitSentence(p) {
  return 'After ' + p.after + ', you logged ' + p.symptom.toLowerCase() + ' ' + (p.effect === 'helps' ? 'less' : 'more') + ' often (' + p.sOn + ' of ' + p.nOn + ' days vs ' + p.sOff + ' of ' + p.nOff + ').';
}

/** Short note for a Today row or the Forecast, or '' when there's no pattern. */
export function habitNote(p) { return p ? 'Your pattern: ' + habitSentence(p).charAt(0).toLowerCase() + habitSentence(p).slice(1) : ''; }

/** One row of a close relationship's view. Labels speak to the supporter about the other person.
    @returns {{ icon, label, value }} icon is a key of I in view/components.js */
export function supportRow(content, key, st, nm, tense) {
  const S = content.stage(st).summary, e = content.stage(st).energy, past = tense === 'past';
  return {
    feel: { icon: 'face', label: nm + (past ? ' may have felt' : ' might feel'), value: S.feel },
    help: { icon: 'heart', label: past ? 'What may have helped' : 'How you can help', value: S.help },
    snack: { icon: 'food', label: 'Snacks to have around', value: S.snack },
    together: { icon: 'run', label: 'Ideas to do together', value: S.together },
    supplies: { icon: 'clip', label: 'Supplies to have ready', value: S.supplies },
    checkin: { icon: 'heart', label: 'Ways to check in', value: S.checkin },
    plans: { icon: 'sun', label: nm + '\'s energy for plans', value: ENERGY_WORDS[e] + '. ' + S.plans }
  }[key];
}

/** The health check for the person's own cycle (model/healthCheck.js), worked out once per render.
    null for someone you support, or while predictions are paused. */
export function healthFor(ctx) {
  if (!ctx.own || !ctx.subject || ctx.subject.type !== 'cycle') return null;
  if (ctx._health === undefined) {
    const s = ctx.subject;
    ctx._health = healthCheck({ profile: s.profile, logs: s.logs, pain: s.pain || {}, predictor: ctx.predictor });
  }
  return ctx._health;
}

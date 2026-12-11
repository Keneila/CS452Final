/* Insights tab (was Forecast): the 7-day forecast, "Your patterns", and a detail page per phase.
   Routes: #/insights (next 7 days), #/insights/patterns, #/insights/phase/<id>.
   Close relationships only get the 7-day forecast: patterns come from private check-ins and habits. */
import { today, add, parse, diff, DL, MON } from '../util/dates.js';
import { firstName } from '../util/names.js';
import { stageOf } from '../model/prediction/CyclePredictor.js';
import { phaseGroup, groupOfStage, phrasesFor } from '../model/prediction/phases.js';
import { standardDeviation } from '../model/prediction/history.js';
import { viewFor, relPhrase } from '../model/relationships.js';
import { ENERGY_WORDS } from '../service/ContentService.js';
import { InsightsView, PhaseDetailView } from '../view/InsightsView.js';
import { noSubject } from '../view/components.js';
import { viewingPillModel, feelFor, supportRow, habitSentence, healthFor } from './shared.js';

const FC_K = { help: 'HELP', snack: 'SNACKS', together: 'TOGETHER', supplies: 'SUPPLIES', checkin: 'CHECK IN', plans: 'PLANS', feel: 'FEEL' };
const GROUP_ICON = { sleep: 'moon', move: 'run', eat: 'food', meds: 'clip' };
/** Library article for each phase group. */
const PHASE_ARTICLE = { period: 'menstrual', follicular: 'follicular', ovulation: 'ovulation', after: 'luteal', before: 'luteal' };

const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const pct = (s, n) => (n ? Math.round(s / n * 100) : 0);
const overlaps = (a, b) => a.some((x) => b.indexOf(x) > -1);

/** "a", "a and b", "a, b and c" */
const andList = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

/** When the habit came before, in everyday words: "after you had chips the day before". */
function whenPhrase(x) {
  if (x.group === 'eat') return x.window === 'week' ? 'when you\'d had ' + x.word + ' in the past week' : 'after you had ' + x.word + ' the day before';
  return 'after ' + x.after;
}

/** Patterns grouped by food or habit. Within one, each symptom is listed once (when it was found both
    the day before and over the week, the stronger one is kept), strongest first. Habits are ranked by
    their strongest pattern's score, plus `bonus` for each extra symptom (settings.habits.extraSymptomBonus). */
function byHabit(list, bonus = 0) {
  const by = new Map();
  list.forEach((x) => {
    if (!by.has(x.base)) by.set(x.base, []);
    const g = by.get(x.base);
    if (!g.some((y) => y.symptom === x.symptom)) g.push(x);
  });
  const rank = (g) => Math.max(...g.map((x) => x.score || 0)) + bonus * (g.length - 1);
  return [...by.values()].sort((a, b) => rank(b) - rank(a));
}

/** What seems to help: one card per food or habit, with "with it / without" bars for each symptom. */
export function helpList(helps, bonus) {
  return byHabit(helps, bonus).map((list) => {
    const first = list[0], timings = [...new Set(list.map((x) => x.timing))];
    const stages = [...new Set(list.flatMap((x) => x.stages))];
    return {
      icon: GROUP_ICON[first.group] || 'spark', label: first.label,
      context: (timings.length === 1 ? timings[0] : timings[0] + ' or ' + timings.slice(1).join(' or ').toLowerCase()) + ' · ' + phrasesFor(stages),
      summary: cap(andList(list.map((x) => x.symptom.toLowerCase()))) + ' showed up less often.',
      rows: list.map((x) => ({
        name: x.symptom,
        symptom: list.length > 1 ? x.symptom + (timings.length > 1 ? ' (' + x.timing.toLowerCase() + ')' : '') : null,
        on: { s: x.sOn, n: x.nOn, pct: pct(x.sOn, x.nOn) }, off: { s: x.sOff, n: x.nOff, pct: pct(x.sOff, x.nOff) }
      }))
    };
  });
}

/** Worth watching: one entry per food or habit (strongest first), with every symptom that showed up
    more often after it. A symptom found both the day before and over the week keeps the stronger one. */
export function watchList(hurts, bonus) {
  return byHabit(hurts, bonus).map((list) => {
    const first = list[0], when = whenPhrase(first);
    const nums = (x) => x.sOn + ' of ' + x.nOn + ' days ' + (whenPhrase(x) === when ? (x.window === 'day' ? 'after' : 'with it') : whenPhrase(x)) + ', only ' + x.sOff + ' of ' + x.nOff + ' days without';
    if (list.length === 1) {
      return { label: first.label, tag: first.symptom, details: [],
        text: 'You had ' + first.symptom.toLowerCase() + ' on ' + first.sOn + ' of ' + first.nOn + ' days ' + when + ', but only ' + first.sOff + ' of ' + first.nOff + ' days without it.' };
    }
    return { label: first.label, tag: plural(list.length, 'symptom'),
      text: cap(andList(list.map((x) => x.symptom.toLowerCase()))) + ' showed up more often ' + when + ':',
      details: list.map((x) => x.symptom + ': ' + nums(x) + '.') };
  });
}

export class InsightsPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui;
    this.actions = {
      fcToggle: (el) => { const i = +el.getAttribute('data-i'); ui.fcOpen = ui.fcOpen === i ? -1 : i; return app.render(); },
      cyclesToggle: () => { ui.cyclesOpen = !ui.cyclesOpen; return app.render(); },
      healthToggle: () => { ui.healthOpen = !ui.healthOpen; return app.render(); }
    };
  }

  present(ctx, route) {
    const r = this.model(ctx, route);
    if (r.kind === 'noSubject') return noSubject('insights', ctx.openRequests);
    if (r.kind === 'phase') return PhaseDetailView(r.vm);
    if (r.vm.view === 'pain') r.vm.painHtml = this.app.presenters.pain.insightsHtml(r.vm.pain);
    return InsightsView(r.vm);
  }

  /** What Insights shows for a route (route.a: 'patterns' | 'pain' | 'phase', route.b: the phase id
      or 'month'), shared by the website and the phone app:
      { kind: 'noSubject' } | { kind: 'phase', vm: PhaseDetailView's } | { kind: 'main', vm: InsightsView's },
      where a Pain view's vm.pain is PainPresenter.insightsData(). */
  model(ctx, route) {
    const s = ctx.subject;
    if (!s) return { kind: 'noSubject' };
    const own = ctx.own, p = ctx.predictor, nm = firstName(s);
    const group = route.a === 'phase' ? phaseGroup(route.b) : null;
    const pain = this.app.presenters.pain, painTab = pain.showTab(ctx);
    const view = own && painTab && route.a === 'pain' ? 'pain' : !own || p.isPaused() ? 'week' : group ? 'phase' : route.a === 'patterns' ? 'patterns' : 'week';
    if (view === 'phase') return { kind: 'phase', vm: this.phaseModel(ctx, group) };

    const vm = { view, own, painTab, pill: viewingPillModel(ctx), title: own ? 'Insights' : nm + '\'s 7-day forecast', paused: null };
    if (view === 'pain') {
      vm.sub = route.b === 'month' ? 'Your worst pain each day this month. Private to you.' : 'Your pain by the hour, from midnight to midnight. Private to you.';
      vm.painView = route.b === 'month' ? 'month' : 'day';
      vm.pain = pain.insightsData(ctx, vm.painView);
      return { kind: 'main', vm };
    }
    if (p.isPaused()) {
      vm.paused = own ? 'Predictions are turned off during ' + (s.profile.pregnancy === 'Menopause' ? 'menopause' : 'pregnancy') + '.' : nm + '\'s predictions are paused right now.';
      vm.sub = '';
      return { kind: 'main', vm };
    }
    if (view === 'patterns') Object.assign(vm, this.patternsModel(ctx));
    else Object.assign(vm, this.weekModel(ctx));
    return { kind: 'main', vm };
  }

  // ---------- Next 7 days ----------
  weekModel(ctx) {
    const s = ctx.subject, own = ctx.own, p = ctx.predictor, content = ctx.content, nm = firstName(s), t = today();
    const rel = own ? '' : ctx.relWithSubject, V = viewFor(rel);
    const ev = own ? this.app.services.calendar.eventsFor(s.profile) : {};
    const days = [];
    for (let i = 0; i < 7; i++) {
      const k = add(t, i), c = p.dayInfo(k), st = stageOf(c), C = content.stage(st), per = c.phase === 'Period', f = feelFor(ctx, k, c), d = parse(k);
      const open = this.app.ui.fcOpen === i, g = groupOfStage(st);
      days.push({
        i, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DL[d.getDay()], date: MON[d.getMonth()] + ' ' + d.getDate(),
        period: per, tag: per ? 'Period' : c.phase === 'Ovulation window' ? 'Ovulation' : c.phase, open,
        head: per && c.day === 1 ? 'Period likely starts · ' + C.summary.feel.toLowerCase() : (own ? '' : nm + ': ') + C.summary.feel,
        energy: C.energy, energyWord: ENERGY_WORDS[C.energy],
        event: ev[k] ? { title: ev[k].time + ' ' + ev[k].title + '.', tip: this.app.services.calendar.eventTip(p, k) } : null,
        rows: own ? [['SLEEP', C.summary.sleep], ['MOVE', C.summary.move], ['EAT', C.summary.eat]] : V.fc.map((key) => [FC_K[key], supportRow(content, key, st, nm, 'now').value]),
        why: C.why + (own && f.note ? ' ' + f.note : ''),
        // Personal patterns for this part of the cycle, and a way into the phase page (own view only).
        patterns: own && open ? {
          lines: p.habitPatterns().filter((x) => x.stages.indexOf(st) > -1).slice(0, 2).map(habitSentence),
          href: '#/insights/phase/' + g.id, label: 'All tips for ' + g.tips
        } : null
      });
    }
    return {
      days,
      sub: 'Built from cycle research and ' + (own ? 'your own logs' : 'their estimated cycle, with tips picked for you as ' + relPhrase(rel)) + '. Tap a day for details.'
    };
  }

  // ---------- Your patterns ----------
  patternsModel(ctx) {
    const s = ctx.subject, p = ctx.predictor, l = p.learned(), prof = s.profile, ui = this.app.ui;
    const cycles = l.cycle.cycles, last = (l.cycle.details || []).slice(-3), longest = Math.max(1, ...last.map((g) => g.days));
    const habitDays = Object.keys(s.habits || {}).length;
    const recentHabitDays = Object.keys(s.habits || {}).filter((d) => d <= today() && diff(today(), d) < l.L).length;
    const helps = l.habits.filter((x) => x.effect === 'helps'), hurts = l.habits.filter((x) => x.effect === 'hurts');
    const hc = healthFor(ctx);
    return {
      // Closed by default; the badge on the closed card says whether anything is worth mentioning.
      health: hc && {
        open: !!ui.healthOpen,
        badge: hc.watch ? { status: 'watch', mark: '!', text: hc.watch + ' to mention' }
          : hc.items.some((i) => i.status === 'ok') ? { status: 'ok', mark: '✓', text: 'All typical' } : { status: 'unknown', mark: '–', text: 'Not enough yet' },
        sub: hc.watch ? plural(hc.watch, 'thing') + ' worth mentioning to a doctor.' + (hc.items.some((i) => i.status === 'ok') ? ' The rest looks typical.' : '') : 'Nothing stands out in what you\'ve logged.',
        rows: hc.items.map((i) => ({ name: i.name, text: i.text, status: i.status, tag: { ok: 'Typical', watch: 'Worth mentioning', unknown: 'Not enough yet' }[i.status], mark: { ok: '✓', watch: '!', unknown: '–' }[i.status] }))
      },
      sub: 'What your logs show so far, from ' + plural(cycles.length, 'logged cycle') + ' and ' + plural(habitDays, 'day') + ' of habits.',
      cycle: {
        stats: [
          { label: 'Cycle', value: l.L, unit: 'days', note: prof.unsure ? 'You weren\'t sure' : 'You said ' + l.start.cycleLength },
          { label: 'Period', value: l.P, unit: 'days', note: prof.periodUnsure ? 'You weren\'t sure' : 'You said ' + l.start.periodLength },
          cycles.length >= 2
            ? { label: 'Varies by', value: '±' + Math.max(1, Math.round(standardDeviation(cycles))), unit: Math.round(standardDeviation(cycles)) > 1 ? 'days' : 'day', note: l.cycle.irregular ? 'Irregular' : 'Fairly regular' }
            : { label: 'Logged', value: cycles.length, unit: cycles.length === 1 ? 'cycle' : 'cycles', note: 'Learning' }
        ],
        open: !!ui.cyclesOpen,
        last: last.map((g) => { const d = parse(g.from); return { label: MON[d.getMonth()] + ' ' + d.getDate(), days: g.days, pct: Math.round(g.days / longest * 100) }; }),
        periods: l.period.periods.slice(-3)
      },
      helps: helpList(helps, l.extraSymptomBonus).slice(0, l.maxShown),
      watch: watchList(hurts, l.extraSymptomBonus).slice(0, l.maxShown),
      phases: p.phaseSummary().map((g) => {
        const usual = g.symptoms.slice(0, 2).map((x) => x.name.toLowerCase()).join(', ');
        const helping = helps.filter((x) => overlaps(x.stages, g.stages)).slice(0, 2).map((x) => x.label.toLowerCase());
        return { id: g.id, name: g.name, line: (usual ? 'Usually: ' + usual : 'Nothing logged here yet') + ' · ' + (helping.length ? 'Helps: ' + helping.join(', ') : 'No patterns yet') };
      }),
      progress: l.habits.length ? null : { cycles: Math.min(cycles.length, 3), habitDays: Math.min(recentHabitDays, l.L), target: l.L }
    };
  }

  // ---------- One phase ----------
  phaseModel(ctx, g) {
    const p = ctx.predictor, timing = p.phaseTiming(g), summary = p.phaseSummary().filter((x) => x.id === g.id)[0];
    const pats = p.habitPatterns().filter((x) => overlaps(x.stages, g.stages));
    // One entry per habit, listing every symptom it lines up with.
    const tips = (list) => {
      const by = {};
      list.forEach((x) => { (by[x.label] = by[x.label] || []).push(x.symptom + ' on ' + x.sOn + ' of ' + x.nOn + ' days after, vs ' + x.sOff + ' of ' + x.nOff); });
      return Object.keys(by).map((label) => ({ label, text: by[label].join('. ') }));
    };
    const when = [];
    if (timing.fromDay) when.push(timing.fromDay === timing.toDay ? 'Cycle day ' + timing.fromDay : 'Cycle days ' + timing.fromDay + '–' + timing.toDay);
    if (timing.startsIn === 0) when.push('you\'re in it now');
    else if (timing.startsIn != null) when.push('next one starts in about ' + plural(timing.startsIn, 'day'));
    return {
      id: g.id, name: g.name, when: when.join(' · '), days: summary.days,
      usual: summary.symptoms.slice(0, 4).map((x) => ({ name: x.name, pct: Math.round(x.share * 100) })),
      more: tips(pats.filter((x) => x.effect === 'helps')),
      less: tips(pats.filter((x) => x.effect === 'hurts')),
      article: '#/library/phases/' + PHASE_ARTICLE[g.id]
    };
  }
}

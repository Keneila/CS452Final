/* Report for a doctor (#/report): a printable summary of the person's own logs (model/report.js).
   Food and symptom log (#/report/food): patterns between food and symptoms (and pain), and every
   logged day (model/foodReport.js).
   Habit log (#/report/habits): sleep, exercise and medicines with symptoms and pain alongside, week
   by week and day by day (model/habitReport.js). The two logs share one time range and switch between
   each other at the top.
   Both are opened from Profile. "Print or save as PDF" uses the browser's print dialog; print styles in
   style.css hide everything but the report. Only for the person's own cycle account. */
import { MON, DL, parse, today } from '../util/dates.js';
import { painWord } from '../model/pain.js';
import { buildReport } from '../model/report.js';
import { healthCheck } from '../model/healthCheck.js';
import { buildFoodReport } from '../model/foodReport.js';
import { buildHabitReport } from '../model/habitReport.js';
import { ReportView, FoodReportView, HabitReportView } from '../view/ReportView.js';
import { helpList, watchList } from './InsightsPresenter.js';

export const REPORT_RANGES = [3, 6, 12];
export const FOOD_RANGES = [1, 2, 3];
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** The time range chips for the food and habit logs. */
const logRanges = (months) => FOOD_RANGES.map((m) => ({ v: m, label: m === 1 ? '1 month' : m + ' months', on: m === months }));

/** "Jun 4, 2026" */
function dateLong(k) { const d = parse(k); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const span = (a, b, unit) => (a == null ? '—' : a === b ? plural(a, unit) : a + '–' + b + ' ' + unit + 's');

export class ReportPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    app.ui.reportMonths = 6;
    app.ui.logMonths = 1;
    this.actions = {
      reportRange: (el) => { app.ui.reportMonths = +el.getAttribute('data-v'); return app.render(); },
      logRange: (el) => { app.ui.logMonths = +el.getAttribute('data-v'); return app.render(); },
      reportPrint: () => app.print()
    };
  }

  /** The report's view model. ctx.me is the signed-in person; it only covers their own logs. */
  model(ctx) {
    const me = ctx.me, months = this.app.ui.reportMonths;
    if (me.type !== 'cycle') return { none: 'Reports are for accounts that track a cycle.' };
    const r = buildReport({ profile: me.profile, logs: me.logs, pain: me.pain || {}, habits: me.habits, predictor: ctx.predictor, months });
    const s = r.summary, b = r.background;
    const hc = healthCheck({ profile: me.profile, logs: me.logs, pain: me.pain || {}, predictor: ctx.predictor });
    const glance = [
      ['Cycle length', s.cycleAvg != null ? 'About ' + s.cycleAvg + ' days' : 'Not enough logged yet', s.cycleCount ? 'Range ' + span(s.cycleMin, s.cycleMax, 'day') + ', from ' + plural(s.cycleCount, 'full cycle') : ''],
      ['Period length', s.periodAvg != null ? 'About ' + s.periodAvg + ' days' : 'Not enough logged yet', s.periodAvg != null ? 'Range ' + span(s.periodMin, s.periodMax, 'day') : ''],
      ['Last period started', s.lastStart ? dateLong(s.lastStart) : 'Not logged', s.nextExpected ? 'Next expected around ' + dateLong(s.nextExpected) + ' (estimate)' : ''],
      ['Worst pain', r.pain ? r.pain.severeDays ? plural(r.pain.severeDays, 'day') + ' at 7 or more out of 10' : 'No days at 7 or more' : 'Not tracked', r.pain ? plural(r.pain.daysLogged, 'day') + ' with pain logged' : '']
    ];
    return {
      months, ranges: REPORT_RANGES.map((m) => ({ v: m, label: m === 12 ? '1 year' : m + ' months', on: m === months })),
      name: me.name, age: b.age ? String(b.age).replace(' to ', '–') : null, generated: dateLong(today()),
      covering: dateLong(r.from) + ' – ' + dateLong(r.to), coverage: plural(r.daysLogged, 'day') + ' checked in · ' + plural(r.cycles.length, 'period') + ' logged',
      glance,
      discuss: hc ? hc.items.filter((i) => i.status === 'watch').map((i) => ({ title: i.name + '.', text: i.text })) : [],
      cycles: r.cycles.slice().reverse().map((c) => ({
        start: dateLong(c.start),
        cycle: c.cycleDays != null ? c.cycleDays + ' d' : 'Current',
        period: c.periodDays != null ? c.periodDays + ' d' : c.periodSoFar + '+ d',
        flow: c.heaviest ? c.heaviest + (c.heavyDays > 1 ? ' · ' + c.heavyDays + ' days' : '') : '—',
        pain: c.worstPain != null ? c.worstPain + '/10' : '—'
      })),
      pain: r.pain && {
        byDay: r.pain.byPeriodDay.map((d) => ({ day: 'Day ' + d.day, avg: d.avg + '/10', max: d.max + '/10', word: painWord(Math.round(d.avg)), cycles: plural(d.cycles, 'period') })),
        other: r.pain.other ? 'On ' + plural(r.pain.other.days, 'other day') + ' with pain logged, the worst averaged ' + r.pain.other.avg + '/10 (highest ' + r.pain.other.max + (r.pain.other.severe ? '; ' + plural(r.pain.other.severe, 'day') + ' at 7 or more' : '') + ').' : '',
        method: 'Pain is self-rated from 0 (none) to 10 (worst imaginable). ' + (r.pain.hourlyDays ? plural(r.pain.hourlyDays, 'day') + ' were logged hour by hour; ' : '') + 'the numbers here are each day\'s worst.',
        tried: r.pain.tried.map((t) => t.name + ' (' + plural(t.days, 'day') + ')')
      },
      symptoms: r.symptoms.slice(0, 10).map((x) => ({ name: x.name, cycles: r.cycles.length ? x.cycles + ' of ' + r.cycles.length : '—', days: plural(x.days, 'day') })),
      meds: r.meds.map((m) => m.name + ' (' + plural(m.days, 'day') + ')'),
      background: [
        ['Age', b.age || 'Not answered'], ['Birth control', b.bc || 'Not answered'], ['Life stage', b.stage || 'Not answered'],
        ['Diagnoses', b.diagnoses.length ? b.diagnoses.join(', ') : 'None given'], ['Regular medicines', b.meds.length ? b.meds.join(', ') : 'None given'],
        ['Usual pain (at sign-up)', b.usualPain || 'Not answered'], ['Usual flow (at sign-up)', b.usualFlow || 'Not answered']
      ]
    };
  }

  /** The food and symptom log's view model, for the signed-in person's own logs. */
  foodModel(ctx) {
    const me = ctx.me, months = this.app.ui.logMonths;
    if (me.type !== 'cycle') return { none: 'Reports are for accounts that track a cycle.' };
    const pain = me.pain || {}, tracksPain = !!me.account.painTracker || Object.keys(pain).length > 0;
    const predictor = this.app.services.prediction.fromData(me.profile, me.logs, me.habits, pain);
    const r = buildFoodReport({ logs: me.logs, habits: me.habits, pain, predictor, months });
    const pats = predictor.habitPatterns(), bonus = predictor.learned().extraSymptomBonus;
    const helps = helpList(pats.filter((x) => x.effect === 'helps'), bonus), hurts = pats.filter((x) => x.effect === 'hurts');
    // Foods under "Worth watching" are marked in the day-by-day log.
    const flagged = new Set(hurts.filter((x) => x.kind === 'item').map((x) => x.item));
    const dayLabel = (k) => { const d = parse(k); return DL[d.getDay()].slice(0, 3) + ' ' + MON[d.getMonth()] + ' ' + d.getDate(); };
    const ex = (e) => (e === true ? 'Exercised' : e ? 'Exercised ' + e + ' min' : e === false ? 'No exercise' : '');
    return {
      months, ranges: logRanges(months),
      name: me.name, generated: dateLong(today()), covering: dateLong(r.from) + ' – ' + dateLong(r.to), tracksPain,
      coverage: [plural(r.counts.food, 'day') + ' with food', plural(r.counts.symptoms, 'day') + ' with symptoms'].concat(tracksPain ? [plural(r.counts.pain, 'day') + ' with pain'] : []).join(' · '),
      glance: [
        ['Most eaten', r.foods.length ? r.foods.slice(0, 6).map((f) => cap(f.name) + ' (' + f.days + ')').join(', ') : 'No food logged'],
        ['Most logged symptoms', r.symptoms.length ? r.symptoms.slice(0, 6).map((x) => x.name + ' (' + x.days + ')').join(', ') : 'None logged']
      ].concat(tracksPain ? [['Pain', r.painAvg != null ? 'Worst of the day averaged ' + r.painAvg + '/10, highest ' + r.painMax + '/10' : 'None logged']] : []),
      helps: helps.map((h) => ({ label: h.label, text: h.summary, rows: h.rows.map((x) => x.name + ': ' + x.on.s + ' of ' + x.on.n + ' days with it, ' + x.off.s + ' of ' + x.off.n + ' without') })),
      watch: watchList(hurts, bonus).map((w) => ({ label: w.label, text: w.text, rows: w.details })),
      days: r.days.map((d) => ({
        date: dayLabel(d.k),
        cycle: d.period ? 'Period' + (d.flow ? ' · ' + d.flow.toLowerCase() : '') : d.cycleDay ? 'Cycle day ' + d.cycleDay : '',
        foods: d.foods.map((f) => ({ name: f, flagged: flagged.has(f.toLowerCase()) })),
        other: [d.sleep != null ? 'Slept ' + d.sleep + ' h' : '', ex(d.exercise)].filter(Boolean).join(' · '),
        symptoms: d.symptoms.map((x) => x.name + (x.level ? ' (' + x.level.toLowerCase() + ')' : '')).join(', '),
        note: d.note, pain: d.pain != null ? d.pain + '/10' : ''
      })),
      flaggedAny: flagged.size > 0
    };
  }

  /** The habit log's view model, for the signed-in person's own logs. */
  habitModel(ctx) {
    const me = ctx.me, months = this.app.ui.logMonths;
    if (me.type !== 'cycle') return { none: 'Reports are for accounts that track a cycle.' };
    const pain = me.pain || {}, tracksPain = !!me.account.painTracker || Object.keys(pain).length > 0;
    const predictor = this.app.services.prediction.fromData(me.profile, me.logs, me.habits, pain);
    const goodSleep = predictor.config.settings.habits.goodSleepHours;
    const r = buildHabitReport({ logs: me.logs, habits: me.habits, pain, predictor, months, goodSleep });
    const pats = predictor.habitPatterns().filter((x) => x.group !== 'eat'), bonus = predictor.learned().extraSymptomBonus;
    const s = r.sleep, e = r.exercise;
    const short = (k) => { const d = parse(k); return MON[d.getMonth()] + ' ' + d.getDate(); };
    const dayLabel = (k) => { const d = parse(k); return DL[d.getDay()].slice(0, 3) + ' ' + short(k); };
    const exText = (x) => (x.did == null ? '' : !x.did ? 'No' : x.minutes ? x.minutes + ' min' : 'Yes');
    return {
      months, ranges: logRanges(months),
      name: me.name, generated: dateLong(today()), covering: dateLong(r.from) + ' – ' + dateLong(r.to), tracksPain,
      coverage: [plural(r.counts.habits, 'day') + ' with habits', plural(r.counts.symptoms, 'day') + ' with symptoms'].concat(tracksPain ? [plural(r.counts.pain, 'day') + ' with pain'] : []).join(' · '),
      glance: [
        ['Sleep', s.nights ? 'About ' + s.avg + ' hours a night (' + (s.min === s.max ? s.min : s.min + '–' + s.max) + ' h), ' + goodSleep + '+ hours on ' + s.good + ' of ' + plural(s.nights, 'night') : 'Not logged'],
        ['Exercise', e.logged ? 'On ' + e.days + ' of ' + plural(e.logged, 'day') + ' logged' + (e.minutes ? ', ' + e.minutes + ' minutes in all' : '') + (e.types.length ? '. Mostly ' + e.types.slice(0, 3).map((t) => t.name.toLowerCase()).join(', ') : '') : 'Not logged'],
        ['Medicines', r.meds.length ? r.meds.map((m) => m.name + ' (' + plural(m.days, 'day') + ')').join(', ') : 'None logged']
      ],
      helps: helpList(pats.filter((x) => x.effect === 'helps'), bonus).map((h) => ({ label: h.label, text: h.summary, rows: h.rows.map((x) => x.name + ': ' + x.on.s + ' of ' + x.on.n + ' days with it, ' + x.off.s + ' of ' + x.off.n + ' without') })),
      watch: watchList(pats.filter((x) => x.effect === 'hurts'), bonus).map((w) => ({ label: w.label, text: w.text, rows: w.details })),
      goodSleep,
      weeks: r.weeks.map((w) => ({
        // The first and last weeks are cut to the report's dates.
        label: short(w.from < r.from ? r.from : w.from) + ' – ' + short(w.to > r.to ? r.to : w.to),
        sleep: w.nights ? w.sleepAvg + ' h' : '', nights: w.nights ? plural(w.nights, 'night') : '',
        good: w.nights ? w.goodNights + ' of ' + w.nights : '—',
        exercise: w.exLogged ? w.exDays + ' of ' + plural(w.exLogged, 'day') : '', exMinutes: w.exMinutes ? w.exMinutes + ' min' : '',
        symptoms: plural(w.symptomDays, 'day'), pain: w.painAvg != null ? w.painAvg + '/10' : ''
      })),
      days: r.days.map((d) => ({
        date: dayLabel(d.k), cycle: d.period ? 'Period' + (d.flow ? ' · ' + d.flow.toLowerCase() : '') : d.cycleDay ? 'Cycle day ' + d.cycleDay : '',
        sleep: d.sleep != null ? d.sleep + ' h' : '', shortSleep: d.sleep != null && d.sleep < goodSleep - 2,
        exercise: exText(d.exercise), exTypes: d.exercise.types.join(', ').toLowerCase(), meds: d.meds.join(', '),
        symptoms: d.symptoms.map((x) => x.name + (x.level ? ' (' + x.level.toLowerCase() + ')' : '')).join(', '),
        pain: d.pain != null ? d.pain + '/10' : ''
      }))
    };
  }

  present(ctx, r) {
    if (r && r.a === 'food') return FoodReportView(this.foodModel(ctx));
    if (r && r.a === 'habits') return HabitReportView(this.habitModel(ctx));
    return ReportView(this.model(ctx));
  }
}

/* Calendar screen and the topic pages opened from it. */
import { today, keyOf, parse, diff, fmt, hrs, MONTHS } from '../util/dates.js';
import { firstName } from '../util/names.js';
import { stageOf } from '../model/prediction/CyclePredictor.js';
import { viewFor } from '../model/relationships.js';
import { symptomLabel } from '../model/ai/symptomReader.js';
import { ENERGY_WORDS } from '../service/ContentService.js';
import { CalendarView } from '../view/CalendarView.js';
import { TopicView } from '../view/TopicView.js';
import { noSubject, nav } from '../view/components.js';
import { viewingPillModel, feelFor, supportRow } from './shared.js';

function freshCal() { const t = today(), d0 = parse(t); return { y: d0.getFullYear(), m: d0.getMonth(), sel: t, topic: null }; }

export class CalendarPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui;
    this.actions = {
      calSel: (el) => { ui.cal.sel = el.getAttribute('data-day'); return app.render(); },
      calPrev: () => { const c = ui.cal; c.m--; if (c.m < 0) { c.m = 11; c.y--; } return app.render(); },
      calNext: () => { const c = ui.cal; c.m++; if (c.m > 11) { c.m = 0; c.y++; } return app.render(); },
      calToday: () => { ui.cal = null; return app.render(); },
      topic: async (el) => {
        if (!ui.cal) ui.cal = freshCal();
        ui.cal.topic = el.getAttribute('data-topic');
        await app.render();
        const m = app.root && app.root.querySelector('main'); if (m) m.scrollTop = 0;
      },
      topicClose: () => { ui.cal.topic = null; return app.render(); },
      // Quick period editing: tap days to mark them as period days, then Save (CheckinService.setPeriodDays).
      periodEdit: () => { ui.cal.edit = { changes: {} }; return app.render(); },
      periodEditCancel: () => { ui.cal.edit = null; return app.render(); },
      periodToggle: (el) => { this.togglePeriodDay(el.getAttribute('data-day')); return app.render(); },
      periodEditSave: async () => {
        const ch = ui.cal.edit.changes, n = Object.keys(ch).length;
        if (n) await app.services.checkins.setPeriodDays(app.ctx.me.id, ch);
        ui.cal.edit = null;
        return app.toast(n ? 'Period days saved' : 'No changes');
      },
      reminder: async () => { await app.services.checkins.toggleReminder(app.ctx.me.id, ui.cal.sel); return app.render(); }
    };
  }

  /** Whether day k is a period day in the edit: the change made, else what was logged. */
  periodOn(k) {
    const ch = this.app.ui.cal.edit.changes, log = this.app.ctx.me.logs[k];
    return k in ch ? ch[k] : !!(log && log.period === 'Yes');
  }

  togglePeriodDay(k) {
    if (k > today()) return;
    const ch = this.app.ui.cal.edit.changes, log = this.app.ctx.me.logs[k], was = !!(log && log.period === 'Yes'), now = !this.periodOn(k);
    if (now === was) delete ch[k]; else ch[k] = now;
  }

  present(ctx) {
    const r = this.model(ctx);
    if (r.kind === 'noSubject') return noSubject('calendar', ctx.openRequests);
    if (r.kind === 'topic') return TopicView(r.vm) + nav('calendar');
    return CalendarView(r.vm);
  }

  /** What the Calendar shows, shared by the website and the phone app:
      { kind: 'noSubject' } | { kind: 'topic', vm: TopicView's } | { kind: 'edit' | 'month', vm: CalendarView's } */
  model(ctx) {
    const ui = this.app.ui, s = ctx.subject, content = ctx.content;
    if (!s) return { kind: 'noSubject' };
    const own = ctx.own, p = ctx.predictor, t = today();
    if (!ui.cal) ui.cal = freshCal();
    const c = ui.cal;
    if (c.topic && content.topic(c.topic)) {
      return { kind: 'topic', vm: { topic: content.topic(c.topic), backLabel: fmt(c.sel), readerName: own ? null : firstName(s) } };
    }

    const first = new Date(c.y, c.m, 1), len = new Date(c.y, c.m + 1, 0).getDate(), pz = p.isPaused();
    if (!own) c.edit = null;
    if (c.edit) return { kind: 'edit', vm: this.editModel(c, first, len) };
    const ev = own ? this.app.services.calendar.eventsFor(s.profile) : {};
    const rel = own ? '' : ctx.relWithSubject, V = viewFor(rel), showFertile = own ? s.profile.bc !== 'Yes' : s.shared.fertile && V.fertile;

    // Month grid
    const cells = [];
    for (let d = 1; d <= len; d++) {
      const k = keyOf(new Date(c.y, c.m, d)), cy = p.dayInfo(k), isToday = k === t, sel = k === c.sel, past = k <= t;
      const log = own ? s.logs[k] : null;
      let cls = 'day', kind = '';
      if (log && log.period === 'Yes') { cls += ' period'; kind = ', period logged'; }
      else if (!pz && cy.phase === 'Period' && !(log && past)) { cls += ' pred'; kind = ', estimated period'; }
      else if (!pz && cy.fertile && showFertile) { cls += ' fertile'; kind = ', estimated fertile window'; }
      if (isToday) cls += ' today';
      if (sel) cls += ' sel';
      if (log) cls += ' logged';
      cells.push({ k, d, cls, sel, label: fmt(k, true) + (isToday ? ', today' : '') + kind + (log ? ', checked in' : '') + (ev[k] ? ', event' : '') });
    }

    // Selected day
    const k2 = c.sel, sc = p.dayInfo(k2), n = diff(k2, t), isPast = n < 0;
    const vm = {
      title: MONTHS[c.m] + ' ' + c.y, showToday: c.sel !== t || c.m !== parse(t).getMonth(), pill: viewingPillModel(ctx),
      blanks: first.getDay(), cells, showFertile, own,
      day: { k: k2, title: fmt(k2, true), phaseLine: pz ? '' : 'Cycle day ' + sc.day + ' · ' + sc.phase, badge: n === 0 ? 'today' : !own ? 'estimate' : isPast ? (s.logs[k2] ? 'logged' : 'notLogged') : 'prediction' },
      event: null, missing: null, logged: null, habits: null, prediction: null
    };
    if (own && ev[k2]) vm.event = { time: ev[k2].time, title: ev[k2].title, tip: this.app.services.calendar.eventTip(p, k2), on: !!s.reminders[k2] };
    if (own) {
      const log2 = s.logs[k2], hab = s.habits[k2];
      if (!log2 && n <= 0) vm.missing = { isToday: n === 0 };
      if (log2) {
        const sy = log2.symptoms || [];
        const rows = [
          { label: 'Period', value: log2.period === 'Yes' ? 'Yes' + (log2.flow ? ', ' + log2.flow.toLowerCase() + ' flow' : '') : 'No', topic: 'flow' },
          { label: 'Symptoms', value: sy.length ? sy.map(symptomLabel).join(', ') : 'None noted', topic: sy.some((x) => x.name === 'Cramps') ? 'cramps' : sy.some((x) => x.mood) ? 'mood' : 'symptoms' }
        ];
        if (log2.text) rows.push({ label: 'Your note', value: log2.text, topic: 'symptoms' });
        vm.logged = { rows };
      }
      if (n < 0 || hab) {
        vm.habits = { has: !!hab, rows: hab ? [
          { label: 'Foods eaten', value: (hab.items && hab.items.length ? hab.items.map((x) => x.name).join(', ') : hab.food) || 'Not noted', topic: 'cravings' },
          { label: 'Food groups', value: (hab.foods || []).join(', ') || 'Not sorted', topic: 'cravings' },
          { label: 'Medications', value: hab.meds.concat(hab.medOther ? [hab.medOther] : []).join(', ') || 'None', topic: 'meds' },
          { label: 'Sleep', value: hab.sleep == null ? 'Not noted' : hrs(hab.sleep), topic: 'sleep' },
          { label: 'Exercise', value: hab.ex === 'Yes' ? (hab.exHrs ? hrs(hab.exHrs) : 'Yes') + (hab.types.length ? ' · ' + hab.types.join(', ').toLowerCase() : '') : hab.ex || 'Not noted', topic: 'energy' }
        ] : null };
      }
    }
    if (!pz && (n >= 0 || !own)) {
      const st = stageOf(sc), C = content.stage(st), f = feelFor(ctx, k2, sc);
      const pr = [{ label: 'Phase', value: sc.phase + ', day ' + sc.day, topic: 'phase' }];
      if (own) pr.push({ label: 'You might feel', value: f.text, topic: f.topic }, { label: 'Energy', value: ENERGY_WORDS[C.energy], topic: 'energy' }, { label: 'Sleep need', value: C.summary.sleep, topic: 'sleep' });
      else {
        if (sc.phase !== 'Period' && sc.until) pr.push({ label: 'Next period', value: 'In about ' + sc.until + ' day' + (sc.until === 1 ? '' : 's'), topic: 'flow' });
        V.cal.forEach((key) => { const r = supportRow(content, key, st, firstName(s), isPast ? 'past' : 'now'); pr.push({ label: r.label, value: r.value + (key === 'feel' && f.note ? ' ' + f.note : ''), topic: key === 'plans' ? 'energy' : key === 'checkin' ? 'mood' : f.topic }); });
      }
      vm.prediction = { isPast, rows: pr };
    }
    vm.canEdit = own;
    return { kind: 'month', vm };
  }

  /** The month while editing period days: every past day can be tapped on or off. */
  editModel(c, first, len) {
    const t = today(), ch = c.edit.changes, cells = [];
    for (let d = 1; d <= len; d++) {
      const k = keyOf(new Date(c.y, c.m, d)), on = this.periodOn(k), future = k > t;
      cells.push({ k, d, on, future, changed: k in ch, cls: 'day' + (on ? ' period' : '') + (k === t ? ' today' : '') + (k in ch ? ' changed' : ''), label: fmt(k, true) + (on ? ', period day' : '') + (future ? ', still to come' : '') });
    }
    const added = Object.keys(ch).filter((k) => ch[k]).length, removed = Object.keys(ch).length - added;
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    return {
      edit: { summary: added || removed ? [added ? plural(added, 'day') + ' added' : '', removed ? plural(removed, 'day') + ' taken off' : ''].filter(Boolean).join(', ') : 'No changes yet' },
      title: MONTHS[c.m] + ' ' + c.y, blanks: first.getDay(), cells
    };
  }
}

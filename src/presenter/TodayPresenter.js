/* Today screen: which day is shown, and the "Today at a glance" rows. */
import { today, add, diff, fmt, relName, relShort } from '../util/dates.js';
import { firstName } from '../util/names.js';
import { stageOf } from '../model/prediction/CyclePredictor.js';
import { viewFor, focusForOwner, relPhrase } from '../model/relationships.js';
import { symptomLabel } from '../model/ai/symptomReader.js';
import { streakFrom } from '../service/CheckinService.js';
import { TodayView } from '../view/TodayView.js';
import { noSubject } from '../view/components.js';
import { viewingPillModel, feelFor, supportRow, habitNote, healthFor } from './shared.js';
import { todayFlag } from '../model/healthCheck.js';

export class TodayPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui;
    this.actions = {
      dayPrev: () => { const n = diff(ui.day || today(), today()); if (n > -7) { ui.day = add(ui.day || today(), -1); return app.render(); } },
      dayNext: () => { const n = diff(ui.day || today(), today()); if (n < 7) { ui.day = add(ui.day || today(), 1); return app.render(); } },
      dayToday: () => { ui.day = null; return app.render(); },
      gToggle: (el) => { const k = el.getAttribute('data-k'); ui.gOpen[k] = !ui.gOpen[k]; return app.render(); },
      // Opens Insights > Your patterns with the health check dropdown open.
      flagSee: () => { app.ui.healthOpen = true; app.go('#/insights/patterns'); },
      flagNotNow: async (el) => { await app.services.accounts.dismissFlag(app.ctx.me.account, el.getAttribute('data-key')); return app.render(); }
    };
  }

  /** "Period in ~5 days" and similar. */
  countdownText(s, k, c, own) {
    const n = diff(k, today()), log = own && s.logs[k];
    if (log && log.period === 'Yes') return n < 0 ? 'You logged your period this day' : 'You logged your period today';
    if (c.until === 0) return (n < 0 ? 'Was estimated period day ' : 'Estimated period day ') + c.day;
    const d = c.until + ' day' + (c.until === 1 ? '' : 's');
    const who = own ? 'Period' : firstName(s) + '\'s period';
    return n < 0 ? who + ' was ~' + d + ' away' : n > 0 ? who + ' ~' + d + ' away' : who + ' in ~' + d;
  }

  present(ctx) {
    const vm = this.model(ctx);
    return vm.noSubject ? noSubject('today', ctx.openRequests) : TodayView(vm);
  }

  /** The screen's data (see TodayView for its shape), or { noSubject: true } for a supporter who
      isn't connected yet. Shared by the website and the phone app. */
  model(ctx) {
    const ui = this.app.ui, me = ctx.me, s = ctx.subject;
    if (!s) return { noSubject: true };
    const own = ctx.own, p = ctx.predictor, content = ctx.content;
    const t = today(), k = ui.day || t, n = diff(k, t), c = p.dayInfo(k), st = stageOf(c), C = content.stage(st).summary;
    const tense = n < 0 ? 'past' : n > 0 ? 'future' : 'now';
    const vm = {
      k, n, dayName: relName(k), dayLong: fmt(k, true), pill: viewingPillModel(ctx), openRequests: ctx.openRequests,
      approvals: me.type === 'cycle' ? ctx.ownerLinks.filter((l) => l.status === 'pending').map((l) => ({ supporter: l.supporter, name: l.supporterName, rel: l.rel, focus: focusForOwner(l.rel), share: this.app.presenters.connections.shareModel(l) })) : [],
      openDetails: ui.openDetails,
      paused: null, cycle: null, checkin: null, glance: null,
      // A health-check card, only today and only when a pattern has just changed (model/healthCheck.js).
      flag: own && n === 0 ? todayFlag(healthFor(ctx), me.account.dismissedFlags || []) : null,
      fab: this.app.presenters.pain.fab(ctx, k),
      canLogPain: this.app.presenters.pain.fabShown(ctx, k)
    };

    if (p.isPaused()) vm.paused = { own, meno: s.profile.pregnancy === 'Menopause', name: firstName(s) };
    else vm.cycle = { info: c, countdown: this.countdownText(s, k, c, own), phaseArticle: content.phaseArticle(c.phase), uncertainWho: p.isUncertain() ? (own ? 'Your' : firstName(s) + '\'s') : null };

    if (own && n <= 0) {
      const log = s.logs[k], dayTxt = fmt(k), sk = streakFrom(s.logs), showStreak = !!log && n === 0, hd = add(k, -1);
      vm.checkin = {
        k, log,
        icon: showStreak ? 'flame' : log ? 'check' : 'plus',
        title: showStreak ? sk + '-day streak!' : log ? 'You checked in on ' + dayTxt : (n === 0 ? 'How are you doing today?' : 'How were you doing on ' + dayTxt + '?'),
        sub: showStreak ? 'You checked in today · tap to review or edit' : log ? 'Tap to review or edit' : n === 0 ? '' : 'You can still add this day',
        habDay: hd, habDone: !!s.habits[hd], habWhen: relShort(hd),
        loggedSummary: log && n < 0 ? (log.period === 'Yes' ? 'Period, ' + (log.flow || 'flow not set').toLowerCase() + ' flow' : 'No period') + (log.symptoms && log.symptoms.length ? ' · ' + log.symptoms.map(symptomLabel).join(', ') : '') : ''
      };
    }

    if (!p.isPaused()) {
      const f = feelFor(ctx, k, c), nm = firstName(s), X = content.explanations(st, !own), rel = own ? '' : ctx.relWithSubject;
      const rows = own ? [
        ['face', tense === 'past' ? 'You may have felt' : 'You might feel', f.text, f.note, 'feel'],
        ['food', tense === 'past' ? 'Foods that may have helped' : tense === 'future' ? 'Plan to eat' : 'Eat', C.eat, habitNote(p.habitTip(st, 'eat')), 'eat'],
        ['run', tense === 'past' ? 'Movement that fit' : tense === 'future' ? 'Plan to move' : 'Move', C.move, habitNote(p.habitTip(st, 'move')), 'move'],
        ['moon', tense === 'past' ? 'Sleep you likely needed' : 'Sleep', C.sleep, habitNote(p.habitTip(st, 'sleep')), 'sleep']
      ] : viewFor(rel).today.map((key) => { const r = supportRow(content, key, st, nm, tense); return [r.icon, r.label, r.value, key === 'feel' ? f.note : '', key]; });
      vm.glance = {
        title: own ? (tense === 'past' ? 'That day at a glance' : tense === 'future' ? 'What to expect' : 'Today at a glance') : (tense === 'past' ? 'How ' + nm + ' may have been' : tense === 'future' ? 'What to expect for ' + nm : 'Supporting ' + nm + ' today'),
        focusLine: own ? '' : 'Picked for you as ' + relPhrase(rel) + ': ' + viewFor(rel).focus + '.',
        rows: rows.map((r) => ({ icon: r[0], label: r[1], value: r[2], note: r[3], key: r[4], open: !!ui.gOpen[r[4]], extra: X[r[4]], link: content.tipLink(r[4], c.phase) }))
      };
    }
    return vm;
  }
}

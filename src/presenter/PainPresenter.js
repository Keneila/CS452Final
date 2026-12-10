/* Hourly pain tracker: the floating "Log pain" button on Today, the "Log pain" sheet, the Pain tab
   in Insights (#/insights/pain) and the Profile setting. Patterns come from PainPredictor through
   PredictionService.painFrom; saving goes through PainService. Only for the person's own cycle:
   hourly pain is never shown to close relationships. */
import { today, add, fmt, relName, parse, diff, keyOf } from '../util/dates.js';
import { ANCHORS, TRIED, PEAK, painWord, slotKey, slotOf, slotLabel, hourLabel, hoursLabel, parseSlot, highestOf } from '../model/pain.js';
import { keyLabel } from '../model/prediction/PainPredictor.js';
import { PainSheetView, painFab, painInsights, painMonth, painSettingCard } from '../view/PainView.js';

const HINTS = { None: 'No pain right now', Mild: 'Noticeable, but you can carry on', Moderate: 'Hard to ignore; it gets in the way', Severe: 'Hard to do anything else' };
const lower = (w) => w.toLowerCase();
const about = (v) => 'about ' + Math.round(v) + ' (' + lower(painWord(Math.round(v))) + ')';
const NEAR = /^[bpa]\d+$/;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export class PainPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui, sh = () => ui.sheet;
    ui.pain = { day: null, sel: { today: null, usual: null } };
    this.actions = {
      openPain: (el) => this.openSheet(el && el.getAttribute('data-day')),
      painNow: () => { this.pickNow(); return app.render(); },
      painChangeTime: () => { this.pickEarlier(); return app.render(); },
      painWheel: (el) => { this.setWheel(el.getAttribute('data-col'), el.getAttribute('data-v')); return app.render(); },
      painMonth: (el) => {
        const cur = ui.pain.month || today().slice(0, 7), d = parse(cur + '-01');
        d.setMonth(d.getMonth() + +el.getAttribute('data-d'));
        const next = keyOf(d).slice(0, 7);
        if (next <= today().slice(0, 7)) ui.pain.month = next;
        return app.render();
      },
      painLevel: (el) => { sh().level = +el.getAttribute('data-v'); sh().loaded = false; sh().err = ''; return app.render(); },
      painTry: (el) => {
        const v = el.getAttribute('data-v'), t = sh().took, i = t.indexOf(v);
        if (i > -1) t.splice(i, 1); else t.push(v);
        return app.render();
      },
      painSave: () => this.save(),
      painRemove: () => this.remove(),
      setPainTracker: async (el) => { await app.services.pain.setTracker(app.ctx.me.id, el.getAttribute('data-v') || null); return app.render(); },
      painDay: (el) => { ui.pain.day = el.getAttribute('data-v'); ui.pain.sel.usual = null; return app.render(); },
      painHour: (el) => { ui.pain.sel[el.getAttribute('data-c')] = +el.getAttribute('data-h'); return app.render(); },
      painHourStep: (el) => {
        const c = el.getAttribute('data-c'), cur = ui.pain.sel[c] != null ? ui.pain.sel[c] : this.lastDefault[c] || 0;
        ui.pain.sel[c] = (cur + +el.getAttribute('data-d') + 24) % 24;
        return app.render();
      }
    };
    this.lastDefault = {};
  }

  /** The tracker setting and the predictor for the signed-in person's own cycle. */
  state(ctx) {
    const s = ctx.subject, svc = this.app.services;
    const setting = svc.pain.settingOf(s.account);
    return { setting, pp: svc.prediction.painFrom(ctx.predictor, s.pain || {}), log: s.pain || {} };
  }

  /** Whether Today shows the floating button: own cycle, today, and a day logged by the hour (the
      period and the days around it). Other days in "any day" mode ask in the daily check-in instead. */
  fab(ctx, k) { return this.fabShown(ctx, k) ? painFab() : ''; }
  fabShown(ctx, k) {
    if (!ctx.own || ctx.me.type !== 'cycle' || k !== today()) return false;
    const { setting, pp } = this.state(ctx);
    return setting.on && pp.logKindOn(k, setting.when) === 'hourly';
  }

  /** Whether the daily check-in for day k asks for the peak of the day's pain, given the period
      answer in the sheet: "any day" mode, answered "No", and a day not logged by the hour. Returns
      { level } (what's saved now, or null) or null when it doesn't ask. */
  peakAsked(ctx, k, period) {
    const { setting, log } = this.state(ctx);
    if (!ctx.own || !setting.on || setting.when !== 'any' || period !== 'No') return null;
    // Judge the day with this answer in place of whatever was saved before.
    const logs = Object.assign({}, ctx.predictor.logs || {}, { [k]: Object.assign({}, (ctx.predictor.logs || {})[k], { period }) });
    const cycle = Object.create(ctx.predictor, { logs: { value: logs } });
    if (this.app.services.prediction.painFrom(cycle, log).logKindOn(k, 'any') !== 'peak') return null;
    const e = (log[k] || {})[PEAK];
    return { level: e ? e.level : null };
  }

  /** Saves (or, when cleared, removes) the peak answered in the check-in. Keeps what they took. */
  async savePeakFromCheckin(accountId, k, level) {
    const e = ((this.app.ctx.me.pain || {})[k] || {})[PEAK];
    if (level == null) { if (e) await this.app.services.pain.saveSlot(accountId, k, PEAK, null); return; }
    await this.app.services.pain.saveSlot(accountId, k, PEAK, { level, took: e ? e.took || [] : [], reliever: e ? e.reliever || null : null });
  }

  /** Whether Insights shows the Pain tab. */
  showTab(ctx) {
    if (!ctx.own || ctx.me.type !== 'cycle') return false;
    return this.app.services.pain.settingOf(ctx.subject.account).on || Object.keys(ctx.subject.pain || {}).length > 0;
  }

  settingCard(ctx) { return painSettingCard(this.settingModel(ctx)); }
  /** Profile's tracker setting: { when: null | 'period' | 'any' } */
  settingModel(ctx) { const st = this.app.services.pain.settingOf(ctx.me.account); return { when: st.on ? st.when : null }; }

  // ---------- Log pain sheet ----------
  /** Opens the "Log pain" sheet. With no day: today, "now". With a day (from the month view): that
      day, to back-log it. Days the tracker asks for the day's worst get that sheet instead of times. */
  async openSheet(day) {
    const t = today(), d = day || t, { setting, pp } = this.state(this.app.ctx);
    const mode = pp.logKindOn(d, setting.when) === 'peak' ? 'peak' : 'hourly';
    const now = d === t && !day;
    this.app.ui.sheet = { kind: 'pain', mode, day: d, fixedDay: !!day, when: now ? 'now' : 'earlier', slot: mode === 'peak' ? PEAK : now || d === t ? slotOf(new Date()) : this.startSlot(d), level: null, took: [], reliever: '', err: '', existing: false };
    this.loadEntry();
    await this.app.render();
    this.app.focusId('sh-close');
  }

  /** Fills the sheet from what's already saved for its day and time, so picking a logged time edits it.
      A number already chosen is kept. */
  loadEntry() {
    const sh = this.app.ui.sheet, e = sh.slot ? ((this.app.ctx.me.pain || {})[sh.day] || {})[sh.slot] : null;
    sh.existing = !!e;
    sh.loaded = !!e && sh.level == null;
    if (sh.loaded) { sh.level = e.level; sh.took = (e.took || []).slice(); sh.reliever = e.reliever || ''; }
    sh.err = '';
  }

  /** Moves the sheet to another day and half-hour; an entry loaded from the old one is cleared first. */
  setSlot(day, slot) {
    const sh = this.app.ui.sheet;
    if (sh.loaded) { sh.level = null; sh.took = []; sh.reliever = ''; }
    sh.day = day; sh.slot = slot;
    this.loadEntry();
  }

  /** Whether a half-hour on day is still to come (today, later than now). */
  future(day, hour, minute) {
    const n = new Date(), t = today();
    return day > t || (day === t && (hour > n.getHours() || (hour === n.getHours() && minute > n.getMinutes())));
  }

  /** Where the wheels start for a day picked from the month view: its last logged half-hour, or noon. */
  startSlot(day) {
    const keys = Object.keys((this.app.ctx.me.pain || {})[day] || {}).filter((k) => k !== PEAK).map(parseSlot).filter(Boolean);
    if (!keys.length) return slotKey(12);
    const last = keys.reduce((a, b) => (b.hour * 60 + b.minute > a.hour * 60 + a.minute ? b : a));
    return slotKey(last.hour, last.minute);
  }

  pickNow() { this.app.ui.sheet.when = 'now'; this.setSlot(today(), slotOf(new Date())); }
  /** "Change": shows the wheels, starting at the time already chosen. */
  pickEarlier() { this.app.ui.sheet.when = 'earlier'; }

  /** One wheel moved (col: day, hour, minute or ampm). A time still to come moves back to now. */
  setWheel(col, v) {
    const sh = this.app.ui.sheet, cur = parseSlot(sh.slot || slotKey(12));
    let day = sh.day, h = cur.hour, m = cur.minute;
    if (col === 'day') day = v;
    else if (col === 'hour') h = (+v % 12) + (h >= 12 ? 12 : 0);
    else if (col === 'minute') m = +v;
    else if (col === 'ampm') h = (h % 12) + (v === 'PM' ? 12 : 0);
    if (this.future(day, h, m)) { day = today(); const n = slotOf(new Date()); return this.setSlot(day, n); }
    this.setSlot(day, slotKey(h, m));
  }

  /** The "When" part of the sheet. By default it is now; "Change" shows phone-alarm style wheels:
      the day (today and the earlier days of this period, the days logged by the hour), hour, :00 or :30, and AM/PM. Values
      still to come are dimmed; an hour with something logged has a dot. */
  pickerModel() {
    const sh = this.app.ui.sheet, t = today(), n = new Date(), { setting, pp } = this.state(this.app.ctx);
    const logged = (this.app.ctx.me.pain || {})[sh.day] || {}, cur = parseSlot(sh.slot || slotKey(12)), pm = cur.hour >= 12;
    // Today and the days before it in this same stretch of hourly days (this period so far).
    const days = [t];
    for (let d = add(t, -1); !sh.fixedDay && days.length < 14 && pp.logKindOn(d, setting.when) === 'hourly'; d = add(d, -1)) days.unshift(d);
    const hourOf = (h12) => (h12 % 12) + (pm ? 12 : 0);
    const cols = [];
    if (days.length > 1) cols.push({ col: 'day', label: 'Day', items: days.map((d) => ({ v: d, label: d === t ? 'Today' : d === add(t, -1) ? 'Yesterday' : fmt(d), on: d === sh.day, disabled: false })) });
    cols.push({ col: 'hour', label: 'Hour', items: [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => {
      const h = hourOf(x);
      return { v: String(x), label: String(x), on: h === cur.hour, disabled: this.future(sh.day, h, 0), logged: !!(logged[slotKey(h)] || logged[slotKey(h, 30)]) };
    }) });
    cols.push({ col: 'minute', label: 'Minutes', items: [0, 30].map((m) => ({ v: String(m), label: m ? '30' : '00', on: cur.minute === m, disabled: this.future(sh.day, cur.hour, m) })) });
    cols.push({ col: 'ampm', label: 'AM or PM', items: ['AM', 'PM'].map((x) => ({ v: x, label: x, on: (x === 'PM') === pm, disabled: x === 'PM' && this.future(sh.day, 12, 0) })) });
    const e = logged[sh.slot];
    return {
      when: sh.when, canNow: !sh.fixedDay,
      nowLabel: n.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      dayLabel: fmt(sh.day, true), cols,
      note: e ? 'You logged ' + e.level + ' for ' + slotLabel(sh.slot) + '. Saving replaces it.' : ''
    };
  }

  async save() {
    const app = this.app, sh = app.ui.sheet;
    if (sh.level == null) { sh.err = 'Choose a number from 0 to 10.'; return app.render(); }
    const entry = { level: sh.level, took: sh.took, reliever: sh.took.indexOf('Pain reliever') > -1 ? (sh.reliever || '').trim() || null : null };
    const err = await app.services.pain.saveSlot(app.ctx.me.id, sh.day, sh.slot, entry);
    if (err) { sh.err = err; return app.render(); }
    app.ui.sheet = null;
    const when = sh.day === today() ? '' : sh.day === add(today(), -1) ? ', yesterday' : ', ' + fmt(sh.day);
    return app.toast(sh.mode === 'peak' ? 'Peak pain saved' + (when || ' for today') : 'Pain saved for ' + slotLabel(sh.slot) + when);
  }

  async remove() {
    const app = this.app, sh = app.ui.sheet;
    await app.services.pain.saveSlot(app.ctx.me.id, sh.day, sh.slot, null);
    app.ui.sheet = null;
    return app.toast('Entry removed');
  }

  presentSheet() { return PainSheetView(this.sheetModel()); }

  /** The Log pain sheet's data (see PainSheetView), shared by the website and the phone app. */
  sheetModel() {
    const sh = this.app.ui.sheet, w = sh.level == null ? 'Tap a number' : painWord(sh.level), t = today();
    const peak = sh.mode === 'peak';
    return {
      mode: sh.mode, title: peak ? 'Peak pain' : 'How much pain?',
      lead: peak ? 'What was the peak of your pain ' + (sh.day === t ? 'today' : sh.day === add(t, -1) ? 'yesterday' : 'that day') + '?' : '',
      level: sh.level, word: w, hint: sh.level == null ? '0 is no pain, 10 is the worst you can imagine' : HINTS[w],
      anchors: ANCHORS, tried: peak ? null : TRIED, took: sh.took, reliever: sh.reliever, picker: peak ? null : this.pickerModel(),
      existing: sh.existing, err: sh.err,
      saveLabel: peak ? (sh.existing ? 'Update peak pain' : 'Save peak pain') : !sh.slot ? 'Save' : (sh.existing ? 'Update ' : 'Save for ') + slotLabel(sh.slot) + (sh.day === t ? '' : sh.day === add(t, -1) ? ' yesterday' : ', ' + fmt(sh.day)),
      day: fmt(sh.day, true) + (sh.day === t ? ' (today)' : '')
    };
  }

  // ---------- Insights: Month ----------
  /** The month view: a calendar colored by each day's worst pain, with period days marked. Days the
      tracker asks about (up to today) can be tapped to back-log them. */
  monthModel(ctx) {
    const ui = this.app.ui, t = today(), { setting, pp, log } = this.state(ctx), logs = ctx.subject.logs || {};
    const month = ui.pain.month || t.slice(0, 7), first = month + '-01', d0 = parse(first);
    const cells = [], lead = d0.getDay();
    for (let i = 0; i < lead; i++) cells.push(null);
    const worst = [];
    for (let d = first; d.slice(0, 7) === month; d = add(d, 1)) {
      const level = highestOf(log[d]), kind = pp.logKindOn(d, setting.when), future = d > t;
      if (level != null) worst.push({ d, level, near: kind === 'hourly' || !!Object.keys(log[d] || {}).find((k) => k !== PEAK) });
      cells.push({
        day: d, n: +d.slice(8), level, band: level == null ? 0 : level <= 3 ? (level === 0 ? 0 : 1) : level <= 6 ? 2 : 3,
        period: !!(logs[d] && logs[d].period === 'Yes'), today: d === t, future, hourly: kind === 'hourly',
        tappable: !future && !!kind && setting.on,
        aria: fmt(d, true) + (level != null ? ', worst pain ' + level + ' (' + lower(painWord(level)) + ')' : ', nothing logged') + (logs[d] && logs[d].period === 'Yes' ? ', period day' : '')
      });
    }
    while (cells.length % 7) cells.push(null);
    const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : null);
    const top = worst.reduce((a, b) => (!a || b.level > a.level ? b : a), null);
    const nearAvg = avg(worst.filter((x) => x.near).map((x) => x.level)), otherAvg = avg(worst.filter((x) => !x.near).map((x) => x.level));
    const lines = [];
    if (worst.length) lines.push('Logged on ' + worst.length + ' day' + (worst.length === 1 ? '' : 's') + '. Worst: ' + top.level + ' on ' + fmt(top.d) + '.');
    if (nearAvg != null && otherAvg != null) lines.push('Around your period your worst averaged ' + nearAvg + '; on other days, ' + otherAvg + '.');
    return {
      title: MONTHS[d0.getMonth()] + ' ' + d0.getFullYear(), canNext: month < t.slice(0, 7), cells,
      lines, hint: setting.on ? (setting.when === 'any' ? 'Tap a day to add or change it. Period days are logged by the hour; other days take one number, the worst that day.' : 'Tap a period day to add or change its hours.') : 'Turn the tracker on in Profile to add days.'
    };
  }

  // ---------- Insights: Pain tab ----------
  /** Text for one hour of a chart: { when: '9–10 AM', text, sub } (sub: the usual, or how much it varied). */
  hourRead(h, usual, mine) {
    const when = hoursLabel(h, h + 1);
    const usualText = usual ? 'Usually ' + about(usual.level) : '';
    const range = usual ? (usual.samples > 1 && usual.high > usual.low ? 'From ' + Math.round(usual.low) + ' to ' + Math.round(usual.high) + ' across ' + usual.samples + ' periods' : '') +
      (usual.assumed ? (usual.samples > 1 && usual.high > usual.low ? '. ' : '') + 'Not logged at this hour before; carried from earlier entries' : '') : '';
    if (mine === undefined) return { when, text: usual ? usualText : 'Not enough logged at this hour yet', sub: range };
    const text = mine && !mine.assumed ? 'You logged ' + about(mine.level).replace('about ', '') : mine ? 'Not logged: assumed ' + Math.round(mine.level) + ' from your last entry' : 'Nothing logged';
    return { when, text, sub: usualText };
  }

  /** Names for each hour, for the chart's tooltips: "9–10 AM". */
  hourTitles() { return Array.from({ length: 24 }, (_, h) => hoursLabel(h, h + 1)); }

  insightsModel(ctx) {
    const ui = this.app.ui, { setting, pp, log } = this.state(ctx), s = pp.s, t = today(), d = new Date();
    if (!setting.on && !Object.keys(log).length) return { off: true };
    const vm = {}, titles = this.hourTitles();

    // Today. On a day that takes the day's worst ("any day" mode, away from a period): that one number.
    const kind = setting.on ? pp.logKindOn(t, setting.when) : null, line = pp.timeline()[t] || {};
    const hourlyToday = Object.keys(log[t] || {}).some((k) => k !== PEAK);
    if (kind === 'peak' && !hourlyToday) {
      const e = (log[t] || {})[PEAK];
      vm.todayPeak = { level: e ? e.level : null, word: e ? painWord(e.level) : '', label: e ? "Update today's peak" : "Log today's peak pain" };
    } else if (kind === 'hourly' || hourlyToday) {
      const offered = kind === 'hourly';
      const mine = Array.from({ length: 24 }, (_, h) => (line[h] ? { level: line[h].level, assumed: !line[h].logged } : null));
      const usual = pp.usualFor(t), cmp = pp.compareDay(t), nowH = d.getHours() + d.getMinutes() / 60;
      const sel = ui.pain.sel.today != null ? ui.pain.sel.today : d.getHours();
      this.lastDefault.today = sel;
      const st = pp.loggedStartFor(t), startHour = st && Number.isInteger((ctx.subject.logs[st] || {}).startHour) ? ctx.subject.logs[st].startHour : null;
      vm.today = {
        title: 'Today' + (usual && NEAR.test(usual.key) ? ' · ' + keyLabel(usual.key).toLowerCase().replace(/^day/, 'period day') : ''),
        nowLabel: d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        chart: {
          id: 'today', act: 'painHour', hourTitles: titles, sel, now: nowH, dots: true,
          band: usual ? usual.hours : null, ref: usual ? usual.hours : null, main: mine,
          start: st === t && startHour != null ? { hour: startHour, label: 'Period started' } : null,
          aria: 'Today\'s pain by hour' + (usual ? ', compared with your usual for this day' : '') + '. Hours run from midnight to midnight.'
        },
        legend: [['pc-key-line', 'Today, logged'], ['pc-key-assumed', 'Not logged: assumed']].concat(usual ? [['pc-key-ref', 'Your usual'], ['pc-key-band', 'Usual range']] : []),
        read: this.hourRead(sel, usual && usual.hours[sel], mine[sel]),
        compare: cmp ? (cmp.verdict === 'higher' ? 'So far today is higher than usual' : cmp.verdict === 'lower' ? 'So far today is lower than usual' : 'So far today is about usual') + ' (' + cmp.hours + ' logged hour' + (cmp.hours === 1 ? '' : 's') + ' compared).' : '',
        canLog: offered
      };
    }

    if (!pp.isReady()) {
      const pr = pp.progress(), tp = pr.thisPeriod;
      vm.learning = {
        counted: pr.counted, needed: pr.needed, minDays: s.minDaysPerPeriod, minHours: s.minHoursPerDay,
        thisPeriod: tp.days ? 'This period: ' + tp.hours + ' hour' + (tp.hours === 1 ? '' : 's') + ' logged over ' + tp.days + ' day' + (tp.days === 1 ? '' : 's') + (tp.counts ? '. It counts.' : '. It counts once ' + s.minDaysPerPeriod + ' days have ' + s.minHoursPerDay + '+ hours.') : ''
      };
      return vm;
    }

    // The usual pattern, one day at a time: only the days around a period, the days logged by the hour.
    const days = pp.usualDays().filter((x) => NEAR.test(x.key));
    if (days.length) {
      const pick = days.find((x) => x.key === ui.pain.day) || days.find((x) => x.key === 'p1') || days[0];
      const sel = ui.pain.sel.usual != null ? ui.pain.sel.usual : pick.peak ? pick.peak.from : 12;
      this.lastDefault.usual = sel;
      const us = pp.usualStart();
      vm.usual = {
        sub: 'From your last ' + pick.periods + ' period' + (pick.periods === 1 ? '' : 's') + '. The line is your average; the shading shows how much it varied. Dotted parts are hours you didn\'t log, assumed to stay at your last level.' +
          (us.known ? ' Lined up on when each period started (usually around ' + hourLabel(us.hour) + ').' : ''),
        chips: days.map((x) => ({ key: x.key, label: keyLabel(x.key), on: x.key === pick.key })),
        chart: {
          id: 'usual', act: 'painHour', hourTitles: titles, sel, band: pick.hours, main: pick.hours,
          peak: pick.peak ? { hour: pick.peak.from, level: pick.hours[pick.peak.from].level } : null,
          low: pick.low ? { hour: pick.low.from, level: pick.hours[pick.low.from].level } : null,
          start: pick.key === 'p1' && us.known ? { hour: us.hour, label: 'Usual start' } : null,
          aria: keyLabel(pick.key) + ': usual pain by hour of the day' + (pick.peak ? ', worst ' + hoursLabel(pick.peak.from, pick.peak.to) + ' at about ' + pick.peak.level : '') + '.'
        },
        legend: [['pc-key-line', 'Usual'], ['pc-key-assumed', 'Not logged: assumed'], ['pc-key-band', 'Range']],
        read: this.hourRead(sel, pick.hours[sel]),
        peak: pick.peak ? { when: hoursLabel(pick.peak.from, pick.peak.to), level: 'About ' + pick.peak.level + ', ' + lower(painWord(pick.peak.level)) } : null,
        low: pick.low ? { when: hoursLabel(pick.low.from, pick.low.to), level: 'About ' + pick.low.level + ', ' + lower(painWord(pick.low.level)) } : null
      };
    }

    // Coming up: the next week's days with pain above mild.
    vm.coming = pp.forecast(add(t, 1), s.forecastDays).map((u) => {
      const n = diff(u.day, t), dd = parse(u.day);
      return {
        when: n === 1 ? 'Tomorrow' : relName(u.day) + ' ' + (dd.getMonth() + 1) + '/' + dd.getDate(), label: keyLabel(u.key), hours: u.hours,
        text: 'Likely worst ' + hoursLabel(u.peak.from, u.peak.to) + ', about ' + u.peak.level + ' (' + lower(painWord(u.peak.level)) + ')' + (u.mildFrom != null ? '; mild by ' + hourLabel(u.mildFrom) : '') + '.'
      };
    });
    return vm;
  }

  /** The Pain tab's data: view 'day' (today and the usual pattern by hour: insightsModel) or 'month'
      (the calendar: monthModel). { view, vm }, where vm is { off: true } when there's nothing to show. */
  insightsData(ctx, view) {
    if (view === 'month') {
      const { setting, log } = this.state(ctx);
      return { view, vm: !setting.on && !Object.keys(log).length ? { off: true } : this.monthModel(ctx) };
    }
    return { view: 'day', vm: this.insightsModel(ctx) };
  }

  /** The Pain tab as HTML (website). */
  insightsHtml(data) { return data.view === 'month' && !data.vm.off ? painMonth(data.vm) : painInsights(data.vm); }
  insights(ctx, view) { return this.insightsHtml(this.insightsData(ctx, view)); }
}

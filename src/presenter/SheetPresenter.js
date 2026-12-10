/* Bottom sheets: daily check-in, habits survey and the streak celebration. */
import { today, add, diff, fmt, relShort } from '../util/dates.js';
import { readSymptoms } from '../model/ai/symptomReader.js';
import { readFoodItems, foodGroupsOf, FOOD_GROUPS } from '../model/ai/foodReader.js';
import { CheckinSheetView, aiBoxView } from '../view/CheckinSheetView.js';
import { HabitsSheetView, foodBoxView } from '../view/HabitsSheetView.js';
import { CelebrateView } from '../view/CelebrateView.js';

/** Adds v to a list, or takes it out if it's already there. */
function toggle(list, v) { const i = list.indexOf(v); if (i > -1) list.splice(i, 1); else list.push(v); }

export class SheetPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui, sh = () => ui.sheet;
    this.actions = {
      openCheckin: (el) => this.openCheckin(el.getAttribute('data-day')),
      ciPeriod: (el) => { const v = el.getAttribute('data-v'); sh().period = v; if (v !== 'Yes') sh().flow = null; sh().err = ''; return app.render(); },
      ciStart: (el) => { sh().startHour = el.value === '' ? null : +el.value; },
      ciPeak: (el) => { const v = +el.getAttribute('data-v'); sh().peak = sh().peak === v ? null : v; return app.render(); },
      ciFlow: (el) => { const v = el.getAttribute('data-v'); sh().flow = sh().flow === v ? null : v; return app.render(); },
      aiChip: (el) => { toggle(sh().removed, el.getAttribute('data-v')); return app.render(); },
      ciUsual: (el) => { toggle(sh().picked, el.getAttribute('data-v')); return app.render(); },
      ciSave: () => this.saveCheckin(),
      sheetClose: () => this.close(),
      sheetBackdrop: (el, e) => { if (e.target === el) return this.close(); },
      celDone: () => this.close(),
      celHabits: () => this.openHabits(add(today(), -1)),
      openHabits: (el) => this.openHabits(el.getAttribute('data-day')),
      foodChip: (el) => { const v = el.getAttribute('data-v'), r = sh().fremoved, i = r.indexOf(v); if (i > -1) r.splice(i, 1); else { r.push(v); if (sh().fedit === v) sh().fedit = null; } return app.render(); },
      foodEdit: (el) => { const v = el.getAttribute('data-v'); sh().fedit = sh().fedit === v ? null : v; return app.render(); },
      foodCat: (el) => {
        const v = el.getAttribute('data-v'), g = el.getAttribute('data-c');
        const item = readFoodItems(sh().food, this.foodOverrides()).filter((x) => x.name === v)[0];
        const cats = item ? item.cats.slice() : [];
        toggle(cats, g);
        cats.sort((a, b) => FOOD_GROUPS.indexOf(a) - FOOD_GROUPS.indexOf(b));
        sh().fcats[v.toLowerCase()] = cats;
        return app.render();
      },
      foodReset: (el) => { sh().fcats[el.getAttribute('data-v').toLowerCase()] = null; return app.render(); },
      hbMed: (el) => {
        const v = el.getAttribute('data-v'), s = sh(), i = s.meds.indexOf(v);
        if (i > -1) s.meds.splice(i, 1);
        else if (v === 'None') { s.meds = ['None']; s.otherOn = false; s.medOther = ''; }
        else { s.meds = s.meds.filter((x) => x !== 'None'); s.meds.push(v); }
        return app.render();
      },
      hbOther: async () => {
        const s = sh(); s.otherOn = !s.otherOn;
        if (s.otherOn) s.meds = s.meds.filter((x) => x !== 'None'); else s.medOther = '';
        await app.render();
        if (s.otherOn) app.focusId('hb-other');
      },
      hbEx: (el) => { const v = el.getAttribute('data-v'); sh().ex = sh().ex === v ? null : v; return app.render(); },
      hbType: (el) => { toggle(sh().types, el.getAttribute('data-v')); return app.render(); },
      hbSave: () => this.saveHabits()
    };
  }

  get me() { return this.app.ctx.me; }

  async close() { this.app.ui.sheet = null; await this.app.render(); }

  // ---------- Check-in ----------
  async openCheckin(k) {
    const log = this.me.logs[k];
    this.app.ui.sheet = { kind: 'checkin', day: k, period: log ? log.period : null, flow: log ? log.flow : null, text: log ? log.text || '' : '', removed: log && log.removed ? log.removed.slice() : [], picked: log && log.picked ? log.picked.slice() : [], startHour: log && Number.isInteger(log.startHour) ? log.startHour : null, err: '', isNew: !log };
    const pk = ((this.me.pain || {})[k] || {}).peak;
    this.app.ui.sheet.peak = pk ? pk.level : null;
    await this.app.render();
    this.app.focusId('sh-close');
  }

  aiBoxModel() { const sh = this.app.ui.sheet; return { text: sh.text, items: readSymptoms(sh.text, this.me.profile.symptoms), removed: sh.removed }; }

  async saveCheckin() {
    const app = this.app, sh = app.ui.sheet;
    if (!sh.period) { sh.err = 'Please answer whether you ' + (diff(sh.day, today()) === 0 ? 'are' : 'were') + ' on your period.'; return app.render(); }
    const asksPeak = !!app.presenters.pain.peakAsked(app.ctx, sh.day, sh.period);
    const streak = await app.services.checkins.saveCheckin(this.me.id, sh.day, sh);
    if (asksPeak) await app.presenters.pain.savePeakFromCheckin(this.me.id, sh.day, sh.peak);
    if (sh.isNew && sh.day === today()) {
      app.ui.sheet = { kind: 'celebrate', n: streak, t: Date.now() };
      await app.render();
      app.focusId('cel-continue');
    } else {
      app.ui.sheet = null;
      await app.toast('Check-in saved');
    }
  }

  // ---------- Habits ----------
  async openHabits(k) {
    const h = this.me.habits[k];
    this.app.ui.sheet = { kind: 'habits', day: k, food: h ? h.food : '', fremoved: h && h.fremoved ? h.fremoved.slice() : [], fcats: {}, fedit: null, meds: h ? h.meds.slice() : [], medOther: h ? h.medOther || '' : '', otherOn: !!(h && h.medOther), sleep: h && h.sleep != null ? String(h.sleep) : '', ex: h ? h.ex : null, exMin: h && h.exHrs ? String(Math.round(h.exHrs * 60)) : '', types: h ? h.types.slice() : [], err: '' };
    await this.app.render();
    this.app.focusId('sh-close');
  }

  /** The user's own food-group choices: ones they set in this sheet win over ones remembered from before. */
  foodOverrides() { return Object.assign({}, this.me.foodPrefs || {}, this.app.ui.sheet.fcats || {}); }

  foodBoxModel() {
    const sh = this.app.ui.sheet, items = readFoodItems(sh.food, this.foodOverrides());
    const kept = items.filter((x) => sh.fremoved.indexOf(x.name) < 0);
    return { food: sh.food, items, removed: sh.fremoved, editing: sh.fedit, groups: FOOD_GROUPS, cats: foodGroupsOf(kept) };
  }

  async saveHabits() {
    const app = this.app, sh = app.ui.sheet, err = app.services.checkins.validateHabits(sh);
    if (err) { sh.err = err; return app.render(); }
    await app.services.checkins.saveHabits(this.me.id, sh.day, sh);
    app.ui.sheet = null;
    await app.toast('Daily habits saved');
  }

  // ---------- Typing updates (no full re-render, so the cursor stays put). The phone app sets
  // ui.sheet.text / ui.sheet.food itself and redraws from aiBoxModel() / foodBoxModel(). ----------
  onCheckinText(value) { this.app.ui.sheet.text = value; const box = document.getElementById('ai-box'); if (box) box.innerHTML = aiBoxView(this.aiBoxModel()); }
  onFoodText(value) { this.app.ui.sheet.food = value; const fb = document.getElementById('food-box'); if (fb) fb.innerHTML = foodBoxView(this.foodBoxModel()); }

  /** Whether the check-in asks when the period started: the hourly pain tracker is on and the day
      before wasn't logged as a period day (so this is the first day). */
  asksStart(ctx, k) {
    const prev = ctx.me.logs[add(k, -1)];
    return this.app.services.pain.settingOf(ctx.me.account).on && !(prev && prev.period === 'Yes');
  }

  present(ctx) {
    const sh = this.app.ui.sheet;
    if (sh.kind === 'pain') return this.app.presenters.pain.presentSheet(ctx);
    const vm = this.model(ctx);
    return sh.kind === 'checkin' ? CheckinSheetView(vm) : sh.kind === 'habits' ? HabitsSheetView(vm) : CelebrateView(vm);
  }

  /** The open sheet's data (check-in, habits or the streak celebration), shared by the website and
      the phone app. The shapes are documented on CheckinSheetView, HabitsSheetView and CelebrateView. */
  model(ctx) {
    const sh = this.app.ui.sheet;
    if (sh.kind === 'checkin') {
      return { sheet: sh, isToday: diff(sh.day, today()) === 0, dayLong: fmt(sh.day, true), dayShort: fmt(sh.day), usual: ctx.me.profile.symptoms || [], aiBox: this.aiBoxModel(), asksStart: this.asksStart(ctx, sh.day), asksPeak: !!this.app.presenters.pain.peakAsked(ctx, sh.day, sh.period) };
    }
    if (sh.kind === 'habits') {
      return { sheet: sh, meds: (ctx.me.profile.meds || []).concat(['None']), sub: 'For ' + relShort(sh.day) + ', ' + fmt(sh.day, true), foodBox: this.foodBoxModel() };
    }
    return { n: sh.n, habitsDone: !!ctx.me.habits[add(today(), -1)] };
  }
}

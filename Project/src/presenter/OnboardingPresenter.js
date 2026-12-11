/* Sign-up survey, and editing those answers later from Profile. */
import { FEATURES } from '../features.js';
import { passwordProblem } from '../util/passwords.js';
import { today } from '../util/dates.js';
import { OFFLINE_MESSAGE } from '../service/StorageService.js';
import { OnboardingView, codeMatchView } from '../view/OnboardingView.js';

function blankAnswers() {
  return { storage: null, name: '', username: '', pw: '', age: null, cycleLen: '', unsure: false, periodLen: '', periodUnsure: false, lastPeriod: '', flow: null, pain: null, symptoms: [], symptomOther: '', bc: null, pregnancy: null, meds: [], diagnoses: [], why: [], whyOther: '', cal: null, relationship: null, code: '' };
}
function splitList(v) { return String(v || '').split(/[,;\n]/).map((x) => { x = x.trim(); return x ? x.charAt(0).toUpperCase() + x.slice(1) : ''; }).filter(Boolean); }

export class OnboardingPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui, ob = () => ui.ob;
    this.actions = {
      obStart: () => { this.start(false); return app.render(); },
      obCancel: () => { ui.ob = null; return app.render(); },
      obRole: (el) => { ob().role = el.getAttribute('data-v'); ob().err = ''; return app.render(); },
      obStorage: (el) => { ob().a.storage = el.getAttribute('data-v'); ob().err = ''; return app.render(); },
      obPick: (el) => { const k = el.getAttribute('data-k'), v = el.getAttribute('data-v'); ob().a[k] = ob().a[k] === v ? null : v; return app.render(); },
      obToggle: (el) => { const k = el.getAttribute('data-k'), v = el.getAttribute('data-v'), l = ob().a[k], i = l.indexOf(v); if (i > -1) l.splice(i, 1); else l.push(v); return app.render(); },
      obRemove: (el) => { ob().a[el.getAttribute('data-k')].splice(+el.getAttribute('data-i'), 1); return app.render(); },
      obAdd: async (el) => {
        const k = el.getAttribute('data-k'), inp = document.getElementById('add-' + k), v = inp ? inp.value.trim() : '';
        if (!v) return;
        this.addItems(k, v);
        await app.render();
        app.focusId('add-' + k);
      },
      obBack: () => { ob().step--; ob().err = ''; return app.render(); },
      obNext: () => this.next()
    };
  }

  /** @param {boolean} edit true to edit the signed-in person's answers */
  start(edit) {
    let a = blankAnswers();
    if (edit) {
      const m = this.app.ctx.me;
      a = JSON.parse(JSON.stringify(m.profile));
      a.name = m.name; a.cal = m.profile.cal ? 'Yes' : 'No'; a.symptomOther = ''; a.whyOther = a.whyOther || '';
    }
    this.app.ui.ob = { role: edit ? 'cycle' : null, step: 0, a, edit: !!edit, err: '' };
  }

  steps() {
    const o = this.app.ui.ob;
    if (o.role === 'support') return ['role', 'supportBasics', 'supportCode'];
    const choose = this.app.services.storage.canChoose();
    const s = ['role', 'storage', 'basics', 'cycle', 'periods', 'health', 'goals', 'calendar'].filter((st) => (st !== 'calendar' || FEATURES.calendar) && (st !== 'storage' || choose));
    return o.edit ? s.filter((st) => st !== 'role' && st !== 'storage') : s;
  }

  /** Adds one or several comma-separated items to a list answer, skipping repeats. */
  addItems(key, v) {
    const list = this.app.ui.ob.a[key], lower = list.map((x) => x.toLowerCase());
    splitList(v).forEach((x) => { if (lower.indexOf(x.toLowerCase()) < 0) { list.push(x); lower.push(x.toLowerCase()); } });
  }

  /** null when too short to check, false when no one has it, or { name } of the owner. */
  async codeStatus(code) {
    const c = String(code || '').trim().toUpperCase();
    if (c.length < 6) return null;
    const a = await this.app.services.accounts.findByInviteCode(c);
    return a ? { name: a.name } : false;
  }

  async onCodeInput(value) {
    const el = document.getElementById('code-match');
    if (!el) return;
    el.innerHTML = codeMatchView(await this.codeStatus(value));
  }

  /** Returns an error message for the step, or ''. */
  async validate(st) {
    const o = this.app.ui.ob, a = o.a;
    if (st === 'role' && !o.role) return 'Choose who this account is for.';
    const storage = this.app.services.storage;
    // Close relationship accounts exist to connect, which only works through the beta server.
    if (st === 'role' && o.role === 'support' && storage.canChoose()) {
      await storage.use('cloud');
      if (!(await storage.checkConnection())) return 'Close relationship accounts connect through our server, which can\'t be reached right now. Try again once you\'re online.';
    }
    if (st === 'storage') {
      if (!a.storage) return 'Choose where to keep your data.';
      await storage.use(a.storage);
      if (a.storage === 'cloud' && !(await storage.checkConnection())) return OFFLINE_MESSAGE + ' Or choose "On this device only" to start now, and join the beta later from Profile.';
    }
    if (st === 'basics' || st === 'supportBasics') {
      if (!a.name.trim()) return 'Please enter your name.';
      if (!o.edit) {
        const u = await this.app.services.accounts.usernameProblem(a.username);
        if (u) return u;
        const p = passwordProblem(a.pw, a.username);
        if (p) return p;
      }
    }
    if (st === 'cycle') {
      if (!a.unsure && !(+a.cycleLen >= 18 && +a.cycleLen <= 60)) return 'Enter a cycle length between 18 and 60 days, or check "Unpredictable or not sure".';
      if (!a.periodUnsure && !(+a.periodLen >= 1 && +a.periodLen <= 10)) return 'Enter how many days your period lasts (1 to 10), or check "Unpredictable or not sure".';
      if (!a.lastPeriod || a.lastPeriod > today()) return 'Choose the date your last period started.';
    }
    if (st === 'calendar' && !a.cal) return 'Choose Yes or No.';
    if (st === 'supportCode' && a.code.trim()) {
      if (!(await this.app.services.accounts.findByInviteCode(a.code))) return 'That code doesn\'t match anyone. Check it, or leave it blank to skip.';
      if (!a.relationship) return 'Choose how you know this person.';
    }
    return '';
  }

  async next() {
    const app = this.app, o = app.ui.ob;
    // Keep anything typed in a fill-in box even if Add wasn't tapped.
    if (app.root) Array.prototype.forEach.call(app.root.querySelectorAll('input[data-enter="obAdd"]'), (inp) => { if (inp.value.trim()) this.addItems(inp.getAttribute('data-k'), inp.value); });
    const steps = this.steps(), e = await this.validate(steps[o.step]);
    o.err = e;
    if (e) return app.render();
    if (o.step === steps.length - 1) return this.finish();
    o.step++;
    await app.render();
    const b = app.root && app.root.querySelector('.sheet-body'); if (b) b.scrollTop = 0;
  }

  async finish() {
    const app = this.app, svc = app.services, o = app.ui.ob, a = o.a;
    if (o.edit) {
      await svc.accounts.updateAnswers(app.ctx.me.id, a);
      app.ui.ob = null;
      app.go('#/profile');
      return app.toast('Your answers were saved');
    }
    const id = await svc.accounts.create(o.role, a);
    // Sign the new account in before anything else is saved (the server needs to know who's asking).
    // Its password was just hashed, so it isn't checked again: that's slow on purpose, and twice as slow is pointless.
    await svc.auth.startNewSession(id);
    const code = o.role === 'support' ? a.code.trim() : '';
    if (code) await svc.links.request(id, code.toUpperCase(), a.relationship);
    app.ui.ob = null; app.resetView();
    app.go('#/today');
    await app.render();
    if (code) await app.toast('Request sent. We\'ll show you when it\'s approved.');
  }

  async present() {
    const o = this.app.ui.ob, st = this.steps()[o.step];
    return OnboardingView({ o, steps: this.steps(), today: today(), canChoose: this.app.services.storage.canChoose(), codeStatus: st === 'supportCode' ? await this.codeStatus(o.a.code) : null });
  }
}

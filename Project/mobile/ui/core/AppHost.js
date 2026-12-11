/* Everything the shared presenters (../src/presenter) need from an "app", without any browser or
   Expo code: ui, ctx, services, presenters, actions, render(), go(), toast(), act(). The phone app
   (MobileApp) adds file saving and the clipboard; tests use AppHost as it is to drive the presenters
   the way the phone screens do.
     - render(): reloads the session context, then tells listeners (React) to redraw
     - go(route): opens a screen ('#/profile') through whatever setNavigator() was given
   Screens read app.ctx and presenter.model(ctx), and call app.act('actionName', { 'data-v': ... }). */
import { firstName } from '../../../src/util/names.js';
import { WelcomePresenter } from '../../../src/presenter/WelcomePresenter.js';
import { OnboardingPresenter } from '../../../src/presenter/OnboardingPresenter.js';
import { TodayPresenter } from '../../../src/presenter/TodayPresenter.js';
import { CalendarPresenter } from '../../../src/presenter/CalendarPresenter.js';
import { ProfilePresenter } from '../../../src/presenter/ProfilePresenter.js';
import { SheetPresenter } from '../../../src/presenter/SheetPresenter.js';
import { ConnectionPresenter } from '../../../src/presenter/ConnectionPresenter.js';
import { PainPresenter } from '../../../src/presenter/PainPresenter.js';
import { LibraryPresenter } from '../../../src/presenter/LibraryPresenter.js';
import { InsightsPresenter } from '../../../src/presenter/InsightsPresenter.js';
import { ReportPresenter } from '../../../src/presenter/ReportPresenter.js';
import { RestorePresenter } from '../../../src/presenter/RestorePresenter.js';

/** What presenter actions expect from a tapped element: getAttribute('data-...') and value. */
export function el(attrs = {}, value) { return { getAttribute: (k) => (k in attrs ? String(attrs[k]) : null), value, disabled: false }; }

export class AppHost {
  /** @param {object} services from createServices  @param {{flush?: () => Promise<void>}} storage the encrypted storage */
  constructor(services, storage) {
    this.services = services;
    this.storage = storage;
    this.root = null; // no DOM; presenters check for it
    this.ui = { gOpen: {}, connRel: null, libFrom: null, restoreTopic: null, signinUser: '', err: '', ob: null, day: null, cal: null, fcOpen: -1, sheet: null, dialog: null, toast: '', copied: false, openDetails: {}, approveShare: {} };
    this.ctx = null;
    this.content = null;
    this.version = 0;
    this.listeners = [];
    this.navigate = () => {};
    this.presenters = {
      welcome: new WelcomePresenter(this), onboarding: new OnboardingPresenter(this), today: new TodayPresenter(this),
      calendar: new CalendarPresenter(this), profile: new ProfilePresenter(this), sheets: new SheetPresenter(this),
      connections: new ConnectionPresenter(this), pain: new PainPresenter(this),
      library: new LibraryPresenter(this), insights: new InsightsPresenter(this), report: new ReportPresenter(this), restore: new RestorePresenter(this)
    };
    this.actions = Object.assign({}, ...Object.values(this.presenters).map((p) => p.actions), {
      askSignOut: () => { this.ui.dialog = 'signout'; return this.render(); },
      dlgCancel: () => { this.ui.dialog = null; this.ui.dialogErr = ''; return this.render(); },
      dlgOk: async () => {
        await this.services.auth.signOut();
        this.resetView(); this.ui.toast = ''; this.ui.err = '';
        return this.render();
      }
    });
  }

  async start() {
    this.content = await this.services.content.load();
    this.services.storage.onChange(() => this.render());
    await this.render();
  }

  subscribe(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((x) => x !== fn); }; }

  /** Same as AppPresenter.loadContext. */
  async loadContext() {
    const session = await this.services.session.load();
    const s = session.subject, P = this.services.prediction;
    const predictor = !s ? null : s.shared ? P.fromShared(s.shared, firstName(s)) : P.fromData(s.profile, s.logs, s.habits, s.pain);
    return Object.assign(session, { content: this.content, predictor });
  }

  /** Reloads and redraws. Calls made while one is running are folded into one more. */
  render() {
    if (this.rendering) { this.renderAgain = true; return this.rendering; }
    this.rendering = (async () => {
      try {
        do { this.renderAgain = false; this.ctx = await this.loadContext(); this.redraw(); } while (this.renderAgain);
      } finally { this.rendering = null; }
    })();
    return this.rendering;
  }

  /** Redraws without reloading (typing in a field, opening a section). */
  redraw() { this.version++; this.listeners.forEach((fn) => fn(this.version)); }

  resetView() { const ui = this.ui; ui.day = null; ui.cal = null; ui.fcOpen = -1; ui.sheet = null; ui.dialog = null; ui.openDetails = {}; ui.approveShare = {}; }
  focusId() {}
  go(hash) { this.navigate(hash); }
  /** The root layout passes Expo Router's navigation here. */
  setNavigator(fn) { this.navigate = fn; }

  toast(t) {
    this.ui.toast = t;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.ui.toast = ''; this.redraw(); }, 2600);
    return this.render();
  }

  /** Runs an action and reports failures instead of leaving the app stuck (as on the website). */
  run(fn, ...args) {
    return Promise.resolve().then(() => fn(...args)).catch((err) => {
      if (err && err.offline) return this.toast(err.message);
      console.error(err);
      return this.toast('Something went wrong. Please try again.');
    });
  }

  /** Runs a presenter action by name, as a tap on <button data-act="name" data-...> would. */
  act(name, attrs, value) {
    const fn = this.actions[name];
    if (!fn) { console.warn('No action named ' + name); return Promise.resolve(); }
    return this.run(fn, el(attrs, value));
  }

  /** Platform hooks: overridden by MobileApp. */
  async saveFile() { return false; }
  /** Reports print through the phone's own screen (ui/screens/Report.js), not this action. */
  print() {}
  async copyText() { return false; }
}

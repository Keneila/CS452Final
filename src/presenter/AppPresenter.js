/* Top-level presenter: owns screen state (ui), routing, rendering and DOM events, and hands each
   screen to its own presenter. It talks to the model only through services. */
import { today } from '../util/dates.js';
import { firstName } from '../util/names.js';
import { DEFAULT_THEME, THEME_BAR_COLOR } from '../model/appearance.js';
import { toastView } from '../view/components.js';
import { DialogView } from '../view/DialogView.js';
import { WelcomePresenter } from './WelcomePresenter.js';
import { OnboardingPresenter } from './OnboardingPresenter.js';
import { TodayPresenter } from './TodayPresenter.js';
import { CalendarPresenter } from './CalendarPresenter.js';
import { LibraryPresenter } from './LibraryPresenter.js';
import { InsightsPresenter } from './InsightsPresenter.js';
import { ProfilePresenter } from './ProfilePresenter.js';
import { SheetPresenter } from './SheetPresenter.js';
import { ConnectionPresenter } from './ConnectionPresenter.js';
import { PainPresenter } from './PainPresenter.js';
import { ReportPresenter } from './ReportPresenter.js';
import { RestorePresenter } from './RestorePresenter.js';

const PAGES = ['today', 'calendar', 'library', 'insights', 'profile', 'report'];
const TITLES = { today: 'Today', calendar: 'Calendar', library: 'Library', insights: 'Insights', profile: 'Profile', report: 'Report for your doctor' };

export class AppPresenter {
  /** @param {HTMLElement} root  @param {ReturnType<import('../service/createServices.js').createServices>} services */
  constructor(root, services) {
    this.root = root;
    this.services = services;
    // Screen state that isn't saved: open panels, which day/month is shown, sheets, dialogs.
    this.ui = { gOpen: {}, connRel: null, libFrom: null, restoreTopic: null, signinUser: '', err: '', ob: null, day: null, cal: null, fcOpen: -1, sheet: null, dialog: null, toast: '', copied: false, openDetails: {}, approveShare: {} };
    this.ctx = null;        // last loaded session context (see loadContext)
    this.content = null;
    this.lastKey = '';
    this.presenters = {
      welcome: new WelcomePresenter(this), onboarding: new OnboardingPresenter(this), today: new TodayPresenter(this),
      calendar: new CalendarPresenter(this), library: new LibraryPresenter(this), insights: new InsightsPresenter(this),
      profile: new ProfilePresenter(this), sheets: new SheetPresenter(this), connections: new ConnectionPresenter(this),
      pain: new PainPresenter(this), report: new ReportPresenter(this), restore: new RestorePresenter(this)
    };
    this.actions = Object.assign({}, ...Object.values(this.presenters).map((p) => p.actions), {
      askSignOut: async () => { this.ui.dialog = 'signout'; await this.render(); this.focusId('dlg-cancel'); },
      dlgCancel: () => { this.ui.dialog = null; this.ui.dialogErr = ''; return this.render(); },
      dlgOk: async () => {
        await this.services.auth.signOut();
        this.resetView(); this.ui.toast = ''; this.ui.err = '';
        this.go('#/today');
        return this.render();
      }
    });
  }

  async start() {
    this.content = await this.services.content.load();
    this.bindEvents();
    this.watchConnection();
    let lastDay = today();
    setInterval(() => { if (today() !== lastDay) { lastDay = today(); this.render(); } }, 60000);
    await this.render();
  }

  route() {
    const parts = (location.hash || '#/today').replace(/^#\/?/, '').split('/');
    if (parts[0] === 'forecast') parts[0] = 'insights'; // the tab used to be called Forecast
    return { page: PAGES.indexOf(parts[0]) > -1 ? parts[0] : 'today', a: parts[1], b: parts[2] };
  }

  resetView() { const ui = this.ui; ui.day = null; ui.cal = null; ui.fcOpen = -1; ui.sheet = null; ui.dialog = null; ui.openDetails = {}; ui.approveShare = {}; }

  focusId(id) { const e = document.getElementById(id); if (e) e.focus(); }

  // ----- Platform hooks. Presenters call these instead of the browser, so the phone app
  // (mobile/ui/core/MobileApp.js) can reuse them with its own versions. -----
  /** Opens a screen by its route, e.g. '#/profile' or '#/insights/patterns'. */
  go(hash) { location.hash = hash; }
  /** Saves a text file for the person (a download here). @returns {Promise<boolean>} whether it was saved */
  async saveFile(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }
  /** Opens the print window for the page (the reports' print styles show only the report). */
  print() { window.print(); }
  /** @returns {Promise<boolean>} whether the text was copied */
  async copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  }

  toast(t) {
    this.ui.toast = t;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.ui.toast = ''; this.render(); }, 2600);
    return this.render();
  }

  /** Everything a screen needs: the session (see SessionService.load), content, and a predictor for
      the person whose cycle is shown. */
  async loadContext() {
    const session = await this.services.session.load();
    const s = session.subject;
    const P = this.services.prediction;
    const predictor = !s ? null : s.shared ? P.fromShared(s.shared, firstName(s)) : P.fromData(s.profile, s.logs, s.habits, s.pain);
    return Object.assign(session, { content: this.content, predictor });
  }

  /** Re-renders the app. Calls made while a render is running are folded into one more render,
      and the returned promise resolves once the screen is up to date. */
  render() {
    if (this.rendering) { this.renderAgain = true; return this.rendering; }
    this.rendering = (async () => {
      try {
        do { this.renderAgain = false; await this.renderOnce(); } while (this.renderAgain);
      } finally { this.rendering = null; }
    })();
    return this.rendering;
  }

  async renderOnce() {
    const ui = this.ui, r = this.route();
    const ctx = (this.ctx = await this.loadContext());
    const m = ctx.me, P = this.presenters;
    this.applyTheme(m && m.account.theme);
    let html;
    if (ui.restore) html = P.restore.present();
    else if (ui.ob) html = await P.onboarding.present(ctx);
    else if (!m) html = P.welcome.present(ctx);
    else if (r.page === 'calendar') html = P.calendar.present(ctx);
    else if (r.page === 'library') html = P.library.present(ctx, r);
    else if (r.page === 'insights') html = P.insights.present(ctx, r);
    else if (r.page === 'profile') html = P.profile.present(ctx);
    else if (r.page === 'report') html = P.report.present(ctx, r);
    else html = P.today.present(ctx);
    if (m && ui.sheet) html += P.sheets.present(ctx);
    html = this.syncBar(m) + html;
    if (ui.dialog) {
      const st = this.services.storage.status();
      html += DialogView(ui.dialog, ui.dialogErr, { username: m ? m.account.username : '', pending: st.kind === 'cloud' && !st.online ? st.pending : 0, busy: !!ui.dialogBusy, deviceOnly: st.kind === 'device', plain: !!ui.dialogPlain });
    }
    html += toastView(ui.toast);

    // Keep scroll positions when re-rendering the same view.
    const key = (m ? m.id : '') + location.hash + (ui.cal && ui.cal.topic) + (ui.ob ? 'ob' : '') + (ui.day || '');
    const scrolls = {};
    Array.prototype.forEach.call(this.root.querySelectorAll('[data-scroll]'), (el) => { scrolls[el.getAttribute('data-scroll')] = el.scrollTop; });
    this.root.innerHTML = html;
    if (key === this.lastKey) Array.prototype.forEach.call(this.root.querySelectorAll('[data-scroll]'), (el) => { const k = el.getAttribute('data-scroll'); if (scrolls[k] != null) el.scrollTop = scrolls[k]; });
    this.lastKey = key;
    // Scroll wheels (the Log pain time) to their chosen value.
    Array.prototype.forEach.call(this.root.querySelectorAll('[data-wheel]'), (w) => {
      const on = w.querySelector('.on');
      if (on) w.scrollTop = on.offsetTop - (w.clientHeight - on.offsetHeight) / 2;
    });
    document.title = (m ? (r.page === 'report' && r.a === 'food' ? 'Food and symptom log' : r.page === 'report' && r.a === 'habits' ? 'Habit log' : TITLES[r.page]) : 'Welcome') + ' · Menstrual Manager';
  }

  /** Switches the color theme (CSS variables in style.css keyed on <html data-theme>). */
  applyTheme(theme) {
    const t = theme || DEFAULT_THEME, root = document.documentElement;
    if ((root.getAttribute('data-theme') || DEFAULT_THEME) === t) return;
    if (t === DEFAULT_THEME) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute('content', THEME_BAR_COLOR[t] || THEME_BAR_COLOR[DEFAULT_THEME]);
  }

  /** Runs an action and reports failures instead of leaving the app stuck. */
  run(fn, ...args) {
    Promise.resolve().then(() => fn(...args)).catch((err) => {
      if (err && err.offline) return this.toast(err.message); // needs the server, which can't be reached
      console.error(err);
      this.toast('Something went wrong. Please try again.');
    });
  }

  /** Beta accounts: redraw when the connection comes or goes (or offline changes are sent), and
      keep checking while offline. Device-only accounts never contact the server. */
  watchConnection() {
    const storage = this.services.storage;
    storage.onChange(() => this.render());
    const retry = () => { if (storage.kind() === 'cloud' && !storage.status().online) this.run(() => storage.checkConnection()); };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') retry(); });
    setInterval(retry, 30000);
  }

  /** A strip at the top while a beta account is offline. */
  syncBar(m) {
    if (!m) return '';
    const s = this.services.storage.status();
    if (s.kind !== 'cloud' || s.online) return '';
    return '<div class="sync-bar" role="status">Offline. Changes are saved on this device' + (s.pending ? ' (' + s.pending + ' waiting)' : '') + ' and sent when you\'re back online.</div>';
  }

  bindEvents() {
    const root = this.root, ui = this.ui, P = this.presenters;

    // Remember where a "Learn more" style link into the Library came from, so the Library can offer a way back.
    root.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#/library"]');
      if (!a || a.closest('.nav')) return;
      const r = this.route();
      if (r.page === 'library') return;
      P.library.rememberOrigin(r);
    }, true);

    root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || !root.contains(el) || el.disabled) return;
      const fn = this.actions[el.getAttribute('data-act')];
      if (fn) { if (el.tagName === 'BUTTON') e.preventDefault(); this.run(fn, el, e); }
    });

    root.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target.getAttribute('data-form');
      if (f === 'signin') this.run(() => P.welcome.submitSignin());
      else if (f === 'code') this.run(() => P.profile.submitCode());
      else if (f === 'deleteAccount') this.run(() => P.profile.submitDelete());
      else if (f === 'joinBeta') this.run(() => P.profile.submitJoin());
      else if (f === 'leaveBeta') this.run(() => P.profile.submitLeave());
      else if (f === 'exportCopy') this.run(() => P.profile.submitExport());
      else if (f === 'restoreUnlock') this.run(() => P.restore.unlock());
      else if (f === 'restoreFinish') this.run(() => P.restore.finish());
      else if (f === 'ob') this.run(() => P.onboarding.next());
    });

    root.addEventListener('input', (e) => {
      const t = e.target, b = t.getAttribute('data-bind'), k = t.getAttribute('data-input');
      if (b && ui.ob) ui.ob.a[b] = t.value;
      if (b === 'code') this.run(() => P.onboarding.onCodeInput(t.value));
      if (t.id === 'pf-code') this.run(() => P.profile.onCodeInput(t.value));
      if (!ui.sheet) return;
      if (k === 'ciText') P.sheets.onCheckinText(t.value);
      if (k === 'hbFood') P.sheets.onFoodText(t.value);
      if (k === 'hbOtherText') ui.sheet.medOther = t.value;
      if (k === 'hbSleep') { ui.sheet.sleep = t.value; ui.sheet.err = ''; }
      if (k === 'hbExMin') { ui.sheet.exMin = t.value; ui.sheet.err = ''; }
      if (k === 'painReliever') ui.sheet.reliever = t.value;
    });

    root.addEventListener('change', (e) => {
      // "Set up from a saved copy": read the chosen file here, on this device.
      if (e.target.id === 'rs-file' && e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        if (file.size > 20 * 1024 * 1024) { ui.restore.err = 'That file is too big to be a saved copy.'; this.render(); return; }
        this.run(async () => P.restore.loadFile(file.name, await file.text()));
        return;
      }
      if (e.target.id === 'dlg-plain') { ui.dialogPlain = e.target.checked; this.render(); return; }
      // <select data-change="action">: runs the action like a click would.
      const ch = e.target.getAttribute('data-change');
      if (ch && this.actions[ch]) { this.run(this.actions[ch], e.target, e); return; }
      const c = e.target.getAttribute('data-check');
      if (c && ui.ob) {
        ui.ob.a[c] = e.target.checked;
        if (c === 'unsure' && e.target.checked) ui.ob.a.cycleLen = '';
        if (c === 'periodUnsure' && e.target.checked) ui.ob.a.periodLen = '';
        this.render();
      }
    });

    // A scroll wheel picks the value that stops in the middle, once scrolling settles.
    const wheelTimers = new WeakMap();
    const settle = (w) => {
      const mid = w.scrollTop + w.clientHeight / 2;
      let best = null, dist = Infinity;
      Array.prototype.forEach.call(w.querySelectorAll('[data-act]'), (it) => { const d = Math.abs(it.offsetTop + it.offsetHeight / 2 - mid); if (d < dist) { dist = d; best = it; } });
      if (best && !best.classList.contains('on')) { const fn = this.actions[best.getAttribute('data-act')]; if (fn) this.run(fn, best); }
    };
    root.addEventListener('scroll', (e) => {
      const w = e.target;
      if (!w.getAttribute || !w.hasAttribute('data-wheel')) return;
      clearTimeout(wheelTimers.get(w));
      wheelTimers.set(w, setTimeout(() => settle(w), 160));
    }, true);

    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const a = e.target.getAttribute && e.target.getAttribute('data-enter');
      if (a && this.actions[a]) { e.preventDefault(); this.run(this.actions[a], e.target, e); }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (ui.dialogBusy) return; // moving data: wait for it to finish
      if (ui.dialog) { ui.dialog = null; ui.dialogErr = ''; this.render(); } else if (ui.sheet) { ui.sheet = null; this.render(); }
    });

    // Remember which expandable sections (<details data-open="...">) are open, so a redraw keeps them
    // as the person left them. 'toggle' doesn't bubble, so listen while it travels down.
    root.addEventListener('toggle', (e) => {
      const d = e.target;
      if (d.dataset && d.dataset.open) ui.openDetails[d.dataset.open] = d.open;
    }, true);

    window.addEventListener('hashchange', async () => {
      const pg = this.route().page;
      if (pg !== 'profile') ui.openDetails = {}; // they start closed each time Profile is opened
      if (pg !== 'calendar' && ui.cal) ui.cal.topic = null;
      if (pg !== 'library') ui.libFrom = null;
      if (pg === 'calendar' && ui.restoreTopic && ui.cal) ui.cal.topic = ui.restoreTopic;
      ui.restoreTopic = null;
      ui.err = ''; ui.copied = false; ui.signinOffer = false;
      await this.render();
      const m = root.querySelector('main'); if (m) m.scrollTop = 0;
    });
  }
}

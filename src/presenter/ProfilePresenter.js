/* Profile screen: answers, invite codes and sending connection requests. */
import { fmt } from '../util/dates.js';
import { FEATURES } from '../features.js';
import { THEMES, DEFAULT_THEME } from '../model/appearance.js';
import { viewFor, focusForOwner } from '../model/relationships.js';
import { ProfileView } from '../view/ProfileView.js';
import { codeMatchView } from '../view/OnboardingView.js';
import { field } from './shared.js';

export class ProfilePresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui, svc = app.services;
    this.actions = {
      editAnswers: () => { app.presenters.onboarding.start(true); return app.render(); },
      setTheme: async (el) => { await svc.accounts.setTheme(app.ctx.me.id, el.getAttribute('data-v')); return app.render(); },
      connRel: (el) => { const v = el.getAttribute('data-v'); ui.connRel = ui.connRel === v ? null : v; ui.err = ''; return app.render(); },
      shareSym: async (el) => { await svc.accounts.toggleShared(app.ctx.me, el.getAttribute('data-v')); return app.render(); },
      // "Save a copy of my data": asks for a passphrase first (or to save it unprotected).
      exportData: async () => { ui.dialog = 'export'; ui.dialogErr = ''; ui.dialogPlain = false; await app.render(); app.focusId('dlg-pass'); },
      signOutOthers: async () => {
        const n = await svc.auth.signOutOthers();
        return app.toast(n ? 'Signed out on ' + n + ' other device' + (n === 1 ? '' : 's') + '.' : 'You weren\'t signed in anywhere else.');
      },
      askDelete: async () => { ui.dialog = 'delete'; ui.dialogErr = ''; await app.render(); app.focusId('dlg-pw'); },
      askJoin: async () => { ui.dialog = 'join'; ui.dialogErr = ''; await app.render(); app.focusId('dlg-pw'); },
      askLeave: async () => { ui.dialog = 'leave'; ui.dialogErr = ''; await app.render(); app.focusId('dlg-pw'); },
      retrySync: async () => {
        const ok = await svc.storage.checkConnection();
        return app.toast(ok ? 'Back online. Your changes were sent.' : 'Still offline. Your changes are safe on this device.');
      },
      newCode: async () => { await svc.accounts.newInviteCode(app.ctx.me.id); ui.copied = false; return app.render(); },
      copyCode: async () => {
        const c = app.ctx.me.inviteCode;
        if (await app.copyText(c)) { ui.copied = true; return app.render(); }
        return app.toast('Copy not allowed here. The code is ' + c);
      }
    };
  }

  /** "Delete your account" dialog: checks the password, deletes everything and returns to the start screen. */
  async submitDelete(pw = field('dlg-pw')) {
    const app = this.app, ui = app.ui;
    const err = await app.services.data.deleteAccount(app.ctx.me.id, pw);
    if (err) { ui.dialogErr = err; await app.render(); return app.focusId('dlg-pw'); }
    app.resetView(); ui.dialogErr = ''; ui.err = '';
    app.go('#/today');
    await app.render();
    return app.toast('Your account and everything in it were deleted.');
  }

  /** "Save a copy" dialog: an encrypted copy (passphrase entered twice), or a plain one when chosen. */
  async submitExport(pass = field('dlg-pass'), again = field('dlg-pass2'), plain = !!this.app.ui.dialogPlain) {
    const app = this.app, ui = app.ui;
    ui.dialogErr = ''; ui.dialogBusy = true;
    await app.render();
    let r;
    try { r = await app.services.backup.saveCopy(app.ctx.me.id, plain ? null : pass, again); } finally { ui.dialogBusy = false; }
    if (r.error) { ui.dialogErr = r.error; await app.render(); return app.focusId('dlg-pass'); }
    ui.dialog = null; ui.dialogPlain = false;
    const saved = await app.saveFile(r.name, r.text, 'application/json');
    return saved ? app.toast(plain ? 'Your data was saved (not protected).' : 'Your protected copy was saved.') : app.render();
  }

  /** "Join the beta" dialog: moves a device-only account to the server. */
  async submitJoin(username = field('dlg-user'), pw = field('dlg-pw')) {
    const app = this.app, ui = app.ui;
    ui.dialogErr = ''; ui.dialogBusy = true;
    await app.render();
    let err;
    try { err = await app.services.storage.joinBeta(app.ctx.me.id, username, pw); } finally { ui.dialogBusy = false; }
    ui.dialogErr = err;
    if (err) { await app.render(); return app.focusId('dlg-pw'); }
    ui.dialog = null;
    return app.toast('You joined the beta. Thank you!');
  }

  /** "Keep my data on this device only" dialog: moves a beta account here and deletes it from the server. */
  async submitLeave(pw = field('dlg-pw')) {
    const app = this.app, ui = app.ui;
    ui.dialogErr = ''; ui.dialogBusy = true;
    await app.render();
    let err;
    try { err = await app.services.storage.leaveBeta(app.ctx.me.id, pw); } finally { ui.dialogBusy = false; }
    ui.dialogErr = err;
    if (err) { await app.render(); return app.focusId('dlg-pw'); }
    ui.dialog = null;
    return app.toast('Your data is now kept on this device only.');
  }

  /** "Send request" form. */
  async submitCode(code = field('pf-code')) {
    const app = this.app, ui = app.ui, v = String(code || '').trim().toUpperCase();
    if (!ui.connRel) { ui.err = 'First choose how you know this person (step 1).'; return app.render(); }
    if (!v) { ui.err = 'Enter their invite code (step 2).'; return app.render(); }
    ui.err = await app.services.links.request(app.ctx.me.id, v, ui.connRel);
    if (!ui.err) { ui.connRel = null; await app.render(); return app.toast('Request sent. Its status is shown above.'); }
    return app.render();
  }

  /** Live "This code belongs to ..." line under the code box (website). */
  async onCodeInput(value) {
    const el = document.getElementById('pf-match');
    if (!el) return;
    el.innerHTML = codeMatchView(await this.app.presenters.onboarding.codeStatus(value));
  }

  /** "What the app has learned" card: learned lengths and the strongest habit patterns. */
  learnedModel(predictor) {
    const l = predictor.learned(), plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const cycle = l.cycle.source === 'logs'
      ? 'From your answer (' + l.start.cycleLength + ' days) and ' + plural(l.cycle.cycles.length, 'cycle') + ' you logged (' + l.cycle.cycles.join(', ') + ' days).' + (l.cycle.irregular ? ' Your cycles vary a lot, so dates are rough estimates.' : '')
      : 'From your sign-up answers. This updates as you log the first day of each period.';
    const period = l.period.source === 'logs'
      ? 'From your answer (' + l.start.periodLength + ' days) and ' + plural(l.period.periods.length, 'period') + ' you logged (' + l.period.periods.join(', ') + ' days).'
      : 'From your sign-up answers. This updates once you log a period from start to finish.';
    return {
      rows: [['Cycle length', 'About ' + l.L + ' days', cycle], ['Period length', 'About ' + l.P + ' days', period]],
      reasons: l.start.reasons,
      patternCount: l.habits.length
    };
  }

  present(ctx) { return ProfileView(this.model(ctx)); }

  /** The Profile screen's data (see ProfileView), shared by the website and the phone app. */
  model(ctx) {
    const ui = this.app.ui, m = ctx.me, cycleAcct = m.type === 'cycle', p = m.profile, storage = this.app.services.storage;
    const approved = ctx.supporterLinks.filter((l) => l.status === 'approved');
    const vm = {
      name: m.name, cycleAcct, viewChooser: null, answers: null, owner: null,
      openRequests: ctx.openRequests,
      settled: approved.filter((l) => l.seen !== false).map((l) => ({ owner: l.owner, name: l.ownerName, rel: l.rel, focus: viewFor(l.rel).focus })),
      connRel: ui.connRel, connFocus: ui.connRel ? viewFor(ui.connRel).focus : '', err: ui.err,
      openDetails: ui.openDetails,
      themes: THEMES.map((t) => Object.assign({ on: (m.account.theme || DEFAULT_THEME) === t.id }, t)),
      // Where the data is kept. Device-only accounts have no connections or other devices.
      storage: Object.assign({ canChoose: storage.canChoose(), canLeave: storage.canChoose() && cycleAcct }, storage.status())
    };
    vm.deviceOnly = vm.storage.kind === 'device';
    // Browser-only builds (no server, e.g. GitHub Pages) still connect accounts kept in the same browser.
    vm.noConnections = vm.deviceOnly && vm.storage.canChoose;
    if (approved.length && (approved.length > 1 || cycleAcct)) {
      vm.viewChooser = { cur: ctx.subject ? ctx.subject.id : null, opts: ctx.viewOptions.map((o) => ({ id: o.id, label: o.id === m.id ? 'Me' : o.name })) };
    }
    if (cycleAcct) {
      vm.answers = [['Average cycle', p.unsure ? 'Unpredictable or not sure' : p.cycleLen + ' days'], ['Period length', p.periodUnsure || !p.periodLen ? 'Unpredictable or not sure' : p.periodLen + ' days'], ['Last period started', p.lastPeriod ? fmt(p.lastPeriod, true) : 'Not set'], ['Age', p.age || 'Not answered'], ['Usual flow', p.flow || 'Not answered'], ['Usual pain', p.pain || 'Not answered'], ['Common symptoms', (p.symptoms || []).join(', ') || 'None'], ['Birth control', p.bc || 'Not answered'], ['Life stage', p.pregnancy || 'Not answered'], ['Medications', (p.meds || []).join(', ') || 'None'], ['Diagnoses', (p.diagnoses || []).join(', ') || 'None'], ['Why tracking', (p.why || []).concat(p.whyOther ? [p.whyOther] : []).join(', ') || 'Not answered']].concat(FEATURES.calendar ? [['Calendar', p.cal ? 'Connected (demo)' : 'Not connected']] : []);
      vm.painCard = this.app.presenters.pain.settingCard(ctx);
      vm.learned = this.learnedModel(this.app.services.prediction.fromData(p, m.logs, m.habits, m.pain));
      vm.owner = {
        inviteCode: m.inviteCode, copied: ui.copied, share: this.app.services.accounts.shareSettings(m),
        links: ctx.ownerLinks.map((l) => ({ supporter: l.supporter, name: l.supporterName, rel: l.rel, pending: l.status === 'pending', focus: focusForOwner(l.rel), share: this.app.presenters.connections.shareModel(l) }))
      };
    }
    return vm;
  }
}

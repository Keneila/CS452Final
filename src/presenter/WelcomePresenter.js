/* Start screen and signing in. */
import { WelcomeView } from '../view/WelcomeView.js';
import { field } from './shared.js';

export class WelcomePresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    // "Sign in to a beta account": the last account here was kept on this device only, so a normal
    // sign-in only looks on this device. This also asks the beta server.
    this.actions = { signinOnline: () => this.submitSignin('any') };
  }

  /** where: 'device' (only accounts kept here; nothing is sent) or 'any'. By default, 'device' when
      the last account used here was device-only, so a mistyped username never sends a password out. */
  async submitSignin(where, username = field('si-user'), pw = field('si-pw')) {
    const app = this.app, ui = app.ui, storage = app.services.storage;
    const w = where || (storage.canChoose() && storage.kind() === 'device' ? 'device' : 'any');
    ui.signinUser = username;
    ui.signinOffer = false;
    if (!username.trim() || !pw) {
      ui.err = 'Enter your username and password.';
    } else {
      let ok = false, shown = '';
      try { ok = await app.services.auth.signIn(username, pw, w); } catch (e) { if (e.status !== 429 && !e.offline) throw e; shown = e.message; } // 429: too many wrong tries
      if (ok) { ui.err = ''; ui.signinUser = ''; app.resetView(); app.go('#/today'); return app.render(); }
      ui.err = shown || (w === 'device' ? 'That username and password don\'t match an account kept on this device.' : 'That username and password don\'t match. Try again.');
      ui.signinOffer = !shown && w === 'device';
    }
    await app.render();
    app.focusId(username.trim() ? 'si-pw' : 'si-user');
  }

  present() {
    const ui = this.app.ui;
    return WelcomeView({ err: ui.err, username: ui.signinUser, offerOnline: !!ui.signinOffer });
  }
}

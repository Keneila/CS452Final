/* "Set up from a saved copy" (from the start screen): choose the file, enter its passphrase if it's
   encrypted, check what's in it, choose where to keep the data and a username and password, then
   everything is put back (BackupService). State lives in ui.restore:
     { step: 'file' | 'unlock' | 'details', fileName, text, data, summary, encrypted, storage, err, busy }
   Picking the file is the platform's job: it calls loadFile(name, text). */
import { OFFLINE_MESSAGE } from '../service/StorageService.js';
import { RestoreView } from '../view/RestoreView.js';
import { field } from './shared.js';

export class RestorePresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui, r = () => ui.restore;
    this.actions = {
      restoreStart: () => { ui.restore = { step: 'file', fileName: '', text: '', data: null, summary: null, encrypted: false, storage: null, err: '', busy: false }; return app.render(); },
      restoreCancel: () => { ui.restore = null; return app.render(); },
      restoreBack: () => { Object.assign(r(), { step: 'file', data: null, summary: null, text: '', fileName: '', err: '' }); return app.render(); },
      restoreStorage: (el) => { r().storage = el.getAttribute('data-v'); r().err = ''; return app.render(); },
      restoreUnlockBtn: () => this.unlock(),
      restoreFinishBtn: () => this.finish()
    };
  }

  /** A file was chosen. */
  async loadFile(name, text) {
    const s = this.app.ui.restore;
    s.fileName = name || 'saved copy';
    s.text = text;
    const res = await this.app.services.backup.open(text);
    this.take(res);
    return this.app.render();
  }

  /** Opens an encrypted copy with its passphrase. Slow on purpose (it's how the file is protected). */
  async unlock(passphrase = field('rs-pass')) {
    const s = this.app.ui.restore;
    if (!passphrase) { s.err = 'Enter the passphrase you chose when you saved this copy.'; return this.app.render(); }
    s.busy = true; s.err = '';
    await this.app.render();
    try { this.take(await this.app.services.backup.open(s.text, passphrase)); } finally { s.busy = false; }
    return this.app.render();
  }

  take(res) {
    const s = this.app.ui.restore;
    s.err = '';
    if (res.status === 'locked') { s.step = 'unlock'; return; }
    if (res.status === 'error') { s.err = res.error; return; }
    Object.assign(s, { step: 'details', data: res.data, summary: res.summary, encrypted: res.encrypted, text: '' }); // the plain text isn't kept
  }

  /** Whether the person chooses where the data is kept (cycle accounts, when the app offers it). */
  asksStorage() { const s = this.app.ui.restore; return this.app.services.storage.canChoose() && !!s.summary && s.summary.type === 'cycle'; }

  async finish(username = field('rs-user'), password = field('rs-pw')) {
    const app = this.app, s = app.ui.restore, storage = app.services.storage;
    if (this.asksStorage() && !s.storage) { s.err = 'Choose where to keep your data.'; return app.render(); }
    s.busy = true; s.err = '';
    await app.render();
    try {
      if (storage.canChoose()) {
        const kind = s.summary.type === 'support' ? 'cloud' : s.storage;
        await storage.use(kind);
        if (kind === 'cloud' && !(await storage.checkConnection())) { s.err = OFFLINE_MESSAGE; return app.render(); }
      }
      s.err = await app.services.backup.restore(s.data, username, password);
    } catch (e) {
      if (!e.offline && e.status !== 429) throw e;
      s.err = e.message;
    } finally { s.busy = false; }
    if (s.err) return app.render();
    app.ui.restore = null;
    app.resetView();
    app.go('#/today');
    return app.toast('Welcome back. Your data is set up on this device.');
  }

  /** The screen's data, shared by the website and the phone app. */
  model() {
    const s = this.app.ui.restore;
    return { step: s.step, fileName: s.fileName, summary: s.summary, encrypted: s.encrypted, err: s.err, busy: s.busy, storage: s.storage, asksStorage: s.step === 'details' && this.asksStorage(), username: s.summary ? s.summary.username : '' };
  }

  present() { return RestoreView(this.model()); }
}

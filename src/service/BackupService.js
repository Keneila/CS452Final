/* Saving a copy of your data (encrypted with a passphrase by default) and setting up from one,
   e.g. on a new device. Works the same on the website and the phone, wherever the account is kept. */
import { encryptCopy, readCopyFile, decryptCopy, passphraseProblem } from '../util/backupCrypto.js';
import { backupProblem, backupSummary, backupToSnapshot } from '../model/backup.js';
import { normalizeUsername } from '../util/usernames.js';
import { passwordProblem } from '../util/passwords.js';
import { writeEverything } from './StorageService.js';

export class BackupService {
  /** @param {import('../dao/DAOFactory.js').DAOFactory} f
      @param {{accounts: import('./AccountService.js').AccountService, auth: import('./AuthService.js').AuthService, data: import('./DataService.js').DataService}} services */
  constructor(f, { accounts, auth, data }) {
    this.f = f;
    this.accounts = accounts;
    this.auth = auth;
    this.data = data;
  }

  /** A saved copy of everything about this person. With a passphrase it's encrypted; without one
      (passphrase null) it's the plain, readable export.
      @returns {Promise<{name: string, text: string} | {error: string}>} */
  async saveCopy(id, passphrase, again) {
    if (passphrase !== null) {
      const p = passphraseProblem(passphrase, again);
      if (p) return { error: p };
    }
    const data = await this.data.exportData(id), base = this.data.exportFileName(data);
    if (passphrase === null) return { name: base, text: JSON.stringify(data, null, 2) };
    return { name: base.replace(/\.json$/, '.encrypted.json'), text: await encryptCopy(data, passphrase) };
  }

  /** Reads a saved file. @returns {Promise<{status: 'ok', data, summary, encrypted} | {status: 'locked'} | {status: 'error', error}>}
      'locked': it's encrypted and needs its passphrase (pass it next time). */
  async open(text, passphrase) {
    const f = readCopyFile(text);
    if (f.kind === 'unknown') return { status: 'error', error: 'This isn\'t a Menstrual Manager file. Choose the file you saved from Profile.' };
    let data = f.data;
    if (f.kind === 'encrypted') {
      if (!passphrase) return { status: 'locked' };
      data = await decryptCopy(f.file, passphrase);
      if (!data) return { status: 'error', error: 'That passphrase doesn\'t open this file. Check it and try again.' };
    }
    const problem = backupProblem(data);
    if (problem) return { status: 'error', error: problem };
    return { status: 'ok', data, summary: backupSummary(data), encrypted: f.kind === 'encrypted' };
  }

  /** Makes a new account from an opened copy, signs it in and puts everything back, on whichever side
      is active (storage.use() chose it). If saving fails part way, the new account is deleted again.
      @returns {Promise<string>} '' when done, or a message to show */
  async restore(data, username, password) {
    const problem = backupProblem(data);
    if (problem) return problem;
    const u = normalizeUsername(username);
    const taken = await this.accounts.usernameProblem(u);
    if (taken) return taken;
    const pw = passwordProblem(password, u);
    if (pw) return pw;
    const snap = backupToSnapshot(data);
    const id = await this.accounts.create(data.account.type, Object.assign({}, snap.profile, { name: data.account.name, username: u, pw: password, cal: snap.profile.cal ? 'Yes' : 'No' }));
    await this.auth.startNewSession(id);
    try {
      await writeEverything(this.f, id, snap, this.f.storageKind() === 'cloud');
    } catch (e) {
      try { await this.f.getAccountDAO().delete(id, password); } catch (e2) { console.warn(e2); }
      if (e.offline) return e.message;
      throw e;
    }
    return '';
  }
}

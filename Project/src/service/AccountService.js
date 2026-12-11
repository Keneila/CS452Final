/* Accounts and sign-up answers. */
import { today } from '../util/dates.js';
import { normalizeUsername, usernameFormatProblem } from '../util/usernames.js';
import { PROFILE_FIELDS } from '../model/surveyOptions.js';
import { isTheme } from '../model/appearance.js';
import { FEATURES } from '../features.js';
import { shareChoices, sharedSymptoms } from '../model/sharing.js';

function uid() { return 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e4); }
function makeCode() { const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += ch[Math.floor(Math.random() * ch.length)]; return s; }

export class AccountService {
  /** @param {import('../dao/DAOFactory.js').DAOFactory} f */
  constructor(f) {
    this.accounts = f.getAccountDAO();
    this.profiles = f.getProfileDAO();
    this.checkins = f.getCheckinDAO();
    this.habits = f.getHabitDAO();
    this.pain = f.getPainDAO();
    this.reminders = f.getReminderDAO();
    this.shared = f.getSharedViewDAO();
    this.foodPrefs = f.getFoodPreferenceDAO();
  }

  /** '' when the username can be used, otherwise a message to show. */
  async usernameProblem(username) {
    const u = normalizeUsername(username);
    return usernameFormatProblem(u) || ((await this.accounts.usernameTaken(u)) ? 'That username is taken. Try another one.' : '');
  }

  async getAccount(id) { return id ? this.accounts.getById(id) : null; }

  async findByInviteCode(code) { return this.accounts.findByInviteCode(String(code || '').trim().toUpperCase()); }

  /** Creates an account from the sign-up answers and returns its id. Through the server this also
      signs the new account in (it has to be signed in to save its answers).
      @param {'cycle'|'support'} role  @param {object} a the survey answers, including username and pw */
  async create(role, a) {
    const id = uid();
    await this.accounts.create({ id, type: role, username: normalizeUsername(a.username), name: a.name.trim(), created: today(), inviteCode: null, viewing: role === 'cycle' ? id : null }, a.pw);
    let profile = {};
    if (role === 'cycle') {
      profile = { age: a.age, cycleLen: a.unsure ? '' : a.cycleLen, unsure: a.unsure, periodLen: a.periodUnsure ? '' : a.periodLen, periodUnsure: !!a.periodUnsure, lastPeriod: a.lastPeriod, flow: a.flow, pain: a.pain, symptoms: a.symptoms, bc: a.bc, pregnancy: a.pregnancy, meds: a.meds, diagnoses: a.diagnoses, why: a.why, whyOther: a.whyOther, cal: a.cal === 'Yes' };
    }
    await this.profiles.save(id, profile);
    return id;
  }

  /** Saves edited sign-up answers. */
  async updateAnswers(id, a) {
    const profile = await this.profiles.get(id);
    PROFILE_FIELDS.forEach((k) => { profile[k] = a[k]; });
    profile.cal = a.cal === 'Yes' || a.cal === true;
    await this.accounts.update(id, { name: a.name.trim() });
    await this.profiles.save(id, profile);
  }

  async setViewing(id, viewingId) { await this.accounts.update(id, { viewing: viewingId }); }

  /** Which symptoms close relationships may see estimates for: [{ name, on }] (see model/sharing.js).
      With a link, that connection's list; without, the starting list for new connections.
      chosen (optional) overrides the list, e.g. choices made while approving a request. */
  shareSettings(bundle, link, chosen) {
    const on = chosen || sharedSymptoms(bundle.account, bundle.profile, link);
    return shareChoices(bundle.profile).map((name) => ({ name, on: on.indexOf(name) > -1 }));
  }

  /** Turns one symptom on or off in the starting list for new connections. */
  async toggleShared(bundle, name) {
    const on = sharedSymptoms(bundle.account, bundle.profile), i = on.indexOf(name);
    if (shareChoices(bundle.profile).indexOf(name) < 0) return;
    if (i > -1) on.splice(i, 1); else on.push(name);
    await this.accounts.update(bundle.id, { sharedSymptoms: on });
  }

  /** What a close relationship sees about the person they support: a bundle shaped like
      loadBundle's, with the summary in `shared` and no answers, check-ins, habits or hourly pain. */
  async loadShared(ownerId, supporterId) {
    const summary = await this.shared.get(ownerId, supporterId);
    if (!summary) return null;
    return { id: ownerId, name: summary.name, type: 'cycle', shared: summary, account: { id: ownerId, name: summary.name, type: 'cycle' }, profile: {}, logs: {}, habits: {}, pain: {}, reminders: {}, foodPrefs: {} };
  }

  /** Saves the person's color theme (see model/appearance.js). */
  /** Hides a health-check card on Today ("Not now"). Keeps the last 50. */
  async dismissFlag(account, key) {
    const list = (account.dismissedFlags || []).filter((k) => k !== key).concat([key]).slice(-50);
    await this.accounts.update(account.id, { dismissedFlags: list });
  }

  async setTheme(id, theme) {
    if (!isTheme(theme)) throw new Error('Unknown theme: ' + theme);
    await this.accounts.update(id, { theme });
  }

  /** Makes a new invite code (replacing any old one) and returns it. */
  async newInviteCode(id) {
    let code;
    do { code = makeCode(); } while (await this.accounts.findByInviteCode(code));
    await this.accounts.update(id, { inviteCode: code });
    return code;
  }

  /** Everything stored for the signed-in person. (Close relationships get loadShared instead.) */
  async loadBundle(id) {
    const account = await this.accounts.getById(id);
    if (!account) return null;
    const [profile, logs] = await Promise.all([this.profiles.get(id), this.checkins.getAllForAccount(id)]);
    const [habits, pain, reminders, foodPrefs] = await Promise.all([this.habits.getAllForAccount(id), account.type === 'cycle' ? this.pain.getAllForAccount(id) : {}, FEATURES.calendar ? this.reminders.getAllForAccount(id) : {}, this.foodPrefs.getAll(id)]);
    return { id, name: account.name, type: account.type, inviteCode: account.inviteCode, viewing: account.viewing, account, profile, logs, habits, pain, reminders, foodPrefs };
  }
}

/* A person's own data: download everything stored about them, or delete their account. Both
   work only on the signed-in person's own data (the server checks this too). */
import { today } from '../util/dates.js';
import { sharedSymptoms } from '../model/sharing.js';

export const EXPORT_FORMAT = 1;

export class DataService {
  constructor(f) {
    this.accounts = f.getAccountDAO();
    this.profiles = f.getProfileDAO();
    this.checkins = f.getCheckinDAO();
    this.habits = f.getHabitDAO();
    this.pain = f.getPainDAO();
    this.reminders = f.getReminderDAO();
    this.foodPrefs = f.getFoodPreferenceDAO();
    this.links = f.getLinkDAO();
  }

  /** Everything stored about this person, as plain JSON-ready data. No password hash. */
  async exportData(id) {
    const account = await this.accounts.getById(id);
    if (!account) throw new Error('Account not found.');
    const cycle = account.type === 'cycle';
    const [profile, checkins, habits, pain, reminders, foodPrefs, asOwner, asSupporter] = await Promise.all([
      cycle ? this.profiles.get(id) : {}, cycle ? this.checkins.getAllForAccount(id) : {}, cycle ? this.habits.getAllForAccount(id) : {}, cycle ? this.pain.getAllForAccount(id) : {},
      this.reminders.getAllForAccount(id), this.foodPrefs.getAll(id), cycle ? this.links.getByOwner(id) : [], this.links.getBySupporter(id)
    ]);
    const nameOf = async (otherId) => { const a = await this.accounts.getById(otherId); return a ? a.name : '(account deleted)'; };
    const link = async (l, otherId) => ({ name: await nameOf(otherId), relationship: l.rel || 'Other', status: l.status, requested: l.at || null, answered: l.answered || null });
    const supporters = [];
    for (const l of asOwner) {
      const x = await link(l, l.supporter);
      if (l.status === 'approved') x.symptomsTheyMaySee = sharedSymptoms(account, profile, l);
      supporters.push(x);
    }
    const supporting = [];
    for (const l of asSupporter) supporting.push(await link(l, l.owner));

    return {
      app: 'Menstrual Manager', format: EXPORT_FORMAT, exportedOn: today(),
      account: { username: account.username, name: account.name, type: account.type, created: account.created || null, theme: account.theme || 'warm', inviteCode: account.inviteCode || null, dismissedHealthCards: account.dismissedFlags || [] },
      signUpAnswers: profile,
      checkins, habits, foodGroupCorrections: foodPrefs, reminders,
      hourlyPain: cycle ? { tracker: account.painTracker || 'off', byDayAndTime: pain } : null,
      sharing: cycle ? { symptomsNewConnectionsMaySee: sharedSymptoms(account, profile) } : null,
      peopleWhoSupportMe: supporters,
      peopleISupport: supporting
    };
  }

  /** File name for the download, e.g. menstrual-manager-jane-2026-12-04.json */
  exportFileName(data) { return 'menstrual-manager-' + data.account.username + '-' + data.exportedOn + '.json'; }

  /** Deletes the account and everything in it. Returns '' when done, or a message to show. */
  async deleteAccount(id, password) {
    if (!password) return 'Enter your password to confirm.';
    try {
      return (await this.accounts.delete(id, password)) ? '' : 'That password isn\'t right.';
    } catch (e) {
      if (e.status === 429) return e.message; // too many wrong tries
      throw e;
    }
  }
}

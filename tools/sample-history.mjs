// Development only: fills one account with made-up check-ins, habits and hourly pain that follow its
// sign-up answers (about 6 months, so about 6 periods), so the calendar, streak, patterns, pain charts
// and reports have something to show.
//   npm run sample-history -- <username>               only if the account has no check-ins yet
//   npm run sample-history -- <username> --replace     replaces the account's check-ins, habits and hourly pain
//   --weeks 12                                         a different length (2 to 104 weeks)
//   --on-period                                        sets the last period as started yesterday, so today is period
//                                                      day 2: Today shows the hourly pain card and "Log pain"
//   --period-soon                                      sets the next period to start in 3 days instead: Insights >
//                                                      Pain shows "Coming up" (days expected to be worse than mild)
// It also turns the pain tracker on ("any day") if it's off, so the Pain tab, the daily worst pain
// and the "Log pain" button all have something to show.
// Uses DATABASE_URL (default: the local Docker database). Refuses to run with NODE_ENV=production.
import { createPool } from '../server/db.js';
import { PostgresDAOFactory } from '../src/dao/postgres/PostgresDAOFactory.js';
import { PredictionService } from '../src/model/prediction/PredictionService.js';
import { SampleHistoryService } from '../src/service/SampleHistoryService.js';
import { normalizeUsername } from '../src/util/usernames.js';
import { add, today } from '../src/util/dates.js';

const args = process.argv.slice(2);
const weeksAt = args.indexOf('--weeks'), weeks = weeksAt > -1 ? Number(args[weeksAt + 1]) : 26;
// The username is the first word that isn't an option, or the number after --weeks.
const username = normalizeUsername(args.find((a, i) => !a.startsWith('--') && !(weeksAt > -1 && i === weeksAt + 1)) || '');
const fail = (msg) => { console.error(msg); process.exit(1); };
if (process.env.NODE_ENV === 'production') fail('Sample history is for development only. Not running with NODE_ENV=production.');
if (!username) fail('Usage: npm run sample-history -- <username> [--replace] [--weeks 26] [--on-period | --period-soon]');
if (!(weeks >= 2 && weeks <= 104)) fail('--weeks takes a number from 2 to 104.');

const pool = createPool(), f = new PostgresDAOFactory({ db: pool });
try {
  await f.init();
  const creds = await f.getAccountDAO().getCredentials(username);
  if (!creds) fail('No account with the username "' + username + '".');
  const account = await f.getAccountDAO().getById(creds.id);
  if (account.type !== 'cycle') fail('"' + username + '" is a close-relationship account; only cycle trackers have check-ins.');
  const existing = Object.keys(await f.getCheckinDAO().getAllForAccount(creds.id)).length;
  if (existing && !args.includes('--replace')) fail('"' + username + '" already has ' + existing + ' check-ins. Add --replace to overwrite them, their habits and hourly pain.');
  const notes = [];
  if (!account.painTracker) { await f.getAccountDAO().update(creds.id, { painTracker: 'any' }); notes.push('turned the pain tracker on (any day)'); }
  if (args.includes('--on-period') || args.includes('--period-soon')) {
    const profile = await f.getProfileDAO().get(creds.id), length = Number(profile.cycleLen) || 28;
    const soon = args.includes('--period-soon');
    await f.getProfileDAO().save(creds.id, Object.assign(profile, { lastPeriod: add(today(), soon ? 3 - length : -1) }));
    notes.push(soon ? 'set the next period to start in 3 days' : 'set the last period as started yesterday, so today is period day 2');
  }
  await new SampleHistoryService(f, new PredictionService(f)).generate(creds.id, { weeks });
  const n = Object.keys(await f.getCheckinDAO().getAllForAccount(creds.id)).length;
  const painDays = Object.keys(await f.getPainDAO().getAllForAccount(creds.id)).length;
  console.log('Added ' + n + ' sample check-ins, with habits, and pain on ' + painDays + ' days, for ' + username + ' (' + weeks + ' weeks).' + (notes.length ? '\nAlso ' + notes.join('; ') + '.' : '') + '\nReload the app to see it.');
} finally {
  await pool.end();
}

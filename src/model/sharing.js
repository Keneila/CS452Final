/* What a close relationship receives about the person they support. The summary is built where
   the person's data is (the server, or this browser in localStorage mode) and is the ONLY thing
   a supporter gets: no sign-up answers, check-ins, notes, habits or food preferences.

   Summary: {
     id, name,
     paused       predictions are off (pregnancy or menopause; which one isn't said)
     rough        dates are rough estimates
     fertile      the fertile window may be shown (not on hormonal birth control)
     L, P         average cycle and period length
     starts       the latest period start only (anchors the estimate)
     likely       { 'YYYY-MM-DD': ['Cramps', ...] } for today onward, only if this relationship
                  sees "how they might feel" (see relationships.js), else {}. Only symptoms the
                  person chose for this connection (link.shared) are included.
   } */
import { CyclePredictor } from './prediction/CyclePredictor.js';
import { PREDICTION_CONFIG } from './prediction/config.js';
import { SYMPTOM_OPTS } from './surveyOptions.js';
import { viewFor } from './relationships.js';
import { add, today as todayFn } from '../util/dates.js';

const MOOD = 'Mood changes';

/** Shared unless the person turns them off: the usual physical symptoms. Mood and anything the
    person typed in themselves start off. */
export const DEFAULT_SHARED = SYMPTOM_OPTS.filter((x) => x !== MOOD);

/** The name a logged symptom is shared under: every mood (Sad, Irritable...) counts as "Mood changes". */
export function shareNameOf(symptom) { return symptom.mood ? MOOD : symptom.name; }

/** The symptoms a person can choose to share: the sign-up list plus their own typed-in ones. */
export function shareChoices(profile) {
  const own = ((profile && profile.symptoms) || []).filter((x) => SYMPTOM_OPTS.indexOf(x) < 0);
  return SYMPTOM_OPTS.concat(own);
}

/** Whether this relationship gets symptom estimates at all ("how they might feel" in relationships.js). */
export function seesSymptoms(rel) { return viewFor(rel).today.indexOf('feel') > -1; }

/** What this person shares. With a link: that connection's own list, chosen when it was approved
    (link.shared). Without one, or for a connection approved before per-person lists existed: the
    person's starting list for new connections (account.sharedSymptoms, null until they change it). */
export function sharedSymptoms(account, profile, link) {
  const chosen = link && Array.isArray(link.shared) ? link.shared
    : account && Array.isArray(account.sharedSymptoms) ? account.sharedSymptoms : DEFAULT_SHARED;
  const choices = shareChoices(profile);
  return chosen.filter((x) => choices.indexOf(x) > -1);
}

/** Builds the summary for one supporter. link is their connection ({ rel, shared, ... }). */
export function buildSharedSummary({ account, profile, logs, link, today = todayFn(), config = PREDICTION_CONFIG }) {
  const p = new CyclePredictor(profile, logs, {}, config), m = p.model(), s = config.settings.shared;
  const paused = p.isPaused();
  let likely = {};
  if (!paused && seesSymptoms(link.rel)) {
    const days = [];
    for (let i = 0; i < s.daysAhead; i++) days.push(add(today, i));
    likely = config.sharedSymptoms({
      days, logs: logs || {}, profile: profile || {}, today, shared: new Set(sharedSymptoms(account, profile, link)), groupOf: shareNameOf,
      dayInfo: (d) => p.dayInfo(d), anchorFor: (d) => p.anchorFor(d), stageOn: (d) => p.stageOn(d),
      settings: Object.assign({}, config.settings, s)
    });
  }
  return {
    id: account.id, name: account.name, paused, rough: p.isUncertain(), fertile: (profile || {}).bc !== 'Yes',
    L: m.L, P: m.P, starts: m.starts.slice(-1), likely
  };
}

/** "Jane may notice cramps and bloating." No counts, no dates. */
export function likelySentence(name, symptoms) {
  const words = symptoms.map((x) => (x === 'Fatigue' ? 'tiredness' : x.toLowerCase()));
  const list = words.length < 2 ? words[0] : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
  return 'Based on past cycles, ' + name + ' may notice ' + list + '.';
}

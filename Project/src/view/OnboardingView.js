/* Sign-up survey (also used to edit answers later). */
import { MIN_PASSWORD } from '../util/passwords.js';
import { esc, svg, I, chip, dv, stepList, CONNECT_STEPS } from './components.js';
import { SYMPTOM_OPTS, DIAG_OPTS, WHY_OPTS, STAGE_OPTS } from '../model/surveyOptions.js';
import { REL_OPTS } from '../model/relationships.js';
import { USERNAME_RULE } from '../util/usernames.js';

const COMMA_HINT = 'Separate several with commas.';
const TITLES = { role: 'Create an account', storage: 'Where your data is kept',basics: 'About you', cycle: 'Your cycle', periods: 'Your periods', health: 'Your health', goals: 'Your goals', calendar: 'Your calendar', supportBasics: 'About you', supportCode: 'Connect to someone' };

function qChips(a, key, opts, multi) {
  return '<div class="chips">' + opts.map((o) => { const on = multi ? a[key].indexOf(o) > -1 : a[key] === o; return chip(on, multi ? 'obToggle' : 'obPick', 'data-k="' + key + '" ' + dv(o), esc(o)); }).join('') + '</div>';
}
/** A fill-in box that accepts one item or several separated by commas. */
function addRow(key, ph, label) {
  return '<div class="addrow"><label class="sr" for="add-' + key + '">' + label + '</label><input id="add-' + key + '" class="field" type="text" placeholder="' + esc(ph) + '" data-enter="obAdd" data-k="' + key + '" aria-describedby="hint-' + key + '"><button type="button" class="btn btn-outline btn-sm" style="border-radius:12px;min-height:44px" data-act="obAdd" data-k="' + key + '">Add</button></div><p class="small muted" id="hint-' + key + '" style="margin-top:-4px">' + COMMA_HINT + '</p>';
}
function addList(a, key, ph, label) {
  return (a[key].length ? '<div class="chips">' + a[key].map((m, i) => '<span class="medrow" style="padding-right:0"><span>' + esc(m) + '</span><button type="button" class="icon-btn" style="border:none;background:none;width:40px;height:40px" data-act="obRemove" data-k="' + key + '" data-i="' + i + '" aria-label="Remove ' + esc(m) + '">' + svg(I.close, 16, 'var(--pri)', 2) + '</button></span>').join('') + '</div>' : '') +
    addRow(key, ph, label);
}

/** Line under the invite code box. status: null (too short to check) | false (no match) | { name } */
export function codeMatchView(status) {
  if (status === null) return '';
  return status ? '<span class="ok-text">' + svg(I.check, 14, 'var(--ok)', 3) + ' This code belongs to ' + esc(status.name) + '</span>' : '<span class="err">No one has that code yet.</span>';
}

/** The two places data can be kept, shown at sign-up (and when setting up from a saved copy, with
    act 'restoreStorage'). on: 'device' | 'cloud' | null */
export function storageChoice(on, act = 'obStorage') {
  const opt = (v, inner) => '<button type="button" class="role' + (on === v ? ' on' : '') + '" data-act="' + act + '" ' + dv(v) + ' aria-pressed="' + (on === v) + '">' + inner + '</button>';
  return '<p class="sub">Your answers and logs are about your health, so you choose where they\'re kept. You can change this later in Profile.</p>' +
    opt('device', '<b>On this device only</b>' +
      '<span class="small muted">Nothing you enter leaves this device, and the app works fully offline. You won\'t be able to connect with close relationships.</span>' +
      '<span class="small muted">If this browser\'s data is cleared or the device is lost, your data is gone too, so download a copy now and then from Profile.</span>') +
    opt('cloud', '<span class="tag tag-sand" style="align-self:flex-start">BETA</span><b>Join the beta</b>' +
      '<span class="small muted">Help us refine predictions in this beta app. Your answers and logs are kept on our server, so you can connect to a close relationship\'s account, and they can ask to connect to yours. You can sign in on other devices too.</span>' +
      '<span class="small muted">The app still works offline when you need it. Changes made offline are sent once you\'re back online.</span>') +
    '<p class="small muted">Either way, your data is never sold, and close relationships only see an estimate you approve, never your check-ins or notes.</p>';
}

/** vm = { o: onboarding state { role, step, a (answers), edit, err }, steps: string[], codeStatus, today } */
export function OnboardingView(vm) {
  const o = vm.o, a = o.a, steps = vm.steps, st = steps[o.step];
  let b = '';
  if (st === 'role') {
    b = '<p class="sub">Who is this account for?</p>' +
      '<button type="button" class="role' + (o.role === 'cycle' ? ' on' : '') + '" data-act="obRole" ' + dv('cycle') + ' aria-pressed="' + (o.role === 'cycle') + '"><b>I\'m tracking my own cycle</b><span class="small muted">Check in daily, get predictions and suggestions, and choose who to share with.</span></button>' +
      '<button type="button" class="role' + (o.role === 'support' ? ' on' : '') + '" data-act="obRole" ' + dv('support') + ' aria-pressed="' + (o.role === 'support') + '"><b>I\'m supporting someone</b><span class="small muted">For a partner, spouse, parent, friend, sibling or roommate. See their estimated calendar and tips on how to help. You can\'t see their check-ins.' + (vm.canChoose ? ' These accounts are part of our beta, so connecting needs an internet connection.' : '') + '</span></button>';
  } else if (st === 'storage') {
    b = storageChoice(a.storage);
  } else if (st === 'basics' || st === 'supportBasics') {
    b = '<div class="qblock"><label class="q" for="ob-name">Your name</label><input id="ob-name" class="field" type="text" autocomplete="name" value="' + esc(a.name) + '" data-bind="name"></div>' +
      (o.edit ? '' : '<div class="qblock"><label class="q" for="ob-user">Choose a username</label><input id="ob-user" class="field" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(a.username || '') + '" data-bind="username"><p class="small muted">You\'ll sign in with this. Use ' + USERNAME_RULE + '.</p></div>' +
        '<div class="qblock"><label class="q" for="ob-pw">Create a password</label><input id="ob-pw" class="field" type="password" autocomplete="new-password" value="' + esc(a.pw) + '" data-bind="pw"><p class="small muted">At least ' + MIN_PASSWORD + ' characters, not your username or a common password. A short phrase is easy to remember.</p></div>') +
      (st === 'basics' ? '<div class="qblock"><p class="q">How old are you?</p>' + qChips(a, 'age', ['Under 20', '20 to 29', '30 to 39', '40 or older', 'Prefer not to say']) + '<p class="small muted">Cycles are often less regular in the first few years and again in your 40s, so this helps set expectations.</p></div>' :
        '<section class="card"><h2>What a close relationship account does</h2><p class="small muted">You\'ll see an estimate of someone\'s cycle, picked for how you know them, so you know when to offer help. You won\'t see their check-ins, symptoms, habits or calendar.</p>' + stepList(['Set up your name and password.', 'Enter the invite code from the person you\'re supporting.', 'Wait for them to approve. We\'ll show you where your request stands.']) + '</section>');
  } else if (st === 'cycle') {
    b = '<div class="qblock"><label class="q" for="ob-cl">How long is your average cycle?</label><p class="small muted">From the first day of one period to the first day of the next. Most are 21 to 35 days.</p>' +
      '<div class="addrow" style="align-items:center"><input id="ob-cl" class="field" type="number" inputmode="numeric" min="18" max="60" style="max-width:120px" value="' + esc(a.cycleLen) + '" data-bind="cycleLen"' + (a.unsure ? ' disabled' : '') + '><span class="sub">days</span></div>' +
      '<label class="check"><input type="checkbox" data-check="unsure"' + (a.unsure ? ' checked' : '') + '>Unpredictable or not sure</label></div>' +
      '<div class="qblock"><label class="q" for="ob-pl">How many days do your periods usually last?</label><div class="addrow" style="align-items:center"><input id="ob-pl" class="field" type="number" inputmode="numeric" min="1" max="10" style="max-width:120px" value="' + esc(a.periodLen) + '" data-bind="periodLen"' + (a.periodUnsure ? ' disabled' : '') + '><span class="sub">days</span></div>' +
      '<label class="check"><input type="checkbox" data-check="periodUnsure"' + (a.periodUnsure ? ' checked' : '') + '>Unpredictable or not sure</label>' + (a.periodUnsure ? '<p class="small muted">We\'ll start with a typical 5-day estimate and learn your real length as you log your period.</p>' : '') + '</div>' +
      '<div class="qblock"><label class="q" for="ob-lp">When did your last period start?</label><input id="ob-lp" class="field" type="date" max="' + vm.today + '" value="' + esc(a.lastPeriod) + '" data-bind="lastPeriod"></div>';
  } else if (st === 'periods') {
    b = '<div class="qblock"><p class="q">How heavy are your periods usually?</p>' + qChips(a, 'flow', ['Light', 'Medium', 'Heavy', 'It varies']) + '</div>' +
      '<div class="qblock"><p class="q">How painful are your periods usually?</p>' + qChips(a, 'pain', ['None', 'Mild', 'Moderate', 'Severe']) +
      (a.pain === 'Severe' ? '<p class="warn" role="note">Period pain that keeps you from normal activities isn\'t something you just have to live with. It\'s worth talking to a doctor.</p>' : '') + '</div>' +
      '<div class="qblock"><p class="q">What are your most common cycle symptoms?</p><p class="small muted">Choose any, or add your own.</p>' + qChips(a, 'symptoms', SYMPTOM_OPTS.concat(a.symptoms.filter((s) => SYMPTOM_OPTS.indexOf(s) < 0)), true) +
      addRow('symptoms', 'e.g. dizziness, joint pain', 'Add symptoms') + '</div>';
  } else if (st === 'health') {
    b = '<div class="qblock"><p class="q">Are you on birth control?</p>' + qChips(a, 'bc', ['Yes', 'No']) + (a.bc === 'Yes' ? '<p class="small muted">Hormonal birth control changes your cycle, so predictions will show expected bleeding days rather than ovulation.</p>' : '') + '</div>' +
      '<div class="qblock"><p class="q">Is your body going through any of these life stages right now?</p><p class="small muted">Choose the one that fits best. These can change your cycle a lot, so they change how predictions work.</p>' + qChips(a, 'pregnancy', STAGE_OPTS) +
      (a.pregnancy === 'Pregnant' ? '<p class="warn" role="note">Period predictions will be paused. You can still use the Library, and your doctor or midwife is the best guide right now.</p>'
        : a.pregnancy === 'Menopause' ? '<p class="warn" role="note">Menopause means 12 months in a row without a period, so period predictions will be paused. You can still check in and use the Library. Any bleeding after menopause should be checked by a doctor.</p>'
        : a.pregnancy === 'Perimenopause' ? '<p class="small muted">Periods often become irregular in the years before menopause, so predictions will be marked as less certain.</p>'
        : (a.pregnancy === 'Postpartum' || a.pregnancy === 'Breastfeeding') ? '<p class="small muted">Cycles often take a while to settle after pregnancy, so predictions will be marked as less certain.</p>' : '') + '</div>' +
      '<div class="qblock"><p class="q">What medications do you typically take?</p><p class="small muted">Include supplements. Your daily habits survey will list these.</p>' + addList(a, 'meds', 'e.g. ibuprofen, iron supplement', 'Add a medication') + '</div>' +
      '<div class="qblock"><p class="q">Any relevant diagnoses?</p><p class="small muted">Only ones a doctor has diagnosed.</p>' + qChips(a, 'diagnoses', DIAG_OPTS.concat(a.diagnoses.filter((s) => DIAG_OPTS.indexOf(s) < 0)), true) +
      addRow('diagnoses', 'Other, e.g. migraine, IBS', 'Other diagnoses') + '</div>';
  } else if (st === 'goals') {
    b = '<div class="qblock"><p class="q">Why are you interested in tracking your cycle?</p><p class="small muted">Choose any. This shapes which tips you see.</p>' + qChips(a, 'why', WHY_OPTS, true) +
      '<label class="small muted" for="ob-why">Anything else?</label><input id="ob-why" class="field" type="text" value="' + esc(a.whyOther) + '" data-bind="whyOther" placeholder="Optional"></div>';
  } else if (st === 'calendar') {
    b = '<div class="qblock"><p class="q">Do you want to connect your Google Calendar?</p><p class="small muted">The app can suggest plans around classes and events, like going to bed earlier before an early class on a low-energy day.</p>' + qChips(a, 'cal', ['Yes', 'No']) + '</div>' +
      (a.cal === 'Yes' ? '<div class="card" style="border:2px solid var(--pri)"><p class="eyebrow">DEMO CONNECTION</p><p style="font-weight:700">Calendar connected (simulated)</p><p class="small muted">This prototype doesn\'t read your real calendar. It adds a few sample events (an early class, an exam, a game) so you can see how suggestions would work.</p></div>' : '');
  } else if (st === 'supportCode') {
    b = '<section class="card"><h2>How connecting works</h2>' + stepList(CONNECT_STEPS) + '</section>' +
      '<div class="qblock"><label class="q" for="ob-code">Enter their invite code</label><p class="small muted">6 letters and numbers, like K7M2QP.</p><input id="ob-code" class="field" type="text" autocapitalize="characters" maxlength="6" value="' + esc(a.code) + '" data-bind="code" placeholder="e.g. K7M2QP" style="text-transform:uppercase;letter-spacing:.1em" aria-describedby="code-match"><p class="small" id="code-match" aria-live="polite">' + codeMatchView(vm.codeStatus) + '</p></div>' +
      '<div class="qblock"><p class="q">How do you know this person?</p><p class="small muted">This decides which tips you see first. A parent sees when to have supplies ready, a partner or spouse sees ways to help and plan together, and a friend or roommate sees energy for plans. You can connect with other people later and choose a different relationship for each.</p>' + qChips(a, 'relationship', REL_OPTS) + '</div>' +
      '<p class="small muted">No code yet? You can skip this and add one later in Profile.</p>';
  }
  const last = o.step === steps.length - 1;
  const pct = Math.round((o.step + 1) / steps.length * 100);
  return '<div class="ob-head"><div style="display:flex;align-items:center;gap:8px">' +
    '<button type="button" class="icon-btn" data-act="obCancel" aria-label="' + (o.edit ? 'Cancel editing' : 'Cancel sign-up') + '">' + svg(I.close, 18, 'var(--ink)', 2) + '</button>' +
    '<div style="flex:1"><h1 style="font-size:21px;font-weight:700;color:var(--plum)">' + TITLES[st] + '</h1>' + (st !== 'role' ? '<span class="small muted">Step ' + (o.edit ? (o.step + 1) + ' of ' + steps.length : o.step + ' of ' + (steps.length - 1)) + '</span>' : '') + '</div></div><div class="bar"><div style="width:' + pct + '%"></div></div></div>' +
    '<form class="sheet-body" data-form="ob" data-scroll="ob' + o.step + '" style="background:var(--bg)" novalidate>' + b + (o.err ? '<p class="err" role="alert">' + esc(o.err) + '</p>' : '') + '<button type="submit" class="sr">Next</button></form>' +
    '<div class="ob-foot">' + (o.step > 0 ? '<button type="button" class="btn btn-ghost" data-act="obBack">Back</button>' : '') + '<div style="flex:1"></div>' +
    '<button type="button" class="btn btn-primary" data-act="obNext">' + (last ? (o.edit ? 'Save changes' : 'Create account') : 'Next') + '</button></div>';
}

/* Profile: sign-up answers, close relationships, people you support. Built by ProfilePresenter. */
import { esc, svg, I, note, nav, chip, dv, stepList, reqTracker, symptomChooser, CONNECT_STEPS, INVITE_STEPS } from './components.js';
import { initials } from '../util/names.js';
import { REL_OPTS } from '../model/relationships.js';

/** l = { rows: [[label, value, detail]], reasons: string[], patternCount } */
function learnedCard(l) {
  return '<section class="card card-tight"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px"><h2>What the app has learned</h2><span class="tag tag-sand">AI ESTIMATE</span></div>' +
    l.rows.map((r) => '<div class="row"><div class="row-text"><span class="row-label">' + esc(r[0]) + '</span><span class="row-value">' + esc(r[1]) + '</span><span class="small muted">' + esc(r[2]) + '</span></div></div>').join('') +
    (l.reasons.length ? '<p class="small muted" style="padding:8px 0 0">' + l.reasons.map(esc).join(' ') + '</p>' : '') +
    '<a class="btn-text" style="padding-left:0;margin-bottom:6px" href="#/insights/patterns">' + (l.patternCount ? 'See your ' + l.patternCount + ' habit pattern' + (l.patternCount === 1 ? '' : 's') + ' in Insights' : 'See your patterns in Insights') + svg(I.right, 16, 'currentColor', 2) + '</a></section>';
}

/**
 * vm = {
 *   name, cycleAcct,
 *   viewChooser: { opts: [{ id, label }], cur } | null,
 *   answers: [[label, value]] | null,
 *   owner: { links: [{ supporter, name, rel, pending, focus, share }], inviteCode, copied, share } | null,
 *   openRequests, settled: [{ owner, name, rel, focus }], openDetails: { share|invite|connect: true when open },
 *   connRel, connFocus, err,
 *   storage: { kind: 'device'|'cloud', canChoose, canLeave, online, pending },
 *   deviceOnly (data kept in this browser), noConnections (chose this device only, so no close relationships)
 * }
 */
/** "Where your data is kept": on this device only, or the beta (with sync status). */
function storageCard(s) {
  if (!s.canChoose) return '';
  if (s.kind === 'device') {
    return '<section class="card"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><h2>Where your data is kept</h2><span class="tag tag-sand">This device only</span></div>' +
      '<p class="small muted">Nothing you enter leaves this device, and the app works fully offline. If this browser\'s data is cleared or the device is lost, your data is gone too, so download a copy now and then.</p>' +
      '<p class="small muted"><b>Join the beta</b> to help us refine predictions in this beta app, connect with close relationships, and sign in on other devices. Everything you\'ve logged comes with you.</p>' +
      '<button class="btn btn-primary btn-sm" style="align-self:flex-start" data-act="askJoin">Join the beta</button></section>';
  }
  const plural = (n) => n + ' change' + (n === 1 ? '' : 's');
  const state = !s.online ? 'You\'re offline. ' + (s.pending ? plural(s.pending) + ' saved on this device will be sent when you\'re back online.' : 'Anything you change is saved on this device and sent when you\'re back online.')
    : s.pending ? 'Sending ' + plural(s.pending) + ' made offline...' : 'Everything is up to date.';
  return '<section class="card"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><h2>Where your data is kept</h2><span class="tag tag-sand">Beta</span></div>' +
    '<p class="small muted">Thank you for helping us refine predictions in this beta app. Your answers and logs are kept on our server, so close relationships can connect and you can sign in on other devices. The app still works offline.</p>' +
    '<p class="small" role="status">' + esc(state) + '</p>' +
    ((!s.online || s.canLeave) ? '<div class="flag-btns">' + (!s.online ? '<button class="btn btn-outline btn-sm" data-act="retrySync">Try again now</button>' : '') +
      (s.canLeave ? '<button class="btn btn-ghost btn-sm" data-act="askLeave">Keep my data on this device only</button>' : '') + '</div>' : '') +
    (s.canLeave ? '' : '<p class="small muted">Close relationship accounts stay in the beta so they can connect.</p>') + '</section>';
}

/** A heading above a group of cards. */
const section = (title) => '<h2 class="eyebrow" style="margin:10px 4px -4px">' + esc(title.toUpperCase()) + '</h2>';

/** An expandable section that stays open or closed across redraws (AppPresenter tracks data-open). */
function details(key, vm) { return '<details class="how" data-open="' + key + '"' + (vm.openDetails && vm.openDetails[key] ? ' open' : '') + '>'; }

export function ProfileView(vm) {
  let h = '<div style="display:flex;align-items:center;gap:14px;padding:0 4px"><div class="avatar" aria-hidden="true">' + esc(initials(vm.name)) + '</div><div style="display:flex;flex-direction:column;gap:4px;min-width:0"><h1 style="font-size:24px;font-weight:700;color:var(--plum)">' + esc(vm.name) + '</h1><span class="tag tag-sand" style="align-self:flex-start">' + (vm.cycleAcct ? 'Tracking my cycle' : 'Supporting someone') + '</span></div></div>';
  if (vm.viewChooser) {
    h += '<section class="card"><h2>Whose cycle are you viewing?</h2><p class="small muted">This changes Today, Calendar and Insights.</p><div class="chips">' + vm.viewChooser.opts.map((o) => chip(vm.viewChooser.cur === o.id, 'viewAs', 'data-id="' + o.id + '"', esc(o.label))).join('') + '</div></section>';
  }
  if (vm.cycleAcct) h += section('Your cycle');
  if (vm.learned) h += learnedCard(vm.learned);
  if (vm.answers) {
    h += '<section class="card card-tight"><div style="display:flex;align-items:center;justify-content:space-between;padding-top:10px"><h2>Your answers</h2><button class="btn btn-outline btn-sm" data-act="editAnswers">' + svg(I.pencil, 15, 'var(--pri)', 2) + 'Edit</button></div>' +
      vm.answers.map((r) => '<div class="row"><div class="row-text"><span class="row-label">' + r[0] + '</span><span class="row-value">' + esc(r[1]) + '</span></div></div>').join('') + '</section>';
  }
  if (vm.painCard) h += vm.painCard;
  if (vm.cycleAcct) {
    h += '<section class="card"><h2>Reports</h2><p class="small muted">A one-page summary for your doctor, and day by day logs of what you ate, your sleep, exercise and medicines next to how you felt, with the patterns found between them. Print them or save them as PDFs.</p>' +
      '<a class="btn btn-primary btn-sm" style="align-self:flex-start" href="#/report">Report for your doctor</a><div class="flag-btns"><a class="btn btn-outline btn-sm" href="#/report/food">Food and symptom log</a><a class="btn btn-outline btn-sm" href="#/report/habits">Habit log</a></div></section>';
  }
  h += section('Close relationships');
  if (vm.noConnections) {
    h += '<section class="card"><h2>Connecting with people close to you</h2><p class="small muted">Connecting with a partner, parent or friend needs the beta, because their account has to reach yours through our server. Right now your data is kept on this device only.</p><button class="btn btn-outline btn-sm" style="align-self:flex-start" data-act="askJoin">Join the beta</button></section>';
  } else if (vm.owner) {
    const o = vm.owner, code = o.inviteCode;
    h += '<section class="card"><h2>People who support you</h2><p class="small muted">People you approve see your estimated calendar, forecast and tips on how to help, organized around how they know you. They never see your answers, check-ins, notes or habits.</p>' +
      details('share', vm) + '<summary>Symptoms new connections may see coming</summary><p class="small muted">Partners, spouses, parents and others whose view includes how you might feel get a gentle heads-up, like "may notice cramps", for today and the days ahead. It comes from your usual symptoms and from symptoms you logged around the same cycle day in at least two cycles. They never see past days or any single check-in. These are picked to start with when someone asks to connect. You choose for each person when you approve them, and can change it below.</p><div class="chips">' +
      o.share.map((x) => chip(x.on, 'shareSym', dv(x.name), esc(x.name))).join('') + '</div></details>' +
      details('invite', vm) + '<summary>How to invite someone</summary>' + stepList(INVITE_STEPS) + '</details>' +
      (code ? '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="code" aria-label="Invite code ' + code.split('').join(' ') + '">' + code + '</span><button class="btn btn-outline btn-sm" data-act="copyCode">' + (o.copied ? 'Copied' : 'Copy') + '</button><button class="btn-text" style="font-size:14px" data-act="newCode">New code</button></div><p class="small muted">Share this code. You\'ll still approve each person who uses it.</p>' : '<button class="btn btn-primary btn-sm" style="align-self:flex-start" data-act="newCode">Create an invite code</button>') +
      o.links.map((l) => '<div class="person"><span class="person-name"><b>' + esc(l.name) + '</b><span class="small muted">' + esc(l.rel || 'Close relationship') + ' · ' + (l.pending ? 'Waiting for your approval' : 'Connected') + '</span><span class="small muted">Sees: ' + esc(l.focus) + '</span></span>' + (l.pending ? '<button class="btn btn-primary btn-sm" data-act="linkApprove" data-id="' + l.supporter + '">Approve</button><button class="btn btn-ghost btn-sm" data-act="linkDecline" data-id="' + l.supporter + '">Decline</button>' : '<button class="btn btn-ghost btn-sm" data-act="linkRemove" data-id="' + l.supporter + '">Remove</button>') + '</div>' +
        symptomChooser(l.share, { key: (l.pending ? 'req-' : 'share-') + l.supporter, open: vm.openDetails && vm.openDetails[(l.pending ? 'req-' : 'share-') + l.supporter], name: l.name, act: l.pending ? 'approveShareSym' : 'linkShareSym', id: l.supporter, intro: l.pending ? 'Choose before approving.' : '' })).join('') + '</section>';
  }
  if (!vm.noConnections) h += '<section class="card"><h2>People you support</h2>' + vm.openRequests.map(reqTracker).join('') +
    (vm.settled.length ? vm.settled.map((l) => '<div class="person"><span class="person-name"><b>' + esc(l.name) + '</b><span class="small muted">You\'re their ' + esc((l.rel || 'close relationship').toLowerCase()) + ' · connected</span><span class="small muted">You see: ' + esc(l.focus) + '</span></span><button class="btn btn-outline btn-sm" data-act="reqView" data-id="' + l.owner + '">View</button><button class="btn btn-ghost btn-sm" data-act="linkLeave" data-id="' + l.owner + '">Leave</button></div>').join('')
      : vm.openRequests.length ? '' : '<p class="small muted">' + (vm.cycleAcct ? 'You can also support friends or family who track their cycle.' : 'You\'re not connected to anyone yet.') + '</p>') +
    '<p class="q" style="font-size:15px;margin-top:6px">Connect with someone new</p>' +
    details('connect', vm) + '<summary>How connecting works</summary>' + stepList(CONNECT_STEPS) + '</details>' +
    '<p class="small" style="font-weight:700">1. How do you know them?</p><div class="chips">' + REL_OPTS.map((o) => chip(vm.connRel === o, 'connRel', dv(o), esc(o))).join('') + '</div>' +
    (vm.connRel ? '<p class="small muted">As their ' + esc(vm.connRel === 'Other' ? 'close relationship' : vm.connRel.toLowerCase()) + ', you\'ll see ' + esc(vm.connFocus) + '.</p>' : '') +
    '<label class="small" style="font-weight:700" for="pf-code">2. Enter their invite code</label><form class="addrow" data-form="code"><input id="pf-code" class="field" type="text" placeholder="e.g. K7M2QP" maxlength="6" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.1em" aria-describedby="pf-match"><button class="btn btn-primary btn-sm" type="submit" style="border-radius:12px;min-height:44px">Send request</button></form><p class="small" id="pf-match" aria-live="polite"></p>' + (vm.err ? '<p class="err" role="alert">' + esc(vm.err) + '</p>' : '') + '</section>';
  h += section('Privacy and security');
  h += storageCard(vm.storage);
  if (!vm.deviceOnly) h += '<section class="card"><h2>Signed-in devices</h2><p class="small muted">Lost a phone, or signed in on a shared computer? Sign out everywhere except here.</p><button class="btn btn-outline btn-sm" style="align-self:flex-start" data-act="signOutOthers">Sign out on other devices</button></section>';
  h += '<section class="card"><h2>Your data</h2><p class="small muted">Save a copy of everything about you, protected with a passphrase, to keep or to set up the app on a new device. Or delete your account and all of it for good.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-outline btn-sm" data-act="exportData">Save a copy of my data</button><button class="btn btn-ghost btn-sm" data-act="askDelete">Delete my account</button></div></section>';
  h += note((vm.deviceOnly ? 'Your account and logs are kept on this device only and are never sent to us.' : 'Your account and logs are saved in this app\'s database and are never sold. Close relationships only get an estimate of your cycle, never your answers, check-ins or notes.') + ' This app does not replace a doctor, so always check with one about your health.', I.lock);
  h += '<section class="card"><h2>Appearance</h2><p class="small muted">Colors for your account. Close relationships keep their own choice.</p><div class="themes">' +
    vm.themes.map((t) => '<button type="button" class="theme-opt' + (t.on ? ' on' : '') + '" data-act="setTheme" data-v="' + t.id + '" aria-pressed="' + t.on + '"><span class="theme-sw" aria-hidden="true">' + t.swatches.map((c) => '<i style="background:' + c + '"></i>').join('') + '</span><span class="theme-txt"><b>' + esc(t.name) + '</b><span class="small muted">' + esc(t.desc) + '</span></span>' + (t.on ? svg(I.check, 20, 'var(--pri)', 2.4) : '') + '</button>').join('') + '</div></section>';
  h += '<button class="btn btn-outline" data-act="askSignOut">Sign out</button>';
  return '<main class="screen" data-scroll="profile">' + h + '</main>' + nav('profile');
}

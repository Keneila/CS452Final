/* "Set up from a saved copy". Built by RestorePresenter. vm = RestorePresenter.model() */
import { esc, svg, I, note } from './components.js';
import { storageChoice } from './OnboardingView.js';
import { MIN_PASSWORD } from '../util/passwords.js';
import { USERNAME_RULE } from '../util/usernames.js';

const TITLES = { file: 'Set up from a saved copy', unlock: 'Enter the passphrase', details: 'Check and finish' };

export function RestoreView(vm) {
  let b;
  if (vm.step === 'file') {
    b = '<p class="sub">Choose the file you saved from Profile ("Save a copy of my data") on your other device. Everything in it comes back here: your answers, check-ins, habits, pain log and settings.</p>' +
      '<div class="qblock"><label class="q" for="rs-file">Your saved copy</label><input id="rs-file" class="field" type="file" accept=".json,application/json"' + (vm.busy ? ' disabled' : '') + '></div>' +
      note('The file is opened on this device only. Nothing is sent anywhere until you choose where to keep your data.', I.lock);
  } else if (vm.step === 'unlock') {
    b = '<p class="sub"><b>' + esc(vm.fileName) + '</b> is protected with a passphrase. Enter the one you chose when you saved it.</p>' +
      '<div class="qblock"><label class="q" for="rs-pass">Passphrase</label><input id="rs-pass" class="field" type="password" autocomplete="off"' + (vm.busy ? ' disabled' : '') + '></div>' +
      (vm.busy ? '<p class="small muted" role="status">Opening the file. This takes a moment on purpose: it\'s what makes the passphrase hard to guess.</p>' : '') +
      '<p class="small muted">Forgot it? The file can\'t be opened without it, not even by us.</p>';
  } else {
    const s = vm.summary;
    b = '<section class="card"><p class="eyebrow">' + (vm.encrypted ? 'OPENED WITH YOUR PASSPHRASE' : 'SAVED COPY') + '</p><h2>' + esc(s.name) + '</h2>' +
      (s.savedOn ? '<p class="small muted">Saved ' + esc(s.savedOn) + '</p>' : '') + '<p>' + esc(s.lines.join(' · ')) + '</p>' +
      (s.connections ? '<p class="small muted">Connections with close relationships aren\'t part of a copy, because they belong to the other person too. Connect again with an invite code.</p>' : '') + '</section>' +
      (vm.asksStorage ? '<div class="qblock"><p class="q">Where should your data be kept?</p>' + storageChoice(vm.storage, 'restoreStorage') + '</div>' : '') +
      '<div class="qblock"><label class="q" for="rs-user">Username</label><input id="rs-user" class="field" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(vm.username) + '"><p class="small muted">The one from your saved copy, or a new one. Use ' + USERNAME_RULE + '.</p></div>' +
      '<div class="qblock"><label class="q" for="rs-pw">Choose a password</label><input id="rs-pw" class="field" type="password" autocomplete="new-password"><p class="small muted">Copies don\'t include your password. At least ' + MIN_PASSWORD + ' characters.</p></div>' +
      (vm.busy ? '<p class="small muted" role="status">Setting up your account...</p>' : '');
  }
  const form = vm.step === 'unlock' ? 'restoreUnlock' : vm.step === 'details' ? 'restoreFinish' : 'restoreFile';
  return '<div class="ob-head"><div style="display:flex;align-items:center;gap:8px"><button type="button" class="icon-btn" data-act="restoreCancel" aria-label="Cancel">' + svg(I.close, 18, 'var(--ink)', 2) + '</button>' +
    '<h1 style="font-size:21px;font-weight:700;color:var(--plum)">' + TITLES[vm.step] + '</h1></div></div>' +
    '<form class="sheet-body" data-form="' + form + '" style="background:var(--bg)" novalidate>' + b + (vm.err ? '<p class="err" role="alert">' + esc(vm.err) + '</p>' : '') + '<button type="submit" class="sr">Continue</button></form>' +
    '<div class="ob-foot">' + (vm.step !== 'file' ? '<button type="button" class="btn btn-ghost" data-act="restoreBack"' + (vm.busy ? ' disabled' : '') + '>Choose another file</button>' : '') + '<div style="flex:1"></div>' +
    (vm.step === 'file' ? '' : '<button type="button" class="btn btn-primary" data-act="' + (vm.step === 'unlock' ? 'restoreUnlockBtn' : 'restoreFinishBtn') + '"' + (vm.busy ? ' disabled' : '') + '>' + (vm.step === 'unlock' ? 'Open' : 'Set up my account') + '</button>') + '</div>';
}

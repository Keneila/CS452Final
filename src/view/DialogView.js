/* Confirmation dialogs. kind = 'signout' | 'delete' | 'join' | 'leave'
   vm = { username, pending (changes made offline not yet sent), busy (working: buttons off), deviceOnly } */
import { esc } from './components.js';

const title = (t) => '<h2 id="dlg-title" style="font-size:20px;font-weight:700;color:var(--plum)">' + t + '</h2>';
const errLine = (err) => err ? '<p class="err" id="dlg-err" role="alert">' + esc(err) + '</p>' : '';
const pwField = (label, err) => '<label class="lbl" for="dlg-pw">' + label + '</label><input id="dlg-pw" class="field" type="password" autocomplete="current-password"' + (err ? ' aria-invalid="true" aria-describedby="dlg-err"' : '') + '>';
function buttons(ok, busy) {
  return (busy ? '<p class="small muted" role="status">Working on it. Keep this page open...</p>' : '') +
    '<div style="display:flex;gap:10px;padding-top:6px"><button type="button" class="btn btn-ghost" style="flex:1" data-act="dlgCancel" id="dlg-cancel"' + (busy ? ' disabled' : '') + '>Cancel</button><button type="submit" class="btn btn-primary" style="flex:1"' + (busy ? ' disabled' : '') + '>' + ok + '</button></div>';
}
const form = (name, inner) => '<div class="overlay center"><form class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-text" data-form="' + name + '" novalidate>' + inner + '</form></div>';

export function DialogView(kind, err, vm = {}) {
  if (kind === 'delete') return deleteDialog(err, vm);
  if (kind === 'join') return joinDialog(err, vm);
  if (kind === 'leave') return leaveDialog(err, vm);
  if (kind === 'export') return exportDialog(err, vm);
  const text = vm.pending
    ? 'You\'re offline, and ' + vm.pending + ' change' + (vm.pending === 1 ? '' : 's') + ' you made haven\'t reached the server yet. Signing out now removes ' + (vm.pending === 1 ? 'it' : 'them') + ' from this device, so ' + (vm.pending === 1 ? 'it' : 'they') + '\'ll be lost. To keep ' + (vm.pending === 1 ? 'it' : 'them') + ', stay signed in until you\'re back online.'
    : vm.deviceOnly ? 'Your data stays on this device. You can sign back in from the start screen with your username and password.'
    : 'Your data stays saved, and the copy kept on this device for offline use is removed. You can sign back in from the start screen with your username and password.';
  return '<div class="overlay center"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title">' + title('Sign out?') + '<p class="sub">' + text + '</p><div style="display:flex;gap:10px;padding-top:6px"><button class="btn btn-ghost" style="flex:1" data-act="dlgCancel" id="dlg-cancel">Cancel</button><button class="btn btn-primary" style="flex:1" data-act="dlgOk">' + (vm.pending ? 'Sign out anyway' : 'Sign out') + '</button></div></div></div>';
}

/** Delete account: asks for the password again, so nobody can do it from an unlocked device by one tap. */
function deleteDialog(err, vm) {
  return form('deleteAccount', title('Delete your account?') +
    '<p class="sub" id="dlg-text">This permanently deletes your account and everything in it: your answers, check-ins' + (vm.deviceOnly ? ' and habits' : ', habits and connections. People you\'re connected to lose access right away') + '. It can\'t be undone, so download your data first if you want a copy.</p>' +
    pwField('Enter your password to confirm', err) + errLine(err) + buttons('Delete everything', vm.busy));
}

/** Join the beta: moves a device-only account to the server. */
function joinDialog(err, vm) {
  return form('joinBeta', title('Join the beta?') +
    '<p class="sub" id="dlg-text">Help us refine predictions in this beta app. Everything you\'ve logged moves to our server, with a copy kept on this device so the app still works offline. After that you can connect with close relationships, they can ask to connect with you, and you can sign in on other devices.</p>' +
    '<p class="small muted">You can move back to this device only at any time from Profile, which deletes your data from our server.</p>' +
    '<label class="lbl" for="dlg-user">Username in the beta</label><input id="dlg-user" class="field" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(vm.username || '') + '">' +
    pwField('Your password', err) + errLine(err) + buttons('Join the beta', vm.busy));
}

/** Save a copy of my data: protected with a passphrase, unless they choose a plain file. */
function exportDialog(err, vm) {
  const pass = (id, label, ac) => '<label class="lbl" for="' + id + '">' + label + '</label><input id="' + id + '" class="field" type="password" autocomplete="' + ac + '"' + (vm.plain ? ' disabled' : '') + (err ? ' aria-describedby="dlg-err"' : '') + '>';
  return form('exportCopy', title('Save a copy of your data') +
    '<p class="sub" id="dlg-text">Everything about you in one file: your answers, check-ins, habits, pain log and settings. Use it to set up the app on a new device ("Set up from a saved copy" on the start screen).</p>' +
    '<p class="small muted">The file is locked with a passphrase you choose, so only someone who knows it can read it. Keep it somewhere safe: if you forget it, the file can\'t be opened, not even by us.</p>' +
    pass('dlg-pass', 'Passphrase (at least 10 characters)', 'new-password') + pass('dlg-pass2', 'Type it again', 'new-password') +
    '<label class="check small"><input type="checkbox" id="dlg-plain"' + (vm.plain ? ' checked' : '') + '>Save it without a passphrase instead. Anyone who gets the file can read it.</label>' +
    errLine(err) + buttons(vm.plain ? 'Save plain file' : 'Save protected copy', vm.busy));
}

/** Leave the beta: copies everything to this device, then deletes the account from the server. */
function leaveDialog(err, vm) {
  return form('leaveBeta', title('Keep your data on this device only?') +
    '<p class="sub" id="dlg-text">Everything is copied to this device, then your account and all of its data are deleted from our server. Your close relationships are disconnected, and you\'ll only be able to sign in on this device. Nothing will be sent to us after that.</p>' +
    '<p class="small muted">If this browser\'s data is cleared or the device is lost, your data is gone too, so download a copy now and then from Profile.</p>' +
    pwField('Enter your password to confirm', err) + errLine(err) + buttons('Move to this device', vm.busy));
}

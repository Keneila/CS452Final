/* Start screen: sign in with a username and password, or create an account. */
import { esc, I, note } from './components.js';

/** vm = { err, username, offerOnline: show "Sign in to a beta account" (the last sign-in only looked on this device) } */
export function WelcomeView(vm) {
  return '<main class="welcome"><div class="brand" aria-hidden="true"></div><h1 class="h1" style="font-size:32px">Menstrual Manager</h1><p class="sub">Understand your cycle, plan around it, and let the people close to you know how to help.</p>' +
    '<form data-form="signin" style="display:flex;flex-direction:column;gap:8px" novalidate><h2 class="eyebrow">SIGN IN</h2>' +
    '<label class="lbl" for="si-user">Username</label><input id="si-user" class="field" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(vm.username || '') + '">' +
    '<label class="lbl" for="si-pw">Password</label><input id="si-pw" class="field" type="password" autocomplete="current-password">' +
    (vm.err ? '<p class="err" role="alert">' + esc(vm.err) + '</p>' : '') +
    (vm.offerOnline ? '<button type="button" class="btn-text" style="align-self:flex-start;padding-left:0" data-act="signinOnline">Signing in to a beta account? Sign in online</button>' : '') +
    '<button class="btn btn-primary btn-block" type="submit">Sign in</button></form>' +
    '<h2 class="eyebrow" style="margin-top:10px">NEW HERE?</h2>' +
    '<button class="btn btn-outline btn-block" data-act="obStart">Create an account</button>' +
    '<button class="btn btn-ghost btn-block" data-act="restoreStart">Set up from a saved copy</button>' +
    note('Your logs are private. When you sign up, you choose whether they stay on this device only or join our beta. People close to you only see an estimate of your cycle, and only if you approve them.', I.lock) + '</main>';
}

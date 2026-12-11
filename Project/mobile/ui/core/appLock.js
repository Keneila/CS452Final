/* Optional app lock (Profile > App lock, off by default). When on, the app asks for Face ID,
   a fingerprint or the phone's passcode each time it opens or comes back from the background, and
   covers its content in the app switcher. The setting belongs to this phone, not to an account, so
   it is kept in the encrypted storage under its own key.

   Note: Face ID doesn't work inside Expo Go on iPhone (it needs a development build). There the
   phone's passcode is asked instead. Fingerprints work in Expo Go on Android. */
import { AppState } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

const KEY = 'menstrual-manager-app-lock';

export class AppLock {
  /** @param {{getItem: Function, setItem: Function, removeItem: Function}} storage  @param {() => void} onChange */
  constructor(storage, onChange) {
    this.storage = storage;
    this.onChange = onChange;
    this.on = storage.getItem(KEY) === 'on';
    this.locked = this.on;     // locked until unlocked when the app starts
    this.covered = false;      // hide content while in the app switcher
    this.busy = false;         // the system prompt is showing (it briefly makes the app inactive)
    AppState.addEventListener('change', (s) => {
      if (this.busy || !this.on) return;
      if (s === 'background') { this.locked = true; this.covered = true; }
      else if (s === 'inactive') this.covered = true;
      else if (s === 'active') this.covered = false;
      this.onChange();
    });
  }

  /** Asks the phone to confirm it's the owner. @returns {Promise<string>} '' when confirmed, or a message */
  async check(promptMessage) {
    this.busy = true;
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Cancel' });
      if (r.success) return '';
      if (r.error === 'not_enrolled' || r.error === 'passcode_not_set') return 'Set up a screen lock (passcode, fingerprint or Face ID) on your phone first.';
      if (r.error === 'user_cancel' || r.error === 'system_cancel' || r.error === 'app_cancel') return 'Cancelled.';
      return 'That didn\'t work. Try again.';
    } finally { this.busy = false; }
  }

  async unlock() {
    const err = await this.check('Unlock Menstrual Manager');
    if (!err) { this.locked = false; this.covered = false; this.onChange(); }
    return err;
  }

  /** Turns the lock on (after confirming it works on this phone) or off. Returns '' or a message. */
  async set(on) {
    const err = await this.check(on ? 'Turn on app lock' : 'Turn off app lock');
    if (err) return err;
    this.on = on;
    if (on) this.storage.setItem(KEY, 'on'); else this.storage.removeItem(KEY);
    this.onChange();
    return '';
  }
}

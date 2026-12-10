/* Where the beta server is.
   - For a real server, add "extra": { "apiUrl": "https://menstrual-manager.example.com" } to app.json.
   - Otherwise, during development, the phone uses the computer that runs `npx expo start`, on the
     port `npm start` uses (5173). The phone and computer must be on the same Wi-Fi, and Windows may
     ask to let Node through the firewall. "localhost" wouldn't work: on a phone it means the phone. */
import Constants from 'expo-constants';
import { NativeModules } from 'react-native';

export const SERVER_PORT = 5173;

/** The computer running `npx expo start`, as the phone sees it. Expo puts its address in a few
    places, and which ones are filled in varies by Expo Go version, so each is tried in turn; the
    last is the address this app's own code was loaded from, which is right whenever the app runs. */
function devHost() {
  const places = [
    Constants.expoConfig && Constants.expoConfig.hostUri,          // "192.168.1.20:8081"
    Constants.expoGoConfig && Constants.expoGoConfig.debuggerHost,  // "192.168.1.20:8081"
    Constants.linkingUri,                                           // "exp://192.168.1.20:8081/--/"
    NativeModules.SourceCode && NativeModules.SourceCode.scriptURL  // "http://192.168.1.20:8081/index.bundle?..."
  ];
  for (const p of places) {
    const m = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/:?#\s]+)/i.exec(String(p || ''));
    if (m && m[1] && m[1] !== 'localhost' && m[1] !== '127.0.0.1') return m[1];
  }
  return 'localhost';
}

export function apiBase() {
  // A real server's address, only when app.json gives one as text (Expo Go can hand back an empty
  // setting as an object, which must not be mistaken for an address).
  const extra = (Constants.expoConfig && Constants.expoConfig.extra) || {};
  const url = typeof extra.apiUrl === 'string' ? extra.apiUrl.trim() : '';
  if (/^https?:\/\//i.test(url)) return url.replace(/\/$/, '') + '/api';
  return 'http://' + devHost() + ':' + SERVER_PORT + '/api';
}

/** fetch that keeps the sign-in cookie. The website relies on same-origin cookies; an app talks to
    another address, so it has to ask for cookies to be sent explicitly. */
export function appFetch(url, init) { return fetch(url, Object.assign({}, init, { credentials: 'include' })); }

/** PBKDF2 rounds for passwords of accounts kept on this phone only (the server uses 600,000 for beta
    accounts). In Expo Go, PBKDF2 runs as plain JavaScript, where 600,000 rounds take far too long.
    The hash is stored inside the encrypted storage (secureStorage.js), whose key never leaves the
    phone, so reaching the hash already means reaching the data. Stored hashes record their rounds:
    with native crypto (a development build), remove this and they move back up to 600,000 at each
    person's next sign-in. */
export const PHONE_HASH_ROUNDS = 50000;

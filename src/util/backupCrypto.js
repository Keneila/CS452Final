/* Saved copies of your data, encrypted with a passphrase. Uses the platform's Web Crypto (the browser
   and Node have it; the phone app fills in the same calls with its native AES, see
   mobile/ui/core/polyfills.js).

   The file is still a small JSON text file, but the data in it is unreadable without the passphrase:
     {
       "app": "Menstrual Manager", "kind": "encrypted-copy", "format": 1,
       "kdf":    { "name": "PBKDF2-SHA-256", "rounds": 200000, "salt": base64 },
       "cipher": { "name": "AES-256-GCM", "iv": base64 },
       "data":   base64 of the encrypted export (with GCM's tag, so any change is detected)
     }
   The key comes from the passphrase with PBKDF2. 200,000 rounds, recorded in the file: enough to slow
   guessing a lot, and still only a few seconds on a phone, where PBKDF2 runs as plain JavaScript. */
import { COMMON_PASSWORDS } from './passwords.js';

export const COPY_KIND = 'encrypted-copy';
export const COPY_ROUNDS = 200000;
export const MIN_PASSPHRASE = 10;
const AAD = 'menstrual-manager-encrypted-copy-v1'; // the file type is part of what's checked

/** Why a passphrase can't be used, or ''. */
export function passphraseProblem(p, again) {
  const s = String(p || '');
  if (s.length < MIN_PASSPHRASE) return 'Use at least ' + MIN_PASSPHRASE + ' characters. A short sentence works well.';
  if (s.length > 200) return 'Use at most 200 characters.';
  if (COMMON_PASSWORDS.has(s.toLowerCase())) return 'That passphrase is too easy to guess.';
  if (again !== undefined && again !== s) return 'The two passphrases don\'t match.';
  return '';
}

// ---------- base64 (btoa and atob aren't everywhere) ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return out;
}
export function fromBase64(s) {
  const clean = String(s || '').replace(/[^A-Za-z0-9+/]/g, ''), out = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2]) & 63) << 6) | (B64.indexOf(clean[i + 3]) & 63);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

const utf8 = (s) => new TextEncoder().encode(s);
function fromUtf8(b) {
  if (typeof TextDecoder === 'function') return new TextDecoder().decode(b);
  return decodeURIComponent(Array.from(b, (x) => '%' + x.toString(16).padStart(2, '0')).join(''));
}

function subtle() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) throw new Error('Encryption needs a secure page (https:// or http://localhost).');
  return c.subtle;
}

async function keyFor(passphrase, salt, rounds) {
  const s = subtle();
  const base = await s.importKey('raw', utf8(passphrase), 'PBKDF2', false, ['deriveBits']);
  const bits = await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, 256);
  return s.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Encrypts an export (DataService.exportData) into the text of a saved copy. */
export async function encryptCopy(data, passphrase) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(passphrase, salt, COPY_ROUNDS);
  const sealed = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: utf8(AAD) }, key, utf8(JSON.stringify(data))));
  return JSON.stringify({
    app: 'Menstrual Manager', kind: COPY_KIND, format: 1,
    kdf: { name: 'PBKDF2-SHA-256', rounds: COPY_ROUNDS, salt: toBase64(salt) },
    cipher: { name: 'AES-256-GCM', iv: toBase64(iv) },
    data: toBase64(sealed)
  }, null, 1);
}

/** What a saved file is: { kind: 'encrypted', file } | { kind: 'plain', data } | { kind: 'unknown' } */
export function readCopyFile(text) {
  let x;
  try { x = JSON.parse(text); } catch (e) { return { kind: 'unknown' }; }
  if (!x || typeof x !== 'object' || x.app !== 'Menstrual Manager') return { kind: 'unknown' };
  if (x.kind === COPY_KIND) {
    const ok = x.format === 1 && x.kdf && Number.isInteger(x.kdf.rounds) && x.kdf.rounds >= 10000 && x.kdf.rounds <= 2000000 && typeof x.kdf.salt === 'string' && x.cipher && typeof x.cipher.iv === 'string' && typeof x.data === 'string';
    return ok ? { kind: 'encrypted', file: x } : { kind: 'unknown' };
  }
  return { kind: 'plain', data: x };
}

/** Opens an encrypted copy. @returns {Promise<object|null>} the export, or null for a wrong passphrase or a changed file */
export async function decryptCopy(file, passphrase) {
  try {
    const key = await keyFor(passphrase, fromBase64(file.kdf.salt), file.kdf.rounds);
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(file.cipher.iv), additionalData: utf8(AAD) }, key, fromBase64(file.data));
    return JSON.parse(fromUtf8(new Uint8Array(plain)));
  } catch (e) {
    return null;
  }
}

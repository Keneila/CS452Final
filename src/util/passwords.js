/* Salted password hashing with the built-in Web Crypto (PBKDF2-SHA-256), plus the rules for new
   passwords. Web Crypto works in Node and on secure pages (https:// or http://localhost).

   Stored hashes look like "pbkdf2$600000$<hex>", so the number of rounds can go up later without
   locking anyone out: older hashes still verify, and needsRehash() says when to store a new one
   (done at the next successful sign-in). Hashes from before this format (plain hex) used 100000. */

export const ITERATIONS = 600000;   // OWASP's recommendation for PBKDF2-HMAC-SHA256
const LEGACY_ITERATIONS = 100000;

// Rounds for new hashes. The server and website always use ITERATIONS. The phone app lowers it for
// accounts kept on the phone only (see mobile/ui/core/config.js): there the hash is stored inside
// encrypted storage whose key never leaves the phone, and PBKDF2 runs as plain JavaScript, which is slow.
let rounds = ITERATIONS;
/** Sets the rounds used for new hashes (and the target needsRehash() moves stored hashes to). */
export function setHashRounds(n) {
  if (!(Number.isInteger(n) && n >= 10000)) throw new Error('Use at least 10,000 rounds.');
  rounds = n;
}
export function hashRounds() { return rounds; }
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 200;

// A few of the most used passwords; anything here is refused for new accounts.
export const COMMON_PASSWORDS = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', '87654321', 'qwertyui', 'qwerty123',
  'iloveyou', 'abcd1234', 'abc12345', '11111111', '00000000', 'letmein1', 'welcome1', 'sunshine', 'princess', 'football', 'baseball',
  'starwars', 'trustno1', 'superman', 'whatever', 'passw0rd', 'p@ssw0rd', 'asdfghjk', 'zxcvbnm1', 'admin123', 'changeme']);

/** Why a new password isn't allowed, or '' when it's fine. */
export function passwordProblem(password, username) {
  const p = String(password || '');
  if (p.length < MIN_PASSWORD) return 'Your password needs at least ' + MIN_PASSWORD + ' characters.';
  if (p.length > MAX_PASSWORD) return 'Your password can be at most ' + MAX_PASSWORD + ' characters.';
  if (username && p.trim().toLowerCase() === String(username).trim().toLowerCase()) return 'Your password can\'t be the same as your username.';
  if (COMMON_PASSWORDS.has(p.toLowerCase())) return 'That password is one of the most common ones. Choose something harder to guess.';
  return '';
}

function toHex(buf) { return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join(''); }
function fromHex(hex) { const out = new Uint8Array(hex.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16); return out; }

function subtle() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) throw new Error('Password hashing needs a secure page (https:// or http://localhost).');
  return c.subtle;
}

async function derive(password, saltBytes, iterations) {
  const s = subtle();
  const key = await s.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations }, key, 256);
  return toHex(bits);
}

/** "pbkdf2$600000$abc..." -> { iterations, hex }. Plain hex is an older hash. */
function parse(hash) {
  const m = /^pbkdf2\$(\d+)\$([0-9a-f]+)$/.exec(hash);
  return m ? { iterations: Number(m[1]), hex: m[2] } : { iterations: LEGACY_ITERATIONS, hex: hash };
}

/** Compares without stopping at the first difference, so timing doesn't hint how close a guess was. */
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Returns { hash, salt } (strings) for storing. */
export async function hashPassword(password) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { hash: 'pbkdf2$' + rounds + '$' + (await derive(password, salt, rounds)), salt: toHex(salt) };
}

export async function verifyPassword(password, hash, salt) {
  if (!hash || !salt) return false;
  const h = parse(hash);
  return sameText(await derive(password, fromHex(salt), h.iterations), h.hex);
}

/** True when a stored hash uses a different number of rounds than new ones, so a new hash should be
    stored after the next sign-in. On the server that only ever raises them; on the phone it also
    moves hashes to the phone's setting, and back up to ITERATIONS if that setting is removed. */
export function needsRehash(hash) { return !!hash && parse(hash).iterations !== rounds; }

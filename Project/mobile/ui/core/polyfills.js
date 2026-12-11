/* The shared password and saved-copy code (../src/util/passwords.js, backupCrypto.js) uses the
   browser's Web Crypto: crypto.getRandomValues, and crypto.subtle for PBKDF2-SHA-256 and AES-256-GCM.
   React Native doesn't have them, so this fills in exactly those pieces:
     - random bytes from the phone's secure generator (expo-crypto)
     - PBKDF2 from @noble/hashes (audited, pure JavaScript; runs in Expo Go)
     - AES-GCM from the phone's native crypto (expo-crypto), in Web Crypto's format (ciphertext + tag)
   Only what that code calls is supported; anything else throws, so a mistake is loud. */
import { getRandomValues, AESEncryptionKey, AESSealedData, aesEncryptAsync, aesDecryptAsync } from 'expo-crypto';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

const c = globalThis.crypto || (globalThis.crypto = {});
const name = (alg) => (typeof alg === 'string' ? alg : alg && alg.name);
const bytes = (v) => (v instanceof Uint8Array ? v : new Uint8Array(v.buffer ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v));

if (typeof c.getRandomValues !== 'function') c.getRandomValues = (arr) => getRandomValues(arr);

if (!c.subtle) {
  c.subtle = {
    async importKey(format, keyData, algorithm) {
      if (format === 'raw' && name(algorithm) === 'PBKDF2') return { pbkdf2: bytes(keyData) };
      if (format === 'raw' && name(algorithm) === 'AES-GCM') return { aes: await AESEncryptionKey.import(bytes(keyData)) };
      throw new Error('Only raw PBKDF2 and AES-GCM keys are supported here.');
    },
    async encrypt(params, key, data) {
      if (name(params) !== 'AES-GCM' || !key || !key.aes) throw new Error('Only AES-GCM is supported here.');
      const sealed = await aesEncryptAsync(bytes(data), key.aes, { nonce: { bytes: bytes(params.iv) }, additionalData: params.additionalData ? bytes(params.additionalData) : undefined });
      const out = await sealed.ciphertext({ includeTag: true });
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
    },
    async decrypt(params, key, data) {
      if (name(params) !== 'AES-GCM' || !key || !key.aes) throw new Error('Only AES-GCM is supported here.');
      const sealed = AESSealedData.fromParts(bytes(params.iv), bytes(data), 16);
      const out = await aesDecryptAsync(sealed, key.aes, { additionalData: params.additionalData ? bytes(params.additionalData) : undefined });
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
    },
    async deriveBits(params, key, length) {
      if (name(params) !== 'PBKDF2' || name(params.hash) !== 'SHA-256' || !key || !key.pbkdf2) throw new Error('Only PBKDF2-SHA-256 is supported here.');
      // asyncTick: hand control back to the app every few milliseconds, so the screen stays responsive.
      const out = await pbkdf2Async(sha256, key.pbkdf2, bytes(params.salt), { c: params.iterations, dkLen: length / 8, asyncTick: 16 });
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
    }
  };
}

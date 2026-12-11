/* Encrypted storage on the phone, shaped like the browser's localStorage (getItem / setItem /
   removeItem), so the shared DAOs (LocalStore, SyncedDAOFactory, HybridDAOFactory) use it unchanged.

   - Values are encrypted with AES-256-GCM (expo-crypto) and kept in the app's private SQLite
     key-value store (expo-sqlite/kv-store), which other apps can't read.
   - The key is made on the phone the first time and kept in the iOS Keychain / Android Keystore
     (expo-secure-store) as "this device only": it is never backed up or moved to another phone.
     So even if the app's files were copied off the phone or restored from a backup elsewhere,
     they couldn't be read. Data that can't be decrypted (e.g. after a restore) is removed.
   - Reads come from memory, decrypted once at start. Writes update memory right away and are
     encrypted and saved in the background, in order; flush() waits for them (the app calls it
     when it goes to the background). */
import KV from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';
import { AESEncryptionKey, AESSealedData, aesEncryptAsync, aesDecryptAsync } from 'expo-crypto';

const KEY_NAME = 'mm-data-key-v1';
const PREFIX = 'mm:';
const KEY_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

function toHex(b) { let s = ''; for (let i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
function fromHex(h) { const out = new Uint8Array(h.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16); return out; }
const encode = (s) => new TextEncoder().encode(s);
function decode(b) {
  if (typeof TextDecoder === 'function') return new TextDecoder().decode(b);
  let out = '', i = 0; // UTF-8 by hand, for engines without TextDecoder
  while (i < b.length) {
    const c = b[i++];
    let cp = c < 0x80 ? c : c < 0xe0 ? ((c & 0x1f) << 6) | (b[i++] & 0x3f) : c < 0xf0 ? ((c & 0x0f) << 12) | ((b[i++] & 0x3f) << 6) | (b[i++] & 0x3f)
      : ((c & 0x07) << 18) | ((b[i++] & 0x3f) << 12) | ((b[i++] & 0x3f) << 6) | (b[i++] & 0x3f);
    out += String.fromCodePoint(cp);
  }
  return out;
}

export class EncryptedDeviceStorage {
  /** Loads the key (making one the first time) and decrypts everything into memory. */
  static async open() {
    let hex = SecureStore.getItem(KEY_NAME, KEY_OPTIONS), key;
    if (hex) key = await AESEncryptionKey.import(hex, 'hex');
    else {
      key = await AESEncryptionKey.generate(256);
      SecureStore.setItem(KEY_NAME, await key.encoded('hex'), KEY_OPTIONS);
    }
    const s = new EncryptedDeviceStorage(key);
    for (const k of KV.getAllKeysSync()) {
      if (k.indexOf(PREFIX) !== 0) continue;
      try {
        const sealed = AESSealedData.fromCombined(fromHex(KV.getItemSync(k) || ''));
        s.mem.set(k.slice(PREFIX.length), decode(await aesDecryptAsync(sealed, key)));
      } catch (e) {
        console.warn('Removing stored data that this phone can\'t decrypt:', k);
        KV.removeItemSync(k);
      }
    }
    return s;
  }

  constructor(key) {
    this.key = key;
    this.mem = new Map();
    this.dirty = new Set();
    this.writing = null;
  }

  getItem(k) { return this.mem.has(k) ? this.mem.get(k) : null; }
  setItem(k, v) { this.mem.set(k, String(v)); this.dirty.add(k); this.schedule(); }
  removeItem(k) { this.mem.delete(k); this.dirty.add(k); this.schedule(); }

  schedule() {
    if (this.writing) return;
    this.writing = this.writeDirty()
      .catch((e) => console.error('Could not save data on this phone:', e))
      .finally(() => { this.writing = null; if (this.dirty.size) this.schedule(); });
  }

  async writeDirty() {
    while (this.dirty.size) {
      const k = this.dirty.values().next().value;
      this.dirty.delete(k);
      if (!this.mem.has(k)) { KV.removeItemSync(PREFIX + k); continue; }
      const sealed = await aesEncryptAsync(encode(this.mem.get(k)), this.key);
      KV.setItemSync(PREFIX + k, toHex(await sealed.combined('bytes')));
    }
  }

  /** Waits until everything changed so far is saved. */
  async flush() { while (this.writing) await this.writing; }
}

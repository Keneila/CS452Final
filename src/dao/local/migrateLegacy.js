/* One-time move from the first prototype's storage ('cycle-proto-v2'), where each account held
   its own logs and a plain-text password, into the table-like v3 layout with hashed passwords.
   The old entry is deleted afterward so plain-text passwords don't linger. */
import { hashPassword } from '../../util/passwords.js';
import { usernameFromName } from '../../util/usernames.js';
import { STORE_KEY, blankData } from './LocalStore.js';

export const LEGACY_KEY = 'cycle-proto-v2';

/** @param {Storage} storage  @returns {Promise<boolean>} true if anything was migrated */
export async function migrateLegacy(storage) {
  if (!storage) return false;
  let old;
  try {
    if (storage.getItem(STORE_KEY)) return false;
    const raw = storage.getItem(LEGACY_KEY);
    if (!raw) return false;
    old = JSON.parse(raw);
  } catch (e) { return false; }
  if (!old || !old.accounts) return false;

  const d = blankData();
  for (const id of Object.keys(old.accounts)) {
    const a = old.accounts[id];
    const pw = await hashPassword(a.pw || '');
    d.accounts[id] = { id, type: a.type, name: a.name, passwordHash: pw.hash, passwordSalt: pw.salt, created: a.created || null, inviteCode: a.inviteCode || null, viewing: a.viewing || null };
    d.profiles[id] = a.profile || {};
    d.checkins[id] = a.logs || {};
    d.habits[id] = a.habits || {};
    d.reminders[id] = a.reminders || {};
    d.foodPrefs[id] = a.foodCats || {};
  }
  d.links = (old.links || []).map((l) => {
    const out = { owner: l.owner, supporter: l.supporter, rel: l.rel || 'Other', status: l.status, at: l.at, seen: l.seen !== false };
    if (l.answered) out.answered = l.answered;
    return out;
  });
  d.session = old.session && d.accounts[old.session] ? old.session : null;
  addMissingUsernames(d);

  storage.setItem(STORE_KEY, JSON.stringify(d));
  storage.removeItem(LEGACY_KEY);
  return true;
}

/** Accounts saved before usernames existed get one made from their name ("Jane Doe" -> jane.doe).
    @returns {boolean} true if any were added */
export function addMissingUsernames(d) {
  const all = Object.values(d.accounts), taken = (u) => all.some((a) => a.username === u);
  let changed = false;
  all.forEach((a) => { if (!a.username) { a.username = usernameFromName(a.name, taken); changed = true; } });
  return changed;
}

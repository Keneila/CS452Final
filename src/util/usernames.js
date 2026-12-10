/* Usernames: what people sign in with. Stored lowercase; the display name is separate. */

export const USERNAME_RULE = '3 to 30 characters: letters, numbers, dots, dashes or underscores';

export function normalizeUsername(u) { return String(u || '').trim().toLowerCase(); }

/** '' when the username is allowed (already normalized), otherwise what's wrong with it. */
export function usernameFormatProblem(u) {
  return /^[a-z0-9._-]{3,30}$/.test(u) ? '' : 'Usernames need ' + USERNAME_RULE + '.';
}

/** A username made from a display name, for accounts saved before usernames existed. */
export function usernameFromName(name, taken) {
  let base = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 26);
  if (base.length < 3) base = (base + 'user').slice(0, 26);
  let u = base, n = 2;
  while (taken(u)) u = base + n++;
  return u;
}

/* Limits on wrong passwords, so nobody can try thousands of guesses. Counts failures per key
   (a username, an account, or a network address) within a time window; once a key reaches its
   limit, tries are refused until the window ends. A successful sign-in clears its username.

   Kept in memory: it resets when the server restarts, and each server process counts on its own.
   That's fine for one server; with several, move the counts to the database or Redis. */

export const LIMITS = {
  windowMinutes: 15,
  perUsername: 5,    // wrong passwords for one username (or one account, when deleting it)
  perAddress: 30     // wrong passwords from one network address, across all usernames
};

export class FailureLimiter {
  /** @param {{windowMinutes?: number, now?: () => number}} [options] tests pass a fake clock */
  constructor(options = {}) {
    this.windowMs = (options.windowMinutes || LIMITS.windowMinutes) * 60 * 1000;
    this.now = options.now || Date.now;
    this.failures = new Map(); // key -> { count, since }
  }

  _entry(key) {
    const e = this.failures.get(key);
    if (e && this.now() - e.since >= this.windowMs) { this.failures.delete(key); return null; }
    return e || null;
  }

  /** Seconds until tries are allowed again for any of these [key, limit] pairs, or 0 if allowed. */
  waitSeconds(pairs) {
    let wait = 0;
    for (const [key, limit] of pairs) {
      const e = this._entry(key);
      if (e && e.count >= limit) wait = Math.max(wait, Math.ceil((e.since + this.windowMs - this.now()) / 1000));
    }
    return wait;
  }

  fail(keys) {
    for (const key of keys) {
      const e = this._entry(key);
      if (e) e.count++; else this.failures.set(key, { count: 1, since: this.now() });
    }
    if (this.failures.size > 10000) this._sweep();
  }

  clear(key) { this.failures.delete(key); }

  _sweep() { for (const key of [...this.failures.keys()]) this._entry(key); }
}

/** The message for a refused try. */
export function tooManyMessage(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return 'Too many wrong passwords. Wait ' + minutes + ' minute' + (minutes === 1 ? '' : 's') + ' and try again.';
}

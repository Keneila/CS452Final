/* Calls the server's JSON API (server/app.js). The sign-in cookie goes along automatically,
   because the page and the API share one origin. */

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export class Http {
  /** @param {string} [base] API root; tests pass a full URL  @param {Function} [fetchFn] */
  constructor(base = '/api', fetchFn, timeoutMs = 15000) { this.base = base; this.fetchFn = fetchFn || ((...a) => globalThis.fetch(...a)); this.cookie = null; this.timeoutMs = timeoutMs; }

  async request(method, path, body) {
    const init = { method, headers: {}, credentials: 'same-origin' };
    if (method !== 'GET') { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body === undefined ? {} : body); }
    if (this.cookie) init.headers.Cookie = this.cookie; // Node tests only: browsers handle cookies themselves
    // A bad connection can leave a request hanging; give up so the app can work offline instead.
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl && setTimeout(() => ctl.abort(), this.timeoutMs);
    if (ctl) init.signal = ctl.signal;
    let res;
    try { res = await this.fetchFn(this.base + path, init); } catch (e) { throw new ApiError(0, 'Could not reach the server (' + this.base + path + '). Is `npm start` running?'); } finally { if (timer) clearTimeout(timer); }
    const setCookie = res.headers && res.headers.get && res.headers.get('set-cookie');
    if (setCookie && typeof window === 'undefined') this.cookie = setCookie.split(';')[0];
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, (data && data.error) || 'Server error ' + res.status + ' for ' + path);
    return data;
  }

  get(path) { return this.request('GET', path); }
  /** GET that returns null instead of throwing when the server says 404. */
  async getOrNull(path) {
    try { return await this.get(path); } catch (e) { if (e.status === 404) return null; throw e; }
  }
  post(path, body) { return this.request('POST', path, body); }
  put(path, body) { return this.request('PUT', path, body); }
  patch(path, body) { return this.request('PATCH', path, body); }
  delete(path, body) { return this.request('DELETE', path, body); }
}

export const seg = (s) => encodeURIComponent(String(s));

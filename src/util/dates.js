/* Date helpers. Days are local "YYYY-MM-DD" strings (called "keys" throughout the app). */

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function pad(n) { return (n < 10 ? '0' : '') + n; }
export function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function ymd(k) { const p = k.split('-'); return [+p[0], +p[1] - 1, +p[2]]; }
export function parse(k) { const a = ymd(k); return new Date(a[0], a[1], a[2]); }
export function today() { return keyOf(new Date()); }
export function add(k, n) { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); }
/** Whole days from b to a (positive when a is later). */
export function diff(a, b) { const x = ymd(a), y = ymd(b); return Math.round((Date.UTC(x[0], x[1], x[2]) - Date.UTC(y[0], y[1], y[2])) / 864e5); }
export function fmt(k, long) { const d = parse(k); return (long ? DL : DS)[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate(); }
export function relName(k) { const n = diff(k, today()); return n === 0 ? 'Today' : n === -1 ? 'Yesterday' : n === 1 ? 'Tomorrow' : DL[parse(k).getDay()]; }
export function relShort(k) { const n = diff(k, today()); return n === 0 ? 'today' : n === -1 ? 'yesterday' : fmt(k); }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
/** Hours as "7 hrs 30 min". */
export function hrs(v) { v = +v; const hh = Math.floor(v), mm = Math.round((v - hh) * 60); return (hh ? hh + ' hr' + (hh === 1 ? '' : 's') : '') + (mm ? (hh ? ' ' : '') + mm + ' min' : '') || '0 hrs'; }

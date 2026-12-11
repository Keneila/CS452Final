/* Small helpers for people's names. */

export function firstName(a) { return ((a && a.name) || '').trim().split(/\s+/)[0] || 'They'; }

export function initials(n) {
  const p = (n || '').trim().split(/\s+/);
  return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase() || '?';
}

/* Shared building blocks for every screen: escaping, icons, chips, navigation and small cards.
   Views only turn data into HTML. They never load or save anything. */
import { relShort } from '../util/dates.js';
import { firstName } from '../util/names.js';

export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
/** Stroke icon. color may be a theme variable ('var(--pri)'); omit it to use the text color. */
export function svg(inner, size, color, w) { return '<svg aria-hidden="true" width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor"' + (color && color !== 'currentColor' ? ' style="color:' + color + '"' : '') + ' stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'; }
export const I = {
  sun: '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"></path><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"></path>',
  cloud: '<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 1 0 6 19z"></path>',
  user: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4 4-6 8-6s8 2 8 6"></path>',
  right: '<path d="M9 6l6 6-6 6"></path>', left: '<path d="M15 6l-6 6 6 6"></path>', down: '<path d="M6 9l6 6 6-6"></path>',
  plus: '<path d="M12 5v14M5 12h14"></path>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>', close: '<path d="M6 6l12 12M18 6L6 18"></path>',
  info: '<circle cx="12" cy="12" r="9"></circle><path d="M12 8v5M12 16.5v.5"></path>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"></path>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"></path>',
  swap: '<path d="M17 3l4 4-4 4"></path><path d="M3 11V9a2 2 0 0 1 2-2h16"></path><path d="M7 21l-4-4 4-4"></path><path d="M21 13v2a2 2 0 0 1-2 2H3"></path>',
  clip: '<rect x="4" y="4" width="16" height="17" rx="2"></rect><path d="M9 2.5v3M15 2.5v3M9 12h6M9 16h4"></path>',
  food: '<path d="M12 7c-3-3-8-1-8 4 0 5 4 10 8 10s8-5 8-10c0-5-5-7-8-4z"></path><path d="M12 7c0-2 1-4 3-4"></path>',
  run: '<circle cx="13" cy="4" r="2"></circle><path d="M7 21l3-6 3 2v5M10 15l1-6 4 3 3 1M11 9l-4 2-1 3"></path>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"></path>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"></path>',
  face: '<circle cx="12" cy="12" r="9"></circle><path d="M8.5 14.5s1.3 1.5 3.5 1.5 3.5-1.5 3.5-1.5M9 9.5h.01M15 9.5h.01"></path>',
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"></path>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path>',
  people: '<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5"></path><circle cx="17" cy="9" r="2.8"></circle><path d="M17 14.5c2.6 0 4.5 1.6 4.5 4.5"></path>'
};

export function note(html, icon) { return '<div class="note" role="note">' + svg(icon || I.info, 18, 'var(--pri)', 2) + '<p>' + html + '</p></div>'; }
export const AI_NOTE = '<strong>AI can make mistakes.</strong> These are estimates from cycle research and logged data, not medical advice. Talk to a doctor about any health concerns.';
export function chip(on, act, attrs, text, cls) { return '<button type="button" class="' + (cls || 'chip') + (on ? ' on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" data-act="' + act + '" ' + (attrs || '') + '>' + text + '</button>'; }
export function dv(v) { return 'data-v="' + esc(v) + '"'; }

export function nav(active) {
  const items = [['today', 'Today', I.sun], ['calendar', 'Calendar', I.cal], ['library', 'Library', I.book], ['insights', 'Insights', I.spark], ['profile', 'Profile', I.user]];
  return '<nav class="nav" aria-label="Main">' + items.map((it) => { const on = it[0] === active; return '<a href="#/' + it[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + svg(it[2], 22, 'currentColor', on ? 2 : 1.8) + it[1] + '</a>'; }).join('') + '</nav>';
}

/** A label/value row with a "See more" button that opens a topic. r = { label, value, topic } */
export function seeRow(r) { return '<div class="row"><div class="row-text"><span class="row-label">' + esc(r.label) + '</span><span class="row-value">' + esc(r.value) + '</span></div><button class="see-more" data-act="topic" data-topic="' + esc(r.topic) + '" aria-label="See more about ' + esc(r.label) + '">See more' + svg(I.right, 16, 'var(--pri)', 2) + '</button></div>'; }

/** "Viewing X's cycle" button. p comes from viewingPillModel() in presenter/shared.js (null hides it).
    With more than one connected account, tapping it moves to the next one. */
export function viewingPill(p) {
  if (!p) return '';
  const who = p.own ? 'your cycle' : esc(p.name) + '\'s cycle';
  const label = 'Viewing ' + who + (p.rel && p.rel !== 'Other' ? ' <span class="viewing-rel">· as their ' + esc(p.rel.toLowerCase()) + '</span>' : '');
  if (p.count < 2) return '<span class="viewing">' + svg(I.people, 16, 'var(--plum)', 2) + label + '</span>';
  return '<button type="button" class="viewing viewing-btn" data-act="cycleView" aria-label="Viewing ' + esc(p.own ? 'your cycle' : p.name + '\'s cycle') + '. Switch to ' + esc(p.nextName) + '">' + svg(I.people, 16, 'var(--plum)', 2) + '<span>' + label + '</span><span class="viewing-next">' + (p.index + 1) + '/' + p.count + svg(I.swap, 15, 'var(--pri)', 2.2) + '</span></button>';
}

export const CONNECT_STEPS = ['Ask them to open <b>Profile</b> in their app and tap <b>Create an invite code</b> under Close relationships.', 'Enter the 6-character code they share with you and choose how you know them.', 'They get your request on their Today screen and in Profile, and choose whether to approve it.', 'Once approved, you\'ll see their estimated calendar, forecast and tips picked for your relationship. You never see their check-ins.'];
export const INVITE_STEPS = ['Create an invite code below.', 'Share it with the person (text it or tell them in person).', 'They enter it in their app and choose how they know you.', 'You approve or decline each request. You can remove anyone later.'];
export function stepList(list) { return '<ol class="steps">' + list.map((t, i) => '<li><span class="step-n" aria-hidden="true">' + (i + 1) + '</span><span>' + t + '</span></li>').join('') + '</ol>'; }

/** Shows a supporter where a request stands: sent, then approved, declined or still waiting.
    It deliberately doesn't reveal whether the other person has looked at the request.
    l = a link from LinkService.forSupporter (has ownerName). */
export function reqTracker(l) {
  const nm = esc(firstName({ name: l.ownerName })), st = l.status;
  const stages = [['Request sent', true], [st === 'approved' ? 'Approved' : st === 'declined' ? 'Declined' : 'Waiting for ' + nm + '\'s answer', st !== 'pending']];
  const msg = st === 'approved' ? nm + ' approved your request. You can now see their estimated cycle.' : st === 'declined' ? nm + ' declined your request. You can ask them about it, or send a new request later.' : 'Your request was delivered. It stays here until ' + nm + ' approves or declines it.';
  return '<div class="req req-' + st + '" role="status"><p style="font-weight:700">' + (st === 'approved' ? 'Connected with ' : st === 'declined' ? 'Request declined by ' : 'Request to connect with ') + esc(l.ownerName) + '</p>' +
    '<ol class="track">' + stages.map((x, i) => { const bad = i === 1 && st === 'declined'; return '<li class="' + (x[1] ? (bad ? 'bad' : 'ok') : '') + '"><span class="track-dot" aria-hidden="true">' + (x[1] ? svg(bad ? I.close : I.check, 12, 'var(--on-pri)', 3) : '') + '</span><span>' + x[0] + (x[1] ? '' : ' (not yet)') + '</span></li>'; }).join('') + '</ol>' +
    '<p class="small muted">' + msg + (st === 'pending' ? ' Sent ' + esc(relShort(l.at)) + '.' : '') + '</p>' +
    (st === 'approved' ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-act="reqView" data-id="' + l.owner + '">View ' + nm + '\'s cycle</button><button class="btn btn-ghost btn-sm" data-act="reqAck" data-id="' + l.owner + '">Got it</button></div>' : st === 'declined' ? '<button class="btn btn-ghost btn-sm" style="align-self:flex-start" data-act="linkLeave" data-id="' + l.owner + '">Dismiss</button>' : '<button class="btn-text" style="align-self:flex-start;font-size:14px;min-height:36px;padding-left:0" data-act="linkLeave" data-id="' + l.owner + '">Cancel request</button>') + '</div>';
}

/** Screen shown to a supporter who isn't connected to anyone yet. */
export function noSubject(page, openRequests) {
  const pend = openRequests.some((l) => l.status === 'pending');
  return '<main class="screen" data-scroll="nosub">' + '<div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:12px 8px 0">' + svg(I.people, 48, 'var(--pri)', 1.6) + '<h1 class="h1-sm">' + (pend ? 'Almost there' : 'No one connected yet') + '</h1><p class="sub">' + (pend ? 'Your request is on its way. Once it\'s approved, their estimated cycle shows up here.' : 'Connect with the person you\'re supporting to see their estimated cycle and tips on how to help.') + '</p></div>' +
    openRequests.map(reqTracker).join('') +
    '<section class="card"><h2>How connecting works</h2>' + stepList(CONNECT_STEPS) + '<a class="btn btn-primary" href="#/profile">' + (openRequests.length ? 'Connect with someone else' : 'Enter an invite code') + '</a></section></main>' + nav(page);
}

/** Health articles are written to the person tracking. Reminds supporters who "you" means there. */
export function supporterReadNote(name) {
  if (!name) return '';
  return '<p class="reader-note">' + svg(I.people, 16, 'var(--plum)', 2) + '<span>Written for the person tracking their cycle. Where it says "you," think of ' + esc(name) + '.</span></p>';
}

export function sourceLink(s) { return '<a class="source" href="' + esc(s.url) + '" target="_blank" rel="noopener"><span class="source-text"><span class="source-name">' + esc(s.name) + '</span><span style="font-size:12px;color:var(--muted)">' + esc(s.domain) + ' · opens in a new tab</span></span>' + svg(I.ext, 18, 'var(--pri)', 2) + '</a>'; }

export function sheetFrame(title, sub, body, foot) {
  return '<div class="overlay" data-act="sheetBackdrop"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-title"><div class="sheet-head"><div class="grabber"></div><div class="sheet-title"><div><h2 id="sh-title" style="font-size:21px;font-weight:700;color:var(--plum)">' + title + '</h2><span class="small muted">' + esc(sub) + '</span></div>' +
    '<button class="icon-btn" id="sh-close" data-act="sheetClose" aria-label="Close">' + svg(I.close, 18, 'var(--ink)', 2) + '</button></div></div><div class="sheet-body" data-scroll="sheet">' + body + '</div><div class="sheet-foot">' + foot + '</div></div></div>';
}

export function toastView(text) { return text ? '<div class="toast" role="status">' + esc(text) + '</div>' : ''; }

/** Symptom chips for one connection, in an expandable section that keeps its open state (data-open).
    share = { sees, items: [{ name, on }] }; act is the chip action, id the supporter's account id. */
export function symptomChooser(share, { key, open, name, act, id, intro }) {
  if (!share.sees) return '<p class="small muted">' + esc(name) + ' won\'t get symptom estimates. They aren\'t part of what this relationship sees.</p>';
  const n = share.items.filter((x) => x.on).length;
  return '<details class="how" data-open="' + esc(key) + '"' + (open ? ' open' : '') + '><summary>Symptoms ' + esc(name) + ' may see coming (' + n + ' selected)</summary>' +
    (intro ? '<p class="small muted">' + intro + '</p>' : '') +
    '<div class="chips">' + share.items.map((x) => chip(x.on, act, 'data-id="' + esc(id) + '" ' + dv(x.name), esc(x.name))).join('') + '</div></details>';
}

/* Today: cycle ring, countdown, check-in buttons and "Today at a glance". Built by TodayPresenter. */
import { esc, svg, I, note, AI_NOTE, nav, viewingPill, reqTracker, symptomChooser } from './components.js';

/** Cycle ring. Four clearly different hues (red, teal, gold, indigo) that also differ in lightness,
    with a thin gap between phases so the boundaries read even without color. c = predictor.dayInfo() */
function ring(c) {
  const L = c.L, P = c.P, ov = c.ov;
  const segs = [['var(--ph-period)', 0, P, 'Period'], ['var(--ph-fol)', P, ov - 3, 'Follicular'], ['var(--ph-ov)', ov - 3, ov + 1, 'Ovulation'], ['var(--ph-lut)', ov + 1, L, 'Luteal']];
  const gap = 0.5, stops = [];
  segs.forEach((s) => { const a = s[1] / L * 100, b = s[2] / L * 100; stops.push('var(--bg) ' + a.toFixed(2) + '% ' + (a + gap).toFixed(2) + '%', s[0] + ' ' + (a + gap).toFixed(2) + '% ' + (b - gap).toFixed(2) + '%', 'var(--bg) ' + (b - gap).toFixed(2) + '% ' + b.toFixed(2) + '%'); });
  const grad = 'conic-gradient(' + stops.join(', ') + ')';
  const ang = ((c.day - 0.5) / L * 360).toFixed(1), cur = { Period: 0, Follicular: 1, 'Ovulation window': 2, Luteal: 3 }[c.phase];
  return '<div class="ringwrap" role="img" aria-label="Cycle day ' + c.day + ' of about ' + L + ', ' + c.phase + ' phase"><div class="ring" style="background:' + grad + '"></div>' +
    '<div class="ring-arm" style="transform:rotate(' + ang + 'deg)"><span class="ring-mark"></span></div>' +
    '<div class="ring-hole"><span class="small muted">Cycle day</span><b>' + c.day + '</b><span class="ring-phase"><i class="sw" style="background:' + segs[cur][0] + '"></i>' + esc(c.phase) + '</span></div></div>' +
    '<div class="legend phase-legend" aria-hidden="true">' + segs.map((s, i) => '<span' + (i === cur ? ' class="cur"' : '') + '><i class="sw" style="background:' + s[0] + '"></i>' + s[3] + ' <em>days ' + (s[1] + 1) + (s[2] > s[1] + 1 ? '–' + s[2] : '') + '</em></span>').join('') + '</div>';
}

/** Requests waiting on a cycle tracker. */
function approvalBanner(b, openDetails) {
  const named = b.rel && b.rel !== 'Other';
  return '<div class="banner" role="status"><p style="font-weight:700">' + esc(b.name) + ' wants to connect' + (named ? ' as your ' + esc(b.rel.toLowerCase()) : '') + '</p><p class="small muted">As ' + esc(named ? 'your ' + b.rel.toLowerCase() : 'a close relationship') + ', they\'d see your estimated calendar with a focus on ' + esc(b.focus) + '. They never see your check-ins, habits or calendar.</p>' +
    symptomChooser(b.share, { key: 'req-' + b.supporter, open: openDetails && openDetails['req-' + b.supporter], name: b.name, act: 'approveShareSym', id: b.supporter, intro: 'Choose before approving. You can change this later in Profile.' }) +
    '<div style="display:flex;gap:8px"><button class="btn btn-primary btn-sm" data-act="linkApprove" data-id="' + b.supporter + '">Approve</button><button class="btn btn-ghost btn-sm" data-act="linkDecline" data-id="' + b.supporter + '">Decline</button></div></div>';
}

function checkinButtons(ci) {
  let h = '<button class="checkin-btn' + (ci.log ? ' done' : '') + '" data-act="openCheckin" data-day="' + ci.k + '"><span class="checkin-icon">' + svg(I[ci.icon], 20, 'var(--on-pri)', 2.2) + '</span><span class="checkin-text"><span class="checkin-title">' + ci.title + '</span>' +
    (ci.sub ? '<span class="checkin-sub">' + ci.sub + '</span>' : '') + '</span>' + svg(I.right, 20, 'var(--plum)', 2) + '</button>';
  h += '<button class="habit-btn' + (ci.habDone ? ' done' : '') + '" data-act="openHabits" data-day="' + ci.habDay + '"><span class="hb-icon">' + svg(ci.habDone ? I.check : I.clip, 18, ci.habDone ? 'var(--on-pri)' : 'var(--pri)', 2.2) + '</span><span class="hb-text"><span class="hb-title">Daily Habits Check-in</span>' +
    (ci.habDone ? '<span class="hb-sub">Done for ' + ci.habWhen + ' · tap to edit</span>' : '') + '</span>' + svg(I.right, 20, 'var(--plum)', 2) + '</button>';
  if (ci.loggedSummary) h += '<section class="card"><p class="eyebrow">WHAT YOU LOGGED</p><p style="font-size:15px">' + esc(ci.loggedSummary) + '</p></section>';
  return h;
}

function glance(g) {
  return '<section class="glance"><div class="glance-head"><h2>' + esc(g.title) + '</h2><span class="tag tag-sand">AI ESTIMATE</span></div>' +
    (g.focusLine ? '<p class="small muted" style="margin:-6px 0 10px">' + esc(g.focusLine) + '</p>' : '') +
    g.rows.map((r) => '<div class="g-row"><button type="button" class="g-btn" data-act="gToggle" data-k="' + r.key + '" aria-expanded="' + r.open + '" aria-controls="gx-' + r.key + '"><span class="g-icon">' + svg(I[r.icon], 22, 'var(--pri)') + '</span><span><span class="g-label">' + esc(r.label) + '</span><span class="g-value">' + esc(r.value) + '</span>' + (r.note ? '<span class="g-note">' + esc(r.note) + '</span>' : '') + '</span>' +
      '<span class="g-more">' + (r.open ? 'Less' : 'Why') + svg(I.down, 16, 'var(--pri-d)', 2.2) + '</span></button>' +
      (r.open ? '<div class="g-extra" id="gx-' + r.key + '">' + esc(r.extra) + '<br><a href="#/library/' + r.link[0] + '">Read more about ' + esc(r.link[1]) + '</a>' + '</div>' : '') + '</div>').join('') + '</section>';
}

/** A health-check change: one card, "See health check" or "Not now". f = { key, title, text } */
function flagCard(f) {
  return '<section class="card flag-card" aria-labelledby="flag-h"><div class="flag-top"><span class="flag-ic" aria-hidden="true">' + svg('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v6M12 16.5v.5"></path>', 18, 'currentColor', 2.2) + '</span>' +
    '<div><span class="flag-kicker">Worth a look</span><h2 id="flag-h">' + esc(f.title) + '</h2></div></div><p>' + esc(f.text) + '</p>' +
    '<div class="flag-btns"><button type="button" class="btn btn-primary btn-sm" data-act="flagSee">See health check</button><button type="button" class="btn btn-outline btn-sm" data-act="flagNotNow" data-key="' + esc(f.key) + '">Not now</button></div></section>';
}

/**
 * vm = {
 *   k, n, dayName, dayLong, pill, approvals: [{ supporter, name, rel, focus, share }], openDetails, openRequests,
 *   paused: { own, meno, name } | null,
 *   cycle: { info, countdown, phaseArticle: { id, name }, uncertainWho } | null,
 *   checkin: { k, log, icon, title, sub, habDay, habDone, habWhen, loggedSummary } | null,
 *   glance: { title, focusLine, rows: [{ key, icon, label, value, note, open, extra, link }] } | null,
 *   fab: floating "Log pain" button HTML, or '' when the hourly pain tracker isn't offered today
 * }
 */
export function TodayView(vm) {
  let h = '<div class="daynav"><button class="icon-btn" data-act="dayPrev" aria-label="Previous day"' + (vm.n <= -7 ? ' disabled' : '') + '>' + svg(I.left, 20, 'var(--ink)', 2) + '</button>' +
    '<div class="daynav-mid"><h1>' + vm.dayName + '</h1><span class="small muted">' + vm.dayLong + '</span></div>' +
    '<button class="icon-btn" data-act="dayNext" aria-label="Next day"' + (vm.n >= 7 ? ' disabled' : '') + '>' + svg(I.right, 20, 'var(--ink)', 2) + '</button></div>' +
    (vm.n !== 0 ? '<button class="btn-text" style="align-self:center;min-height:32px" data-act="dayToday">Back to today</button>' : '') + viewingPill(vm.pill);
  h += vm.approvals.map((b) => approvalBanner(b, vm.openDetails)).join('');
  h += vm.openRequests.map(reqTracker).join('');
  if (vm.paused) {
    const p = vm.paused;
    h += '<section class="card"><h2>Predictions are paused</h2><p class="sub">' + (p.own ? (p.meno ? 'You said you\'ve reached menopause, so period and phase predictions are turned off. Any bleeding after menopause is worth checking with a doctor.' : 'You said you\'re pregnant, so period and phase predictions are turned off. Your doctor or midwife is the best guide right now.') : esc(p.name) + '\'s predictions are paused right now, so there is no cycle estimate to show.') + '</p>' + (p.own ? '<a class="btn-text back" href="#/profile">Update in Profile</a>' : '') + '</section>';
  } else {
    const c = vm.cycle;
    h += ring(c.info) + '<div class="countdown"><strong>' + esc(c.countdown) + '</strong><a href="#/library/phases/' + c.phaseArticle.id + '" style="font-size:14px;font-weight:600">Learn about the ' + c.phaseArticle.name + ' phase</a></div>';
    if (c.uncertainWho) h += '<p class="small muted" style="text-align:center;padding:0 12px">' + esc(c.uncertainWho) + ' cycle can be less predictable right now, so treat these dates as rough estimates.</p>';
  }
  if (vm.flag) h += flagCard(vm.flag);
  if (vm.checkin) h += checkinButtons(vm.checkin);
  if (vm.glance) h += glance(vm.glance);
  h += note(AI_NOTE);
  return '<main class="screen' + (vm.fab ? ' has-fab' : '') + '" data-scroll="today">' + h + '</main>' + vm.fab + nav('today');
}

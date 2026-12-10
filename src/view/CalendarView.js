/* Calendar: month grid on top, details for the selected day below. Built by CalendarPresenter. */
import { esc, svg, I, note, nav, viewingPill, seeRow } from './components.js';

const BADGES = {
  today: '<span class="tag tag-ink">Today</span>',
  estimate: '<span class="tag tag-sand">Estimate</span>',
  logged: '<span class="tag tag-pri">Logged</span>',
  notLogged: '<span class="tag tag-dashed">Not logged</span>',
  prediction: '<span class="tag tag-sand">Prediction</span>'
};

function cell(c) {
  return '<div class="cell"><button class="' + c.cls + '" data-act="calSel" data-day="' + c.k + '" aria-pressed="' + c.sel + '" aria-label="' + esc(c.label) + '"><span>' + c.d + '</span><span class="dot"></span></button></div>';
}

/** Header strip for a card with an edit/add button. */
function cardHead(title, act, k, icon, text) {
  return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:8px"><p class="eyebrow">' + title + '</p><button class="btn btn-outline btn-sm" data-act="' + act + '" data-day="' + k + '">' + svg(I[icon], 15, 'var(--pri)', 2) + text + '</button></div>';
}

/**
 * vm = {
 *   title, showToday, pill, blanks, cells: [{ k, d, cls, sel, label }], showFertile, own,
 *   day: { k, title, phaseLine, badge },
 *   event: { time, title, tip, on } | null,
 *   missing: { isToday } | null,
 *   logged: { rows } | null,
 *   habits: { has, rows } | null,
 *   prediction: { isPast, rows } | null
 * }
 */
/** Editing period days: tap past days on or off, then Save. vm = { edit: { summary }, title, blanks, cells: [{ k, d, on, future, cls, label }] } */
function editView(vm) {
  let cells = '';
  for (let i = 0; i < vm.blanks; i++) cells += '<div class="cell"></div>';
  cells += vm.cells.map((c) => '<div class="cell"><button class="' + c.cls + '" data-act="periodToggle" data-day="' + c.k + '" aria-pressed="' + c.on + '" aria-label="' + esc(c.label) + '"' + (c.future ? ' disabled' : '') + '><span>' + c.d + '</span><span class="dot"></span></button></div>').join('');
  return '<div class="split"><div class="cal-top"><div class="cal-edit-bar"><button class="btn-text" data-act="periodEditCancel">Cancel</button><h1>Edit period days</h1><button class="btn btn-primary btn-sm" data-act="periodEditSave">Save</button></div>' +
    '<div class="cal-head"><h2 style="flex:1;font-size:20px;font-weight:700;color:var(--plum)">' + vm.title + '</h2><button class="icon-btn" data-act="calPrev" aria-label="Previous month">' + svg(I.left, 20, 'var(--ink)', 2) + '</button><button class="icon-btn" data-act="calNext" aria-label="Next month">' + svg(I.right, 20, 'var(--ink)', 2) + '</button></div>' +
    '<div class="grid7 editing">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w) => '<span class="wd" aria-hidden="true">' + w + '</span>').join('') + cells + '</div></div>' +
    '<div class="scroll" data-scroll="calday"><section class="card" aria-live="polite"><h2>' + esc(vm.edit.summary) + '</h2><p class="small">Tap each day you had your period. Tap again to take it off. Use the arrows for other months; changes are kept until you save.</p>' +
    '<p class="small muted">Flow, symptoms and notes stay as they were. A day you add gets the period answer only; add the rest from its check-in.</p></section></div></div>' + nav('calendar');
}

export function CalendarView(vm) {
  if (vm.edit) return editView(vm);
  const d = vm.day;
  let body = '<div class="dayhead"><div style="display:flex;flex-direction:column;gap:2px"><h2 style="font-size:20px;font-weight:700;color:var(--plum)">' + esc(d.title) + '</h2>' + (d.phaseLine ? '<span class="sub" style="font-size:14px">' + d.phaseLine + '</span>' : '') + '</div>' + BADGES[d.badge] + '</div>';
  if (vm.event) {
    const e = vm.event;
    body += '<section class="event"><div class="event-kicker">' + svg(I.spark, 16, 'var(--on-strong-accent)', 2) + 'AI suggestion from your calendar (demo)</div><p style="font-size:15px;font-weight:700">' + esc(e.time + ' · ' + e.title) + '</p><p class="event-tip">' + esc(e.tip) + '</p>' +
      '<button class="event-btn' + (e.on ? ' on' : '') + '" data-act="reminder" aria-pressed="' + e.on + '">' + (e.on ? 'Reminder added' : 'Add a reminder') + '</button><p style="font-size:12px;color:var(--event-tip)">AI can make mistakes. Not medical advice.</p></section>';
  }
  if (vm.missing) {
    const t = vm.missing.isToday;
    body += '<section class="card missing"><span>' + svg(I.clip, 28, 'var(--pri)') + '</span><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><p style="font-size:15px;font-weight:700">' + (t ? 'You haven\'t checked in today' : 'No check-in this day') + '</p><p class="small muted">' + (t ? 'A quick check-in helps the app learn your patterns.' : 'You can still add one.') + '</p></div><button class="btn btn-primary btn-sm" data-act="openCheckin" data-day="' + d.k + '">' + (t ? 'Check in now' : 'Add check-in') + '</button></section>';
  }
  if (vm.logged) body += '<section class="card card-tight">' + cardHead('WHAT YOU LOGGED', 'openCheckin', d.k, 'pencil', 'Edit check-in') + vm.logged.rows.map(seeRow).join('') + '</section>';
  if (vm.habits) {
    const h = vm.habits;
    body += '<section class="card card-tight">' + cardHead('DAILY HABITS', 'openHabits', d.k, h.has ? 'pencil' : 'plus', h.has ? 'Edit' : 'Add') +
      (h.has ? h.rows.map(seeRow).join('') : '<p class="small muted" style="padding:6px 0 10px">Optional: food, medications, sleep and exercise.</p>') + '</section>';
  }
  if (vm.prediction) body += '<section class="card card-tight"><p class="eyebrow" style="padding-top:10px">' + (vm.prediction.isPast ? 'ESTIMATE FOR THAT DAY' : 'PREDICTION') + '</p>' + vm.prediction.rows.map(seeRow).join('') + '</section>';
  body += note('<strong>AI can make mistakes.</strong> Predictions and fertile days are estimates, not medical advice or birth control. Ask a doctor about health concerns.');

  let cells = '';
  for (let i = 0; i < vm.blanks; i++) cells += '<div class="cell"></div>';
  cells += vm.cells.map(cell).join('');
  return '<div class="split"><div class="cal-top">' + viewingPill(vm.pill) + '<div class="cal-head"><h1>' + vm.title + '</h1>' +
    (vm.showToday ? '<button class="btn btn-outline btn-sm" style="min-height:36px" data-act="calToday">Today</button>' : '') +
    '<button class="icon-btn" data-act="calPrev" aria-label="Previous month">' + svg(I.left, 20, 'var(--ink)', 2) + '</button><button class="icon-btn" data-act="calNext" aria-label="Next month">' + svg(I.right, 20, 'var(--ink)', 2) + '</button></div>' +
    '<div class="grid7">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w) => '<span class="wd" aria-hidden="true">' + w + '</span>').join('') + cells + '</div>' +
    '<div class="legend" style="justify-content:flex-start"><span><i class="sw" style="background:var(--ph-period)"></i>Period logged</span><span><i class="sw" style="background:var(--rose);border:1.5px dashed var(--ph-period)"></i>Estimated period</span>' + (vm.showFertile ? '<span><i class="sw" style="background:var(--ov-soft)"></i>Fertile window (est.)</span>' : '') + (vm.own ? '<span><i class="sw" style="width:6px;height:6px;background:var(--pri)"></i>Checked in</span>' : '') + '</div>' +
    (vm.canEdit ? '<button class="btn btn-outline btn-sm cal-edit-btn" data-act="periodEdit">' + svg(I.pencil, 15, 'var(--pri)', 2) + 'Edit period days</button>' : '') + '</div>' +
    '<div class="scroll" data-scroll="calday">' + body + '</div></div>' + nav('calendar');
}

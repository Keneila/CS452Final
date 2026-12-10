/* Hourly pain tracker screens: the floating "Log pain" button on Today, the "Log pain" sheet, and the
   Pain tab in Insights with its 24-hour line charts. Built by PainPresenter. Hourly pain is private,
   so none of this is shown to close relationships. */
import { esc, svg, I, chip, dv, sheetFrame } from './components.js';
import { ANCHORS } from '../model/pain.js';

const PULSE = '<path d="M3 12h4l2-5 4 10 2-5h6"></path>';

// ---------- Chart geometry ----------
// The chart runs the full width of its card. Plot area: x from L to R covers the 24 hours of the day
// (midnight to midnight); y covers 0-10, shaded in Mild / Moderate / Severe bands instead of numbers.
const W = 358, L = 10, R = 348, PW = R - L, TOP = 22, BOT = 222, UNIT = (BOT - TOP) / 10;
const hx = (h) => +(L + h * PW / 24).toFixed(1);          // x of the start of hour h (0-24)
const cx = (h) => hx(h + 0.5);                             // x of the middle of hour h
const Y = (v) => +(BOT - v * UNIT).toFixed(1);
const AXIS = [[0, '12 AM', 'start'], [6, '6 AM', 'middle'], [12, 'Noon', 'middle'], [18, '6 PM', 'middle'], [24, '12 AM', 'end']];
const PARTS = [['Night', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]];
const BANDS = [['Severe 7–10', 10, 6.5, 'pc-sev'], ['Moderate 4–6', 6.5, 3.5, 'pc-mod'], ['Mild 1–3', 3.5, 0, 'pc-mild']];

/** Runs of consecutive hours that have a value: [[h, h+1, ...], ...]. */
function runs(items) {
  const out = [];
  let cur = null;
  items.forEach((x, h) => { if (x) { if (!cur) out.push((cur = [])); cur.push(h); } else cur = null; });
  return out;
}

/** The shaded range (least to most over periods) for each run of known hours. */
function band(items) {
  return runs(items).map((r) => {
    const up = r.map((h, i) => (i ? 'L' : 'M') + cx(h) + ' ' + Y(items[h].high)).join(' ');
    const down = r.slice().reverse().map((h) => 'L' + cx(h) + ' ' + Y(items[h].low)).join(' ');
    return '<path class="pc-band" d="' + up + ' ' + down + ' Z"></path>';
  }).join('');
}

/** A line through known hours, one segment per pair of neighbouring hours. A segment that reaches an
    assumed hour (not logged; carried forward from the last entry) is dashed. */
function line(items, cls) {
  let h = '';
  runs(items).forEach((r) => {
    if (r.length === 1) return;
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i], assumed = items[b].assumed;
      h += '<path class="' + cls + (assumed ? ' pc-assumed' : '') + '" d="M' + cx(a) + ' ' + Y(items[a].level) + ' L' + cx(b) + ' ' + Y(items[b].level) + '"></path>';
    }
  });
  return h;
}

/**
 * A 24-hour pain chart. The x-axis is the hours of the day: a tick for every hour (longer every 6), a
 * label every 6 hours and a strip naming the part of the day under it. The y-axis is shown as Mild /
 * Moderate / Severe bands. Tapping an hour selects it (the readout above the chart says what it is).
 * c = {
 *   id: 'today' | 'usual',  act: action for tapping an hour,  aria: text for screen readers,
 *   band: 24 items { low, high } | null    the usual range
 *   ref:  24 items { level, assumed } | null   a dashed reference line (your usual)
 *   main: 24 items { level, assumed } | null   the main line; assumed hours (not logged) are dotted
 *   dots: true to mark logged hours,  peak / low: { hour, level } | null,  sel: hour | null,
 *   now: hour with fraction | null,  start: { hour, label } | null   when the period started
 * }
 */
export function painChart(c) {
  let s = '<svg class="pc" viewBox="0 0 ' + W + ' 284" width="100%" role="img" aria-label="' + esc(c.aria) + '">';
  BANDS.forEach(([name, top, bot, cls]) => {
    s += '<rect class="' + cls + '" x="' + L + '" y="' + Y(top) + '" width="' + PW + '" height="' + +(Y(bot) - Y(top)).toFixed(1) + '"></rect>' +
      '<text class="pc-band-t" x="' + (L + 6) + '" y="' + (Y(top) + 14) + '">' + name.toUpperCase() + '</text>';
  });
  s += '<line class="pc-base" x1="' + L + '" x2="' + R + '" y1="' + BOT + '" y2="' + BOT + '"></line>';
  if (c.sel != null) s += '<rect class="pc-sel" x="' + hx(c.sel) + '" y="' + TOP + '" width="' + (hx(1) - hx(0)) + '" height="' + (BOT - TOP) + '"></rect>';
  if (c.start) s += '<line class="pc-start" x1="' + hx(c.start.hour) + '" x2="' + hx(c.start.hour) + '" y1="' + TOP + '" y2="' + BOT + '"></line><text class="pc-flag" x="' + (hx(c.start.hour) + (c.start.hour > 18 ? -3 : 3)) + '" y="' + (TOP - 7) + '" text-anchor="' + (c.start.hour > 18 ? 'end' : 'start') + '">' + esc(c.start.label) + '</text>';
  if (c.band) s += band(c.band);
  if (c.ref) s += line(c.ref, 'pc-ref');
  if (c.main) s += line(c.main, 'pc-line');
  if (c.main && c.dots) c.main.forEach((x, h) => { if (x && !x.assumed) s += '<circle class="pc-dot" cx="' + cx(h) + '" cy="' + Y(x.level) + '" r="4"></circle>'; });
  if (c.main && !c.dots) { const lone = runs(c.main).filter((r) => r.length === 1).map((r) => r[0]); lone.forEach((h) => { s += '<circle class="pc-dot" cx="' + cx(h) + '" cy="' + Y(c.main[h].level) + '" r="3.5"></circle>'; }); }
  if (c.peak) s += '<circle class="pc-peak" cx="' + cx(c.peak.hour) + '" cy="' + Y(c.peak.level) + '" r="6"></circle>';
  if (c.low) s += '<circle class="pc-low" cx="' + cx(c.low.hour) + '" cy="' + Y(c.low.level) + '" r="6"></circle>';
  // The selected hour gets a big dot on the main line.
  if (c.sel != null && c.main && c.main[c.sel]) s += '<circle class="pc-seldot" cx="' + cx(c.sel) + '" cy="' + Y(c.main[c.sel].level) + '" r="7"></circle>';
  if (c.now != null) s += '<line class="pc-now" x1="' + hx(c.now) + '" x2="' + hx(c.now) + '" y1="' + TOP + '" y2="' + BOT + '"></line><text class="pc-flag" x="' + hx(c.now) + '" y="' + (TOP - 7) + '" text-anchor="' + (c.now < 1.5 ? 'start' : c.now > 22.5 ? 'end' : 'middle') + '">Now</text>';
  for (let h = 0; h <= 24; h++) s += '<line class="pc-tick" x1="' + hx(h) + '" x2="' + hx(h) + '" y1="' + BOT + '" y2="' + (BOT + (h % 6 ? 4 : 8)) + '"></line>';
  AXIS.forEach(([h, t, anchor]) => { s += '<text class="pc-ax" x="' + hx(h) + '" y="' + (BOT + 22) + '" text-anchor="' + anchor + '">' + t + '</text>'; });
  PARTS.forEach(([name, a, b], i) => { s += '<rect class="pc-part pc-part-' + (i % 2) + '" x="' + (hx(a) + 1) + '" y="' + (BOT + 32) + '" width="' + +(hx(b) - hx(a) - 2).toFixed(1) + '" height="24" rx="7"></rect><text class="pc-part-t" x="' + +((hx(a) + hx(b)) / 2).toFixed(1) + '" y="' + (BOT + 48) + '" text-anchor="middle">' + name + '</text>'; });
  for (let h = 0; h < 24; h++) s += '<rect class="pc-hit" data-act="' + c.act + '" data-c="' + c.id + '" data-h="' + h + '" x="' + hx(h) + '" y="0" width="' + (hx(1) - hx(0)) + '" height="' + BOT + '"><title>' + esc(c.hourTitles ? c.hourTitles[h] : '') + '</title></rect>';
  return '<div class="pc-wrap">' + s + '</svg></div>';
}

/** The readout above a chart: the selected hour in large type, with buttons to step through hours.
    r = { when, text, sub } */
function readout(id, r) {
  if (!r) return '';
  return '<div class="pc-read" aria-live="polite"><button type="button" class="icon-btn pc-step" data-act="painHourStep" data-c="' + id + '" data-d="-1" aria-label="Previous hour">' + svg(I.left, 18, 'var(--ink)', 2.2) + '</button>' +
    '<p><b>' + esc(r.when) + '</b><span>' + esc(r.text) + '</span>' + (r.sub ? '<span class="pc-read-sub">' + esc(r.sub) + '</span>' : '') + '</p>' +
    '<button type="button" class="icon-btn pc-step" data-act="painHourStep" data-c="' + id + '" data-d="1" aria-label="Next hour">' + svg(I.right, 18, 'var(--ink)', 2.2) + '</button></div>';
}

const TAP_HINT = '<p class="small muted">Tap the chart or use the arrows to read any hour.</p>';

function legend(items) {
  return '<div class="pc-legend">' + items.map(([cls, t]) => '<span><i class="' + cls + '"></i>' + esc(t) + '</span>').join('') + '</div>';
}

function spark(hours) {
  const known = hours.map((x, h) => (x ? [h, x.level] : null)).filter(Boolean);
  if (known.length < 2) return '';
  const d = known.map(([h, v], i) => (i ? 'L' : 'M') + (h * 200 / 23).toFixed(1) + ' ' + (26 - v * 2.4).toFixed(1)).join(' ');
  return '<svg viewBox="0 0 200 28" width="100%" height="28" aria-hidden="true"><path class="pc-spark" d="' + d + '"></path><line class="pc-grid" x1="0" x2="200" y1="27" y2="27"></line></svg>';
}

// ---------- Today ----------
/** The floating "Log pain" button. Shown only on days the tracker is offered. */
export function painFab() {
  return '<button type="button" class="pain-fab" data-act="openPain">' + svg(PULSE, 22, 'currentColor', 2.2) + 'Log pain</button>';
}

// ---------- Log pain sheet ----------
/** "When": now by default, with "Change"; changing shows phone-alarm style wheels (scroll or tap).
    p = PainPresenter.pickerModel() */
function picker(p) {
  let h = '<div class="qblock"><p class="q">When</p>';
  if (p.when === 'now') {
    return h + '<div class="pain-when"><span><b>Now</b> · ' + esc(p.nowLabel) + '</span><button type="button" class="btn-text" data-act="painChangeTime">Change</button></div></div>';
  }
  h += '<div class="pain-when"><span>' + (p.canNow ? 'Scroll or tap to set the time' : esc(p.dayLabel)) + '</span>' +
    (p.canNow ? '<button type="button" class="btn-text" data-act="painNow">Back to now</button>' : '') + '</div>';
  h += '<div class="wheels" role="group" aria-label="Time">' + p.cols.map((c) =>
    '<div class="wheel' + (c.col === 'day' ? ' wheel-day' : '') + '" data-wheel="' + c.col + '" role="listbox" aria-label="' + c.label + '">' +
      c.items.map((x) => '<button type="button" role="option" aria-selected="' + x.on + '" class="wheel-it' + (x.on ? ' on' : '') + (x.disabled ? ' dim' : '') + '"' + (x.disabled ? ' aria-disabled="true"' : '') +
        ' data-act="painWheel" data-col="' + c.col + '" ' + dv(x.v) + '>' + esc(x.label) + (x.logged ? '<i aria-label=", logged"></i>' : '') + '</button>').join('') +
    '</div>').join('') + '</div>';
  if (p.note) h += '<p class="small muted">' + esc(p.note) + '</p>';
  return h + '</div>';
}

/** The 0-10 buttons: 0 on its own row, then 1-5 and 6-10, every number the same size. act is the
    action a tap runs (the Log pain sheet, or the peak question in the daily check-in). */
export function painLevels(level, act, label) {
  return '<div class="pain-levels" role="radiogroup" aria-label="' + esc(label || 'Pain level, 0 to 10') + '">' + Array.from({ length: 11 }, (_, n) => {
    const on = level === n, a = ANCHORS[n];
    return '<button type="button" role="radio" class="pain-lv' + (n === 0 ? ' pain-lv-0' : '') + (on ? ' on' : '') + '" aria-checked="' + on + '" data-act="' + act + '" ' + dv(n) + ' aria-label="' + n + (a ? ', ' + a : '') + '">' + n + (n === 0 ? '<span>No pain</span>' : '') + '</button>';
  }).join('') + '</div>';
}

/**
 * vm = { mode: 'hourly' | 'peak', title, lead, level, took: [], reliever, tried: [...TRIED] | null (peak),
 *        anchors: { 0: 'none', ... }, word, hint, picker (hourly; PainPresenter.pickerModel) | null,
 *        existing: bool, saveLabel, err, day: dayLabel }
 */
export function PainSheetView(vm) {
  const big = '<div class="pain-big"><span class="pain-big-n' + (vm.level == null ? ' none' : '') + '">' + (vm.level == null ? '–' : vm.level) + '</span><span class="pain-big-t"><b>' + esc(vm.word) + '</b><span class="small muted">' + esc(vm.hint) + '</span></span></div>';
  const levels = painLevels(vm.level, 'painLevel');
  const tried = !vm.tried ? '' : '<div class="qblock"><p class="q">What did you take or try? <span class="muted" style="font-weight:500">Optional</span></p><div class="chips">' +
    vm.tried.map((t) => chip(vm.took.indexOf(t) > -1, 'painTry', dv(t), esc(t))).join('') + '</div>' +
    (vm.took.indexOf('Pain reliever') > -1 ? '<label class="small" style="font-weight:700" for="pain-rel">Which pain reliever? <span class="muted" style="font-weight:500">Optional</span></label><input id="pain-rel" class="field" type="text" maxlength="100" data-input="painReliever" value="' + esc(vm.reliever) + '" placeholder="e.g. Ibuprofen">' : '') + '</div>';
  const body = (vm.lead ? '<p class="q">' + esc(vm.lead) + '</p>' : '') + big + levels + (vm.picker ? picker(vm.picker) : '') + tried + '<p class="small muted">Private: your pain log is never shared, not even with close relationships.</p>';
  const foot = (vm.err ? '<p class="err" role="alert">' + esc(vm.err) + '</p>' : '') +
    '<button class="btn btn-primary btn-block" data-act="painSave">' + esc(vm.saveLabel) + '</button>' +
    (vm.existing ? '<button class="btn-text" style="align-self:center;min-height:36px" data-act="painRemove">Remove this entry</button>' : '');
  return sheetFrame(esc(vm.title), vm.day, body, foot);
}

// ---------- Insights: Pain tab ----------
function todayCard(t) {
  let h = '<section class="card"><div class="pc-head"><h2>' + esc(t.title) + '</h2><span class="small muted">Now ' + esc(t.nowLabel) + '</span></div>';
  h += readout('today', t.read) + painChart(t.chart) + legend(t.legend) + TAP_HINT;
  if (t.compare) h += '<p class="pain-cmp">' + esc(t.compare) + '</p>';
  if (t.canLog) h += '<button class="btn btn-primary btn-block" data-act="openPain">' + svg(PULSE, 20, 'currentColor', 2.2) + 'Log pain now</button>';
  return h + '</section>';
}

function learningCard(l) {
  return '<section class="card"><h2>Learning your pain pattern</h2><p class="small muted">Patterns show after ' + l.needed + ' periods with pain logged on at least ' + l.minDays + ' days each, ' + l.minHours + ' or more hours a day. You don\'t have to log every hour.</p>' +
    '<p class="ins-prog"><b>Periods counted</b><span>' + l.counted + ' of ' + l.needed + '</span></p><span class="ins-bar"><i style="width:' + Math.round(l.counted / l.needed * 100) + '%;background:var(--pri)"></i></span>' +
    (l.thisPeriod ? '<p class="small muted">' + esc(l.thisPeriod) + '</p>' : '') + '</section>';
}

function usualCard(u) {
  let h = '<section class="card"><div><h2>Your usual period pain by hour</h2><p class="small muted">' + esc(u.sub) + '</p></div>' +
    '<div class="chips" role="radiogroup" aria-label="Day">' + u.chips.map((c) => '<button type="button" role="radio" class="chip chip-sm' + (c.on ? ' on' : '') + '" aria-checked="' + c.on + '" data-act="painDay" ' + dv(c.key) + '>' + esc(c.label) + '</button>').join('') + '</div>';
  h += readout('usual', u.read) + painChart(u.chart) + legend(u.legend) + TAP_HINT;
  if (u.peak) {
    h += '<div class="pain-pl"><div class="pain-pk"><span><i class="pc-key-peak"></i>Usual peak</span><b>' + esc(u.peak.when) + '</b><span>' + esc(u.peak.level) + '</span></div>' +
      '<div class="pain-lo"><span><i class="pc-key-low"></i>Usual low</span><b>' + esc(u.low.when) + '</b><span>' + esc(u.low.level) + '</span></div></div>';
  }
  return h + '</section>';
}

function comingCard(list) {
  return '<section class="card" style="gap:0"><h2 style="margin-bottom:8px">Coming up</h2>' + (list.length ? list.map((d) =>
    '<div class="pain-next"><span><b>' + esc(d.when) + '</b><span class="small muted">' + esc(d.label) + '</span></span><span><span>' + esc(d.text) + '</span>' + spark(d.hours) + '</span></div>').join('')
    : '<p class="small muted">Nothing above mild expected in the next 7 days.</p>') + '</section>';
}

/** "By hour | Month" switch at the top of the Pain tab. */
function subNav(active) {
  return '<nav class="pain-sub" aria-label="Pain views"><a href="#/insights/pain"' + (active === 'day' ? ' aria-current="page"' : '') + '>By hour</a><a href="#/insights/pain/month"' + (active === 'month' ? ' aria-current="page"' : '') + '>Month</a></nav>';
}

function todayPeakCard(t) {
  return '<section class="card"><h2>Today\'s worst pain</h2>' +
    (t.level != null ? '<div class="pain-big"><span class="pain-big-n">' + t.level + '</span><span class="pain-big-t"><b>' + esc(t.word) + '</b><span class="small muted">The worst it got today</span></span></div>' : '<p class="small muted">Not logged yet. Your daily check-in asks for it: one number, the worst it got today.</p>') +
    '<button class="btn btn-primary btn-block" data-act="openPain">' + svg(PULSE, 20, 'currentColor', 2.2) + esc(t.label) + '</button></section>';
}

/** vm = { off, today, todayPeak, learning, usual, coming } (see PainPresenter.insightsModel) */
export function painInsights(vm) {
  if (vm.off) return '<section class="card"><h2>Pain tracker is off</h2><p class="small muted">Turn it on in Profile to log pain and see when it usually peaks. It stays private.</p><a class="btn btn-outline btn-sm" style="align-self:flex-start" href="#/profile">Go to Profile</a></section>';
  let h = subNav('day');
  if (vm.todayPeak) h += todayPeakCard(vm.todayPeak);
  if (vm.today) h += todayCard(vm.today);
  if (vm.learning) h += learningCard(vm.learning);
  if (vm.usual) h += usualCard(vm.usual);
  if (vm.coming) h += comingCard(vm.coming);
  return h;
}

/** The month: a calendar colored by each day's worst pain, period days underlined.
    vm = { title, canNext, cells: [null | { day, n, level, band, period, today, future, hourly, tappable, aria }], lines, hint } */
export function painMonth(vm) {
  const head = '<div class="pm-head"><button type="button" class="icon-btn" data-act="painMonth" data-d="-1" aria-label="Previous month">' + svg(I.left, 18, 'var(--ink)', 2.2) + '</button><h2>' + esc(vm.title) + '</h2>' +
    '<button type="button" class="icon-btn" data-act="painMonth" data-d="1" aria-label="Next month"' + (vm.canNext ? '' : ' disabled') + '>' + svg(I.right, 18, 'var(--ink)', 2.2) + '</button></div>';
  const week = '<div class="pm-grid pm-wd" aria-hidden="true">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => '<span>' + d + '</span>').join('') + '</div>';
  const grid = '<div class="pm-grid">' + vm.cells.map((c) => {
    if (!c) return '<span></span>';
    const cls = 'pm-day pm-b' + c.band + (c.level == null ? ' pm-empty' : '') + (c.period ? ' pm-period' : '') + (c.today ? ' pm-today' : '') + (c.future ? ' pm-future' : '');
    const inner = '<span class="pm-n">' + c.n + '</span>' + (c.level != null ? '<b>' + c.level + '</b>' : '') + (c.hourly ? '<i class="pm-h" aria-hidden="true">' + svg('<circle cx="12" cy="12" r="8"></circle><path d="M12 8v4l3 2"></path>', 10, 'currentColor', 2.4) + '</i>' : '');
    return c.tappable ? '<button type="button" class="' + cls + '" data-act="openPain" data-day="' + c.day + '" aria-label="' + esc(c.aria) + '">' + inner + '</button>' : '<span class="' + cls + '" role="img" aria-label="' + esc(c.aria) + '">' + inner + '</span>';
  }).join('') + '</div>';
  const legend = '<div class="pc-legend"><span><i class="pm-key pm-b1"></i>Mild 1–3</span><span><i class="pm-key pm-b2"></i>Moderate 4–6</span><span><i class="pm-key pm-b3"></i>Severe 7–10</span><span><i class="pm-key pm-key-period"></i>Period day</span><span>' + svg('<circle cx="12" cy="12" r="8"></circle><path d="M12 8v4l3 2"></path>', 12, 'currentColor', 2.2) + 'Logged by the hour</span></div>';
  return subNav('month') + '<section class="card">' + head + week + grid + legend +
    (vm.lines.length ? vm.lines.map((l) => '<p>' + esc(l) + '</p>').join('') : '<p class="small muted">Nothing logged this month.</p>') +
    '<p class="small muted">' + esc(vm.hint) + ' Numbers are the worst pain that day.</p></section>';
}

/** Profile card: turn the tracker on or off and choose when it's offered. vm = { when: null|'period'|'any' } */
export function painSettingCard(vm) {
  const opts = [[null, 'Off'], ['period', 'Period days'], ['any', 'Any day']];
  return '<section class="card"><h2>Pain tracker</h2><p class="small muted">Log pain on a 0–10 scale and learn which hours around your period are usually hardest. It stays private: close relationships never see it.</p>' +
    '<div class="chips" role="radiogroup" aria-label="Hourly pain tracker">' + opts.map(([v, t]) => '<button type="button" role="radio" class="chip' + (vm.when === v ? ' on' : '') + '" aria-checked="' + (vm.when === v) + '" data-act="setPainTracker" data-v="' + (v || '') + '">' + t + '</button>').join('') + '</div>' +
    '<p class="small muted">' + (vm.when === 'period' ? 'A "Log pain" button shows on Today once you log that your period started, through the 2 days after it ends.' : vm.when === 'any' ? 'Around your period, a "Log pain" button on Today lets you log by the hour. On other days, the daily check-in asks for one number: the worst it got.' : 'Turning it off keeps anything you already logged.') + '</p>' +
    (vm.when ? '<a class="btn-text" style="padding-left:0" href="#/insights/pain">See your pain pattern in Insights' + svg(I.right, 16, 'currentColor', 2) + '</a>' : '') + '</section>';
}

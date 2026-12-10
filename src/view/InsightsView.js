/* Insights tab in the "Warm sand" colors (classes starting ins- in style.css). Built by InsightsPresenter. */
import { esc, svg, I, note, nav, viewingPill } from './components.js';

/** Per phase: [ring color for the swatches, squares and data bars, pale tint for the phase page header].
    The day tags use softer versions of these colors (the .ins-ph-* classes in style.css). */
const PHASE_COLOR = {
  period: ['var(--ph-period)', 'var(--ph-period-tint)'], follicular: ['var(--ph-fol)', 'var(--ph-fol-tint)'], ovulation: ['var(--ph-ov)', 'var(--ph-ov-tint)'],
  after: ['var(--ph-lut)', 'var(--ph-lut-tint)'], before: ['var(--ph-lut)', 'var(--ph-lut-tint)']
};
/** Day-card tag class for each phase, in the ring's colors. */
const PHASE_TAG = { Period: 'ins-ph-period', Follicular: 'ins-ph-fol', Ovulation: 'ins-ph-ov', Luteal: 'ins-ph-lut' };
const AI_LINE = '<strong>AI can make mistakes.</strong> These are estimates and patterns from your own logs, not causes or medical advice.';

function header(vm) {
  return '<header class="ins-head"><h1>' + esc(vm.title) + '</h1>' +
    (vm.own && (!vm.paused || vm.painTab) ? '<nav class="ins-seg" aria-label="Insights views" style="grid-template-columns:repeat(' + (vm.painTab ? 3 : 2) + ',minmax(0,1fr))"><a href="#/insights"' + (vm.view === 'week' ? ' aria-current="page"' : '') + '>Next 7 days</a><a href="#/insights/patterns"' + (vm.view === 'patterns' ? ' aria-current="page"' : '') + '>Your patterns</a>' + (vm.painTab ? '<a href="#/insights/pain"' + (vm.view === 'pain' ? ' aria-current="page"' : '') + '>Pain</a>' : '') + '</nav>' : '') +
    (vm.sub ? '<p class="ins-sub">' + esc(vm.sub) + '</p>' : '') + '</header>';
}

function bar(pct, color) { return '<span class="ins-bar"><i style="width:' + pct + '%;background:' + color + '"></i></span>'; }

// ---------- Next 7 days ----------
function week(vm) {
  return vm.days.map((d) => {
    const pt = d.patterns;
    const mine = pt ? '<div class="ins-mine"><p class="ins-mine-h">From your patterns</p>' +
      (pt.lines.length ? pt.lines.map((x) => '<p>' + esc(x) + '</p>').join('') : '<p>No patterns for this part of your cycle yet.</p>') +
      '<a href="' + pt.href + '">' + esc(pt.label) + svg(I.right, 16, 'currentColor', 2.2) + '</a></div>' : '';
    const detail = d.open ? '<div class="fc-detail">' + (d.event ? '<div class="fc-event"><strong>' + esc(d.event.title) + '</strong> ' + esc(d.event.tip) + '</div>' : '') +
      d.rows.map((r) => '<div class="kv"><span class="kv-k">' + r[0] + '</span><span class="kv-v">' + esc(r[1]) + '</span></div>').join('') +
      mine + '<p class="why"><strong>Why:</strong> ' + esc(d.why) + '</p></div>' : '';
    return '<div class="fc' + (d.period ? ' period' : '') + (d.open ? ' open' : '') + '"><button class="fc-btn" data-act="fcToggle" data-i="' + d.i + '" aria-expanded="' + d.open + '"><span class="fc-top"><span class="fc-day">' + d.label + ' <span>· ' + d.date + '</span></span><span class="tag ' + (PHASE_TAG[d.tag] || 'tag-sand') + '">' + d.tag + '</span><span class="chev">' + svg(I.down, 20, 'var(--sand-muted)', 2) + '</span></span>' +
      '<span class="fc-head">' + esc(d.head) + '</span><span class="energy"><span class="energy-label">Energy</span><span class="energy-track"><span class="energy-fill" style="width:' + d.energy * 20 + '%;background:' + (d.energy <= 1 ? 'var(--pri)' : 'var(--terra)') + '"></span></span><span class="energy-word">' + d.energyWord + '</span></span></button>' + detail + '</div>';
  }).join('');
}

// ---------- Your patterns ----------
function cycleCard(c) {
  return '<section class="card"><div class="ins-stats">' + c.stats.map((s) => '<div><span class="ins-stat-l">' + s.label + '</span><span class="ins-stat-n">' + esc(s.value) + ' <small>' + s.unit + '</small></span><span class="ins-stat-l">' + esc(s.note) + '</span></div>').join('') + '</div>' +
    (c.last.length ? '<button type="button" class="ins-more" data-act="cyclesToggle" aria-expanded="' + c.open + '">' + (c.open ? 'Hide' : 'Show') + ' last ' + (c.last.length === 1 ? 'cycle' : c.last.length + ' cycles') + svg(I.down, 18, 'currentColor', 2.2) + '</button>' +
      (c.open ? '<div class="ins-bars">' + c.last.map((x) => '<span class="ins-muted">' + x.label + '</span>' + bar(x.pct, 'var(--terra)') + '<b>' + x.days + ' days</b>').join('') + '</div>' +
        '<p class="small ins-muted">Each bar is one cycle, from the first day of a period to the first day of the next.' + (c.periods.length ? ' Periods: ' + esc(c.periods.join(', ')) + ' days.' : '') + '</p>' : '')
      : '<p class="small ins-muted">Log the first day of each period and your last cycles show up here.</p>') + '</section>';
}

/** One food or habit that seems to help: a with/without pair of bars for each symptom (named when there are several). */
function helpCard(h) {
  return '<article class="card"><div class="ins-pat"><span class="ins-tile">' + svg(I[h.icon], 22, 'var(--pri-d)') + '</span><span class="ins-pat-t"><b>' + esc(h.label) + '</b><span class="ins-muted small">' + esc(h.context) + '</span></span></div>' +
    '<p>' + esc(h.summary) + '</p>' + h.rows.map((r) => (r.symptom ? '<p class="ins-help-s">' + esc(r.symptom) + '</p>' : '') +
      '<div class="ins-bars ins-bars-w"><span>With it</span>' + bar(r.on.pct, 'var(--ok)') + '<span>' + r.on.s + ' of ' + r.on.n + ' days</span><span>Without</span>' + bar(r.off.pct, 'var(--terra)') + '<span>' + r.off.s + ' of ' + r.off.n + ' days</span></div>').join('') + '</article>';
}

/** The health check (model/healthCheck.js), a dropdown: closed, it shows a summary and a badge saying whether
    anything is worth mentioning. hc = { open, badge: { status, mark, text }, sub, rows: [{ name, text, status, tag, mark }] } */
function healthCard(hc) {
  const b = hc.badge;
  return '<section class="card hc-card" style="gap:0"><h2 class="hc-h"><button type="button" class="hc-toggle" data-act="healthToggle" aria-expanded="' + hc.open + '" aria-controls="hc-body">' +
    '<span class="hc-title">Health check<span class="small hc-sub">' + esc(hc.sub) + '</span></span>' +
    '<span class="hc-badge hc-' + b.status + '"><span class="hc-mark" aria-hidden="true">' + b.mark + '</span>' + esc(b.text) + '</span>' + svg(I.down, 20, 'var(--pri-d)', 2.2) + '</button></h2>' +
    (hc.open ? '<div id="hc-body" style="padding-bottom:6px"><p class="small muted" style="margin:10px 0 0">From your last 6 periods.</p>' + hc.rows.map((r) => '<div class="hc-row hc-' + r.status + '"><span class="hc-mark" aria-hidden="true">' + r.mark + '</span><div><div class="hc-head"><b>' + esc(r.name) + '</b><span class="hc-tag">' + esc(r.tag) + '</span></div><span class="small">' + esc(r.text) + '</span></div></div>').join('') +
    '<p class="small muted" style="padding:10px 0 4px">Based only on what you\'ve logged. Not a diagnosis. <a href="#/report">Open the report for your doctor</a></p></div>' : '') + '</section>';
}

/** One food or habit, every symptom that showed up more often after it, and the numbers behind each. */
function watchRow(w) {
  return '<div class="ins-row ins-watch"><span class="ins-pat-t"><b>' + esc(w.label) + '</b><span>' + esc(w.text) + '</span>' +
    (w.details.length ? '<ul class="ins-watch-d small ins-muted">' + w.details.map((d) => '<li>' + esc(d) + '</li>').join('') + '</ul>' : '') + '</span>' +
    '<span class="tag ins-tag">' + esc(w.tag) + '</span></div>';
}

function patterns(vm) {
  let h = cycleCard(vm.cycle) + (vm.health ? healthCard(vm.health) : '');
  if (vm.progress) {
    const pr = vm.progress;
    h += '<section class="card"><h2>Still learning your patterns</h2>' +
      '<p class="ins-prog"><b>Cycles logged</b><span>' + pr.cycles + ' of 3</span></p>' + bar(Math.round(pr.cycles / 3 * 100), 'var(--pri)') +
      '<p class="ins-prog"><b>Habit days this cycle</b><span>' + pr.habitDays + ' of ' + pr.target + '</span></p>' + bar(Math.round(pr.habitDays / pr.target * 100), 'var(--pri)') +
      '<p class="small ins-muted">Patterns need a few days with and without each habit in the same part of your cycle. About one full cycle of check-ins and daily habits is enough to start.</p></section>';
  } else {
    if (vm.helps.length) h += '<h2 class="ins-h">What seems to help</h2>' + vm.helps.map(helpCard).join('');
    if (vm.watch.length) h += '<h2 class="ins-h">Worth watching</h2><section class="card ins-list">' + vm.watch.map(watchRow).join('') +
      '<p class="small ins-muted ins-note">These happened together in your logs. That doesn\'t prove one causes the other, but it may be worth noticing.</p></section>';
  }
  h += '<p class="ins-log small">See every day: <a href="#/report/food">food and symptom log</a> · <a href="#/report/habits">habit log</a></p>';
  h += '<h2 class="ins-h">Phase by phase</h2><nav class="card ins-list" aria-label="Phases">' + vm.phases.map((p) =>
    '<a class="ins-row ins-phase" href="#/insights/phase/' + p.id + '"><i class="ins-sw" style="background:' + PHASE_COLOR[p.id][0] + '"></i><span class="ins-pat-t"><b>' + esc(p.name) + '</b><span class="ins-muted small">' + esc(p.line) + '</span></span>' + svg(I.right, 20, 'var(--pri-d)', 2) + '</a>').join('') + '</nav>';
  return h;
}

/**
 * vm = { view: 'week' | 'patterns' | 'pain', own, painTab, pill, title, sub, paused: message | null, painHtml (pain),
 *        days (week) | cycle, helps, watch, phases, progress (patterns) }
 */
export function InsightsView(vm) {
  let body;
  if (vm.view === 'pain') body = vm.painHtml;
  else if (vm.paused) body = '<section class="card"><h2>Forecast paused</h2><p class="sub">' + esc(vm.paused) + '</p></section>';
  else body = vm.view === 'patterns' ? patterns(vm) : week(vm);
  return '<main class="screen ins" data-scroll="ins-' + vm.view + '">' + header(vm) + viewingPill(vm.pill) + body + note(AI_LINE) + '</main>' + nav('insights');
}

/** vm = { id, name, when, days, usual: [{ name, pct }], more: [{ label, text }], less: [...], article } */
export function PhaseDetailView(vm) {
  const c = PHASE_COLOR[vm.id];
  const tips = (list, ok) => list.map((t) => '<span class="ins-mark ' + (ok ? 'ok' : 'less') + '">' + svg(ok ? I.check : '<path d="M6 12h12"></path>', 16, ok ? 'var(--ok)' : 'var(--pri)', 2.6) + '</span><span class="ins-pat-t"><b>' + esc(t.label) + '</b><span class="ins-muted small">' + esc(t.text) + '</span></span>').join('');
  return '<main class="screen ins" data-scroll="ins-phase">' +
    '<header class="ins-band" style="background:' + c[1] + '"><a class="btn-text back" href="#/insights/patterns">' + svg(I.left, 20, 'currentColor', 2) + 'Your patterns</a><h1><i style="background:' + c[0] + '"></i>' + esc(vm.name) + '</h1>' + (vm.when ? '<p>' + esc(vm.when.charAt(0).toUpperCase() + vm.when.slice(1)) + '</p>' : '') + '</header>' +
    '<section class="card"><h2>What you usually log</h2>' +
    (vm.usual.length ? '<div class="ins-bars">' + vm.usual.map((u) => '<span>' + esc(u.name) + '</span>' + bar(u.pct, c[0]) + '<b>' + u.pct + '%</b>').join('') + '</div><p class="small ins-muted">Share of the ' + vm.days + ' days you checked in during this phase.</p>'
      : '<p class="small ins-muted">Nothing logged in this phase yet. Check-ins on these days fill this in.</p>') + '</section>' +
    '<section class="card"><h2>Try more of</h2>' + (vm.more.length ? '<div class="ins-tips">' + tips(vm.more, true) + '</div>' : '<p class="small ins-muted">No helpful patterns found for this phase yet.</p>') + '</section>' +
    '<section class="card"><h2>Try less of</h2>' + (vm.less.length ? '<div class="ins-tips">' + tips(vm.less, false) + '</div>' : '<p class="small ins-muted">Nothing stands out for this phase yet.</p>') + '</section>' +
    '<a class="btn-text" href="' + vm.article + '">Learn about this phase in the Library' + svg(I.right, 16, 'currentColor', 2) + '</a>' +
    note(AI_LINE) + '</main>' + nav('insights');
}

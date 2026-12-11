/* Report for a doctor: a printable page. Built by ReportPresenter. The controls above the report
   (back, time range, print) are hidden when printing; the report itself prints on plain white. */
import { esc, svg, I, chip, dv, nav } from './components.js';

const PRINT = '<path d="M6 9V3h12v6"></path><rect x="6" y="14" width="12" height="7" rx="1"></rect><path d="M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"></path>';

function table(caption, heads, rows) {
  return '<table class="rp-table"><caption>' + esc(caption) + '</caption><thead><tr>' + heads.map((h) => '<th scope="col">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map((r) => '<tr>' + r.map((c, i) => (i ? '<td>' : '<th scope="row">') + esc(c) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</tbody></table>';
}

const section = (title, body, cls) => '<section class="rp-sec' + (cls ? ' ' + cls : '') + '"><h2>' + esc(title) + '</h2>' + body + '</section>';
const empty = (t) => '<p class="rp-empty">' + esc(t) + '</p>';

/** The doctor report itself, without the page around it. vm = ReportPresenter.model() (not vm.none) */
export function reportArticle(vm) { return reportParts(vm).article; }

/** vm = ReportPresenter.model() */
export function ReportView(vm) {
  const parts = reportParts(vm);
  return '<main class="screen" data-scroll="report">' + parts.bar + (parts.article || empty(vm.none)) + '</main>' + nav('profile');
}

function reportParts(vm) {
  const bar = '<div class="rp-bar no-print"><a class="btn-text back" href="#/profile">' + svg(I.left, 20, 'var(--pri)', 2) + 'Back to Profile</a>' +
    (vm.none ? '' : '<p class="small muted">A summary of what you\'ve logged, to bring to an appointment. Print it, or save it as a PDF from the print window.</p>' +
      '<div class="chips" role="group" aria-label="Time covered">' + vm.ranges.map((r) => chip(r.on, 'reportRange', dv(r.v), esc(r.label), 'chip chip-sm')).join('') + '</div>' +
      '<button class="btn btn-primary btn-block" data-act="reportPrint">' + svg(PRINT, 20, 'currentColor', 2) + 'Print or save as PDF</button>') + '</div>';
  if (vm.none) return { bar, article: '' };

  let h = '<header class="rp-head"><p class="rp-kicker">Menstrual health summary</p><h1>' + esc(vm.name) + (vm.age ? ' <span>· age ' + esc(vm.age) + '</span>' : '') + '</h1>' +
    '<p>' + esc(vm.covering) + ' · ' + esc(vm.coverage) + '</p><p class="rp-fine">Self-reported in Menstrual Manager on ' + esc(vm.generated) + '. These are the person\'s own logs, not a diagnosis.</p></header>';

  if (vm.discuss.length) h += section('Worth discussing', '<ol class="rp-discuss">' + vm.discuss.map((d) => '<li><b>' + esc(d.title) + '</b> ' + esc(d.text) + '</li>').join('') + '</ol>');

  h += section('At a glance', '<dl class="rp-glance">' + vm.glance.map((g) => '<div><dt>' + esc(g[0]) + '</dt><dd><b>' + esc(g[1]) + '</b>' + (g[2] ? '<span>' + esc(g[2]) + '</span>' : '') + '</dd></div>').join('') + '</dl>');

  h += section('Periods', vm.cycles.length ? table('Each logged period, newest first. Cycle: days from this start to the next. Period: first to last day of bleeding (d = days). Worst pain: 0–10, around the period.', ['Started', 'Cycle', 'Period', 'Heaviest flow', 'Worst pain'], vm.cycles.map((c) => [c.start, c.cycle, c.period, c.flow, c.pain])) : empty('No periods logged in this time.'));

  if (vm.pain) {
    let p = vm.pain.byDay.length ? table('Each day\'s worst pain, by day of the period.', ['Period day', 'Average', 'Highest', 'Usually', 'Logged in'], vm.pain.byDay.map((d) => [d.day, d.avg, d.max, d.word, d.cycles])) : empty('No pain logged on period days.');
    if (vm.pain.other) p += '<p>' + esc(vm.pain.other) + '</p>';
    if (vm.pain.tried.length) p += '<p><b>Taken or tried for pain:</b> ' + esc(vm.pain.tried.join(', ')) + '</p>';
    p += '<p class="rp-fine">' + esc(vm.pain.method) + '</p>';
    h += section('Pain', p);
  }

  h += section('Symptoms', vm.symptoms.length ? table('Most often logged. "Periods" counts the periods it came up around (2 days before to 2 days after).', ['Symptom', 'Periods', 'Days logged'], vm.symptoms.map((x) => [x.name, x.cycles, x.days])) : empty('No symptoms logged in this time.'));

  h += section('Medicines logged', vm.meds.length ? '<p>' + esc(vm.meds.join(', ')) + '</p>' : empty('None logged with daily habits.'));

  h += section('Background (from sign-up answers)', '<dl class="rp-list">' + vm.background.map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl>');

  h += section('Notes for the appointment', '<div class="rp-lines" aria-hidden="true"><i></i><i></i><i></i><i></i></div>');

  return { bar, article: '<article class="rp" aria-label="Report for your doctor">' + h + '</article>' };
}

/** The controls above the food and habit logs: back, a switch between the two logs, the time range
    and print. which = 'food' | 'habits'. Hidden when printing. */
function logBar(vm, which, intro) {
  const tab = (id, label) => '<a href="#/report/' + id + '"' + (id === which ? ' aria-current="page"' : '') + '>' + label + '</a>';
  return '<div class="rp-bar no-print"><a class="btn-text back" href="#/profile">' + svg(I.left, 20, 'var(--pri)', 2) + 'Back to Profile</a>' +
    (vm.none ? '' : '<nav class="ins-seg rp-seg" aria-label="Logs">' + tab('food', 'Food and symptoms') + tab('habits', 'Habits') + '</nav>' +
      '<p class="small muted">' + esc(intro) + ' Print it, or save it as a PDF from the print window.</p>' +
      '<div class="chips" role="group" aria-label="Time covered">' + vm.ranges.map((r) => chip(r.on, 'logRange', dv(r.v), esc(r.label), 'chip chip-sm')).join('') + '</div>' +
      '<button class="btn btn-primary btn-block" data-act="reportPrint">' + svg(PRINT, 20, 'currentColor', 2) + 'Print or save as PDF</button>') + '</div>';
}

/** The report's header: kind of log, name, dates covered. */
const logHead = (kicker, vm) => '<header class="rp-head"><p class="rp-kicker">' + esc(kicker) + '</p><h1>' + esc(vm.name) + '</h1>' +
  '<p>' + esc(vm.covering) + ' · ' + esc(vm.coverage) + '</p><p class="rp-fine">Self-reported in Menstrual Manager on ' + esc(vm.generated) + '.</p></header>';

/** "At a glance": [[label, text]] */
const glance = (rows) => section('At a glance', '<dl class="rp-list">' + rows.map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl>');

/** Every pattern found (not just the top few shown in Insights): Worth watching, then What seems to help. */
function patternsSection(vm, none) {
  const pats = (title, list) => (list.length ? '<h3 class="fr-h3">' + esc(title) + '</h3><ul class="fr-pats">' + list.map((p) => '<li><b>' + esc(p.label) + '.</b> ' + esc(p.text) +
    (p.rows.length ? '<ul>' + p.rows.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</li>').join('') + '</ul>' : '');
  return section('Patterns found', vm.helps.length || vm.watch.length
    ? pats('Worth watching', vm.watch) + pats('What seems to help', vm.helps) + '<p class="rp-fine">From all your logs, not just this time. A pattern is listed only when it\'s likely to be more than chance. These happened together; that doesn\'t prove one causes the other.' + (vm.tracksPain ? ' "Moderate or worse pain" means a day whose worst pain was 4 or more out of 10.' : '') + '</p>'
    : empty(none), 'fr-sec');
}

const dayCell = (d) => '<th scope="row"><span>' + esc(d.date) + '</span>' + (d.cycle ? '<small>' + esc(d.cycle) + '</small>' : '') + '</th>';
const dash = (t, none) => (t ? esc(t) : '<span class="rp-empty">' + (none || '—') + '</span>');

/** Food and symptom log (#/report/food): patterns and every logged day.
    vm = ReportPresenter.foodModel() */
export function FoodReportView(vm) {
  const bar = logBar(vm, 'food', 'Everything you ate and felt, day by day, with the patterns found between them.');
  return '<main class="screen" data-scroll="report">' + bar + (vm.none ? empty(vm.none) : foodReportArticle(vm)) + '</main>' + nav('profile');
}

/** The food and symptom log itself, without the page around it. */
export function foodReportArticle(vm) {

  let h = logHead('Food and symptom log', vm) + glance(vm.glance);
  h += patternsSection(vm, 'No clear patterns yet. They show up once there are enough days with and without a food to compare.');

  // Day by day, oldest first.
  const heads = ['Day', 'Ate', 'Symptoms'].concat(vm.tracksPain ? ['Pain'] : []);
  const row = (d) => '<tr>' + dayCell(d) +
    '<td>' + (d.foods.length ? d.foods.map((f) => (f.flagged ? '<b class="fr-flag">' + esc(f.name) + '</b>' : esc(f.name))).join(', ') : '<span class="rp-empty">—</span>') + (d.other ? '<small>' + esc(d.other) + '</small>' : '') + '</td>' +
    '<td>' + dash(d.symptoms, 'None') + (d.note ? '<small><i>' + esc(d.note) + '</i></small>' : '') + '</td>' +
    (vm.tracksPain ? '<td>' + dash(d.pain) + '</td>' : '') + '</tr>';
  h += '<section class="rp-sec fr-days"><h2>Day by day</h2>' + (vm.days.length
    ? '<table class="rp-table fr-table"><caption>Every day with something logged, oldest first. Symptoms a day after a food line up with the row above it.' + (vm.flaggedAny ? ' Foods in bold are listed under Worth watching.' : '') + (vm.tracksPain ? ' Pain is the worst logged that day.' : '') + '</caption><thead><tr>' +
      heads.map((x) => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' + vm.days.map(row).join('') + '</tbody></table>'
    : empty('Nothing logged in this time.')) + '</section>';

  return '<article class="rp" aria-label="Food and symptom log">' + h + '</article>';
}

/** Habit log (#/report/habits): sleep, exercise and medicines, week by week and day by day, with
    symptoms and pain alongside. vm = ReportPresenter.habitModel() */
export function HabitReportView(vm) {
  const bar = logBar(vm, 'habits', 'Your sleep, exercise and medicines next to how you felt, week by week and day by day.');
  return '<main class="screen" data-scroll="report">' + bar + (vm.none ? empty(vm.none) : habitReportArticle(vm)) + '</main>' + nav('profile');
}

/** The habit log itself, without the page around it. */
export function habitReportArticle(vm) {

  let h = logHead('Habit log', vm) + glance(vm.glance);
  h += patternsSection(vm, 'No clear patterns yet. They show up once there are enough days with and without a habit to compare.');

  const small = (t) => (t ? '<small>' + esc(t) + '</small>' : '');
  const wHeads = ['Week', 'Sleep', vm.goodSleep + '+ h nights', 'Exercise', 'Symptoms'].concat(vm.tracksPain ? ['Pain'] : []);
  const wRow = (w) => '<tr><th scope="row">' + esc(w.label) + '</th><td>' + dash(w.sleep) + small(w.nights) + '</td><td>' + esc(w.good) + '</td><td>' + dash(w.exercise) + small(w.exMinutes) + '</td><td>' + esc(w.symptoms) + '</td>' +
    (vm.tracksPain ? '<td>' + dash(w.pain) + '</td>' : '') + '</tr>';
  h += section('Week by week', vm.weeks.length
    ? '<p class="rp-cap">Monday to Sunday. Sleep is the average of the nights logged.' + (vm.tracksPain ? ' Pain is the average of each day\'s worst.' : '') + '</p><div class="rp-scroll"><table class="rp-table fr-table hr-table"><thead><tr>' +
      wHeads.map((x) => '<th scope="col">' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + vm.weeks.map(wRow).join('') + '</tbody></table></div>'
    : empty('Nothing logged in this time.'));

  const heads = ['Day', 'Slept', 'Exercise', 'Medicines', 'Symptoms'].concat(vm.tracksPain ? ['Pain'] : []);
  const row = (d) => '<tr>' + dayCell(d) +
    '<td>' + (d.shortSleep ? '<b>' + esc(d.sleep) + '</b>' : dash(d.sleep)) + '</td><td>' + dash(d.exercise) + small(d.exTypes) + '</td><td>' + dash(d.meds) + '</td><td>' + dash(d.symptoms, 'None') + '</td>' +
    (vm.tracksPain ? '<td>' + dash(d.pain) + '</td>' : '') + '</tr>';
  h += '<section class="rp-sec fr-days"><h2>Day by day</h2>' + (vm.days.length
    ? '<p class="rp-cap">Every day with something logged, oldest first. Sleep under ' + (vm.goodSleep - 2) + ' hours is in bold.' + (vm.tracksPain ? ' Pain is the worst logged that day.' : '') + '</p><div class="rp-scroll"><table class="rp-table fr-table hr-table"><thead><tr>' +
      heads.map((x) => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' + vm.days.map(row).join('') + '</tbody></table></div>'
    : empty('Nothing logged in this time.')) + '</section>';

  return '<article class="rp" aria-label="Habit log">' + h + '</article>';
}

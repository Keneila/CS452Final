/* Short topic page opened from a "See more" button. vm = { topic, backLabel, readerName } */
import { esc, svg, I, sourceLink, supporterReadNote } from './components.js';

export function TopicView(vm) {
  const t = vm.topic;
  return '<main class="screen" data-scroll="topic"><button class="btn-text back" data-act="topicClose">' + svg(I.left, 20, 'var(--pri)', 2) + 'Back to ' + esc(vm.backLabel) + '</button>' +
    '<h1 class="h1-sm">' + esc(t.title) + '</h1>' + supporterReadNote(vm.readerName) + '<p class="topic-intro">' + esc(t.intro) + '</p>' +
    '<section class="card"><h2>What can help</h2>' + t.points.map((p) => '<div class="bullet"><p>' + esc(p) + '</p></div>').join('') + '</section>' +
    '<section class="doctor"><h2>When to see a doctor</h2><p>' + esc(t.doctor) + '</p></section>' + sourceLink(t.src) +
    '<a href="#/library" style="font-size:15px;font-weight:600;min-height:40px;display:flex;align-items:center">Browse more in the Library</a><p class="small muted">General information, not medical advice. Your doctor knows your health best.</p></main>';
}

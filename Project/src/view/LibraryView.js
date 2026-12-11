/* Library: category grid, a category's articles, or one article. Built by LibraryPresenter. */
import { esc, svg, I, note, nav, sourceLink, supporterReadNote } from './components.js';

/** Category colors and the text color on each, from the theme (style.css --lib-*). */
const BANDS = ['a', 'b', 'c', 'd', 'e', 'a', 'b', 'c'].map((x) => ['var(--lib-' + x + ')', 'var(--lib-' + x + '-ink)']);

/** vm = { library, cat, sub, idx, supporterName (when a supporter is reading), backLabel (from "Learn more" links) } */
export function LibraryView(vm) {
  const cat = vm.cat, sub = vm.sub;
  const back = vm.backLabel ? '<button class="btn-text back" data-act="libBack">' + svg(I.left, 20, 'var(--pri)', 2) + 'Back to ' + esc(vm.backLabel) + '</button>' : '';
  let h;
  if (!cat) {
    h = back + '<div class="pagehead"><h1 class="h1">Library</h1><p class="sub">' + (vm.supporterName ? 'Trusted info about cycles, so you can understand what ' + esc(vm.supporterName) + ' may be going through. Pick a topic to explore.' : 'Trusted info about cycles. Pick a topic to explore.') + '</p></div><div class="libgrid">' +
      vm.library.map((c, i) => '<a class="libcard" href="#/library/' + c.id + '"><span class="libband" style="background:' + BANDS[i % BANDS.length][0] + '"></span><span class="libbody"><span class="libname">' + esc(c.name) + '</span><span class="libdesc">' + esc(c.desc) + '</span><span class="libcount">' + c.subs.length + ' topics</span></span></a>').join('') + '</div>';
  } else if (!sub) {
    const band = BANDS[vm.idx % BANDS.length];
    h = (back || '<a class="btn-text back" href="#/library">' + svg(I.left, 20, 'var(--pri)', 2) + 'Library</a>') + '<div class="cathead" style="background:' + band[0] + ';color:' + band[1] + '"><h1 style="font-size:26px;font-weight:700">' + esc(cat.name) + '</h1><p style="font-size:15px;line-height:1.45">' + esc(cat.desc) + '</p></div>' +
      cat.subs.map((x) => '<a class="subcard" href="#/library/' + cat.id + '/' + x.id + '"><span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-size:16px;font-weight:700">' + esc(x.title) + '</span><span style="font-size:14px;line-height:1.35;color:var(--muted)">' + esc(x.summary) + '</span></span>' + svg(I.right, 20, 'var(--pri)', 2) + '</a>').join('');
  } else {
    h = back + '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/library">Library</a><span aria-hidden="true" class="muted">/</span><a href="#/library/' + cat.id + '">' + esc(cat.name) + '</a></nav><h1 class="h1-sm">' + esc(sub.title) + '</h1>' + supporterReadNote(vm.supporterName) + '<p class="topic-intro" style="line-height:1.6">' + esc(sub.overview) + '</p>' +
      '<section class="card"><h2>Key points</h2>' + sub.points.map((p) => '<div class="bullet"><p>' + esc(p) + '</p></div>').join('') + '</section><h2 style="font-size:16px;font-weight:700;margin-top:4px">Learn more from trusted sources</h2>' + sub.sources.map(sourceLink).join('') +
      note('<strong>General information, not medical advice.</strong> Summaries may contain mistakes. Ask a doctor about your own health.');
  }
  return '<main class="screen" data-scroll="lib">' + h + '</main>' + nav('library');
}

/* Library screen. Content comes from ContentService (through the ContentDAO). */
import { firstName } from '../util/names.js';
import { LibraryView } from '../view/LibraryView.js';

const PAGE_NAMES = { today: 'Today', calendar: 'Calendar', insights: 'Insights', profile: 'Profile' };

export class LibraryPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const ui = app.ui;
    this.actions = {
      libBack: () => { const f = ui.libFrom; if (!f) return; ui.libFrom = null; ui.restoreTopic = f.topic || null; app.go(f.hash); }
    };
  }

  /** Called when a "Learn more" style link into the Library is tapped, so the Library can offer a way back. */
  rememberOrigin(route) {
    const ui = this.app.ui, content = this.app.content;
    const topic = route.page === 'calendar' && ui.cal && ui.cal.topic;
    const t = topic && content.topic(topic);
    ui.libFrom = { hash: location.hash || '#/today', label: t ? t.title : PAGE_NAMES[route.page] || 'previous page', topic: topic || null };
  }

  present(ctx, route) { return LibraryView(this.model(ctx, route)); }

  /** The Library's data for a route (route.a: category id, route.b: article id), shared by the
      website and the phone app. See LibraryView. */
  model(ctx, route) {
    const found = ctx.content.find(route.a, route.b), s = ctx.subject;
    return {
      library: ctx.content.library, cat: found.cat, sub: found.sub, idx: found.idx,
      supporterName: s && !ctx.own ? firstName(s) : null,
      backLabel: this.app.ui.libFrom ? this.app.ui.libFrom.label : null
    };
  }
}

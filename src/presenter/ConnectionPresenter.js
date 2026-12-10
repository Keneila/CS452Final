/* Close-relationship actions that appear on several screens: approving requests, switching whose
   cycle is shown, and leaving or removing connections. */
import { firstName } from '../util/names.js';
import { seesSymptoms, sharedSymptoms } from '../model/sharing.js';

export class ConnectionPresenter {
  /** @param {import('./AppPresenter.js').AppPresenter} app */
  constructor(app) {
    this.app = app;
    const links = app.services.links, me = () => app.ctx.me;
    const supporterName = (id) => { const l = app.ctx.ownerLinks.filter((x) => x.supporter === id)[0]; return firstName({ name: l ? l.supporterName : '' }); };
    this.actions = {
      viewAs: (el) => this.switchView(el.getAttribute('data-id')),
      cycleView: () => {
        const opts = app.ctx.viewOptions.map((o) => o.id), s = app.ctx.subject;
        if (opts.length < 2) return;
        return this.switchView(opts[(opts.indexOf(s ? s.id : '') + 1) % opts.length]);
      },
      reqView: async (el) => {
        const id = el.getAttribute('data-id');
        await links.markSeen(id, me().id);
        await this.switchView(id);
        app.go('#/today');
      },
      reqAck: async (el) => { await links.markSeen(el.getAttribute('data-id'), me().id); return app.render(); },
      linkApprove: async (el) => {
        const id = el.getAttribute('data-id'), nm = supporterName(id);
        await links.answer(me().id, id, 'approved', this.approvalChoice(id));
        delete app.ui.approveShare[id];
        return app.toast('Connected. ' + nm + ' will be told you approved.');
      },
      // Symptom chips on a request, before approving: kept in ui until Approve is tapped.
      approveShareSym: (el) => {
        const id = el.getAttribute('data-id'), v = el.getAttribute('data-v'), on = this.approvalChoice(id), i = on.indexOf(v);
        if (i > -1) on.splice(i, 1); else on.push(v);
        app.ui.approveShare[id] = on;
        return app.render();
      },
      // Symptom chips on a connection that's already approved: saved right away.
      linkShareSym: async (el) => {
        const l = app.ctx.ownerLinks.filter((x) => x.supporter === el.getAttribute('data-id'))[0];
        if (l) await links.toggleShared(me(), l, el.getAttribute('data-v'));
        return app.render();
      },
      linkDecline: async (el) => { const id = el.getAttribute('data-id'), nm = supporterName(id); await links.answer(me().id, id, 'declined'); return app.toast('Declined. ' + nm + ' will be told.'); },
      linkRemove: async (el) => { await links.remove(me().id, el.getAttribute('data-id')); return app.toast('Removed'); },
      linkLeave: async (el) => { await links.remove(el.getAttribute('data-id'), me().id); return app.toast('Disconnected'); }
    };
  }

  /** The symptoms chosen so far for a request: starts as the owner's list for new connections. */
  approvalChoice(supporterId) {
    const ui = this.app.ui, m = this.app.ctx.me;
    if (!ui.approveShare[supporterId]) ui.approveShare[supporterId] = sharedSymptoms(m.account, m.profile);
    return ui.approveShare[supporterId];
  }

  /** View model for a connection's symptom choices: { sees, items: [{ name, on }] }.
      Pending requests show the choice being made; approved ones show what's saved. */
  shareModel(link) {
    const m = this.app.ctx.me;
    if (!seesSymptoms(link.rel)) return { sees: false, items: [] };
    const chosen = link.status === 'pending' ? this.approvalChoice(link.supporter) : null;
    return { sees: true, items: this.app.services.accounts.shareSettings(m, link, chosen) };
  }

  async switchView(id) {
    const app = this.app, m = app.ctx.me, o = app.ctx.viewOptions.filter((x) => x.id === id)[0];
    await app.services.accounts.setViewing(m.id, id);
    app.ui.day = null; app.ui.cal = null;
    return app.toast('Now viewing ' + (id === m.id ? 'your cycle' : firstName(o) + '\'s cycle'));
  }
}

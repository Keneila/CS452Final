/* Close-relationship connections between someone tracking their cycle (owner) and a supporter. */
import { today } from '../util/dates.js';
import { shareChoices, sharedSymptoms } from '../model/sharing.js';

export class LinkService {
  constructor(f) {
    this.links = f.getLinkDAO();
    this.accounts = f.getAccountDAO();
  }

  /** People connected to or asking to connect to this owner (declined requests left out).
      Each link gets supporterName. */
  async forOwner(ownerId) {
    const out = [];
    for (const l of await this.links.getByOwner(ownerId)) {
      const sp = await this.accounts.getById(l.supporter);
      if (sp && l.status !== 'declined') out.push(Object.assign(l, { rel: l.rel || '', supporterName: sp.name }));
    }
    return out;
  }

  /** Everyone this supporter has asked to connect with. Each link gets ownerName. */
  async forSupporter(supporterId) {
    const out = [];
    for (const l of await this.links.getBySupporter(supporterId)) {
      const o = await this.accounts.getById(l.owner);
      if (o) out.push(Object.assign(l, { rel: l.rel || '', ownerName: o.name }));
    }
    return out;
  }

  /** Sends a request using someone's invite code. Returns '' on success or a message to show. */
  async request(supporterId, code, rel) {
    const owner = await this.accounts.findByInviteCode(code);
    if (!owner) return 'That code doesn\'t match anyone. Check for typos, or ask them to create a new code.';
    if (owner.id === supporterId) return 'That\'s your own code. Enter the code from the person you want to support.';
    const old = await this.links.get(owner.id, supporterId), nm = owner.name;
    if (old && old.status === 'pending') return 'You already sent ' + nm + ' a request. It\'s waiting for their approval.';
    if (old && old.status === 'approved') return 'You\'re already connected with ' + nm + '.';
    if (old) await this.links.delete(owner.id, supporterId);
    await this.links.create({ owner: owner.id, supporter: supporterId, rel: rel || 'Other', status: 'pending', at: today(), seen: true });
    return '';
  }

  /** The owner approves or declines. The supporter is shown the answer until they acknowledge it.
      shared: the symptoms this supporter may see estimates for, chosen while approving. */
  async answer(ownerId, supporterId, status, shared) {
    const changes = { status, seen: false, answered: today() };
    if (status === 'approved' && Array.isArray(shared)) changes.shared = shared.slice();
    await this.links.update(ownerId, supporterId, changes);
  }

  /** Turns one symptom on or off for one connection. owner is the owner's bundle (for their choices). */
  async toggleShared(owner, link, name) {
    if (shareChoices(owner.profile).indexOf(name) < 0) return;
    const on = sharedSymptoms(owner.account, owner.profile, link), i = on.indexOf(name);
    if (i > -1) on.splice(i, 1); else on.push(name);
    await this.links.update(owner.id, link.supporter, { shared: on });
  }

  async markSeen(ownerId, supporterId) { await this.links.update(ownerId, supporterId, { seen: true }); }

  /** Removes a connection or request (either side can do this). */
  async remove(ownerId, supporterId) { await this.links.delete(ownerId, supporterId); }
}

/* Loads everything the screens need about who is signed in and whose cycle they're viewing. */
export class SessionService {
  /** @param {import('./AuthService.js').AuthService} auth
      @param {import('./AccountService.js').AccountService} accounts
      @param {import('./LinkService.js').LinkService} links */
  constructor(auth, accounts, links) { this.auth = auth; this.accounts = accounts; this.links = links; }

  /**
   * @returns {Promise<object>} {
   *   me:            the signed-in person's bundle (see AccountService.loadBundle), or null
   *   ownerLinks:    people connected to me (I'm tracking)
   *   supporterLinks: people I support or asked to support
   *   openRequests:  my requests that are pending or answered but not yet acknowledged
   *   viewOptions:   [{ id, name }] everyone whose cycle I can switch to
   *   subject:       the bundle of the person whose cycle I'm viewing, or null. For someone I support
   *                  it holds only the shared summary (AccountService.loadShared)
   *   own:           whether that's me
   *   relWithSubject: how I know them ('' when it's me)
   * }
   */
  async load() {
    const s = { me: null, ownerLinks: [], supporterLinks: [], openRequests: [], viewOptions: [], subject: null, own: false, relWithSubject: '' };
    const id = await this.auth.currentAccountId();
    if (!id) return s;
    const me = await this.accounts.loadBundle(id);
    s.me = me;
    s.supporterLinks = await this.links.forSupporter(id);
    s.ownerLinks = me.type === 'cycle' ? await this.links.forOwner(id) : [];
    s.openRequests = s.supporterLinks.filter((l) => l.status === 'pending' || l.seen === false);
    const approved = s.supporterLinks.filter((l) => l.status === 'approved');
    const owners = approved.map((l) => l.owner);

    // Decide whose cycle is shown, falling back when a connection was removed.
    let viewing = me.viewing;
    if (me.type === 'support') { if (owners.indexOf(viewing) < 0) viewing = owners[0] || null; }
    else if (!(viewing && owners.indexOf(viewing) > -1)) viewing = id;
    if (viewing !== me.viewing) { await this.accounts.setViewing(id, viewing); me.viewing = viewing; }

    s.viewOptions = (me.type === 'cycle' ? [{ id, name: me.name }] : []).concat(approved.map((l) => ({ id: l.owner, name: l.ownerName })));
    if (viewing === id) { s.subject = me; s.own = true; }
    else if (viewing) {
      s.subject = await this.accounts.loadShared(viewing, id);
      const l = approved.filter((x) => x.owner === viewing)[0];
      s.relWithSubject = l ? l.rel : '';
    }
    return s;
  }
}

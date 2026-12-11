/* What each kind of close relationship sees. Rows are listed in priority order for that relationship.
     today: rows on the Today screen     cal: rows on a Calendar day     fc: rows in a Forecast day
     fertile: whether the fertile window is shown on the calendar */

export const REL_OPTS = ['Partner', 'Spouse', 'Parent', 'Friend', 'Roommate', 'Sibling', 'Other'];

const VIEWS = {
  partner: { today: ['feel', 'help', 'together', 'snack'], cal: ['feel', 'help'], fc: ['help', 'together', 'snack'], fertile: true, focus: 'how they might feel, ways to help, plans together and the fertile window' },
  parent: { today: ['supplies', 'feel', 'checkin', 'help'], cal: ['supplies', 'checkin'], fc: ['supplies', 'checkin', 'help'], fertile: false, focus: 'when their period is due, supplies to have ready and gentle ways to check in' },
  friend: { today: ['plans', 'together', 'help'], cal: ['plans', 'together'], fc: ['plans', 'together', 'help'], fertile: false, focus: 'energy for plans, ideas to do together and ways to help' },
  roommate: { today: ['supplies', 'plans', 'snack', 'help'], cal: ['supplies', 'plans'], fc: ['supplies', 'plans', 'snack'], fertile: false, focus: 'when their period is due, shared supplies and snacks, and energy levels' },
  other: { today: ['feel', 'help', 'snack', 'together'], cal: ['feel', 'help'], fc: ['help', 'snack', 'together'], fertile: false, focus: 'how they might feel and ways to help' }
};

export function relGroup(rel) { return { Partner: 'partner', Spouse: 'partner', Parent: 'parent', Friend: 'friend', Sibling: 'friend', Roommate: 'roommate' }[rel] || 'other'; }
export function viewFor(rel) { return VIEWS[relGroup(rel)]; }
/** The same focus text, worded for the person being supported. */
export function focusForOwner(rel) { return viewFor(rel).focus.replace(/\bthey\b/g, 'you').replace(/\btheir\b/g, 'your'); }
export function relPhrase(rel) { return rel && rel !== 'Other' ? 'their ' + rel.toLowerCase() : 'someone close to them'; }

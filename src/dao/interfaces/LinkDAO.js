import { notImplemented } from './notImplemented.js';

/**
 * A connection between someone tracking their cycle (owner) and a close relationship (supporter).
 * @typedef {object} Link
 * @property {string} owner         account id of the person tracking
 * @property {string} supporter     account id of the close relationship
 * @property {string} rel           how the supporter knows them, e.g. 'Partner'
 * @property {'pending'|'approved'|'declined'} status
 * @property {string} at            day the request was sent (YYYY-MM-DD)
 * @property {string} [answered]    day it was approved or declined
 * @property {boolean} seen         false until the supporter acknowledges an answer
 */

/** Interface: stores close-relationship connections. There is at most one link per owner and supporter. */
export class LinkDAO {
  /** @returns {Promise<Link[]>} */
  getByOwner(ownerId) { return notImplemented('LinkDAO', 'getByOwner'); }
  /** @returns {Promise<Link[]>} */
  getBySupporter(supporterId) { return notImplemented('LinkDAO', 'getBySupporter'); }
  /** @returns {Promise<Link|null>} */
  get(ownerId, supporterId) { return notImplemented('LinkDAO', 'get'); }
  /** @returns {Promise<void>} */
  create(link) { return notImplemented('LinkDAO', 'create'); }
  /** Updates only the fields given. @returns {Promise<void>} */
  update(ownerId, supporterId, changes) { return notImplemented('LinkDAO', 'update'); }
  /** @returns {Promise<void>} */
  delete(ownerId, supporterId) { return notImplemented('LinkDAO', 'delete'); }
}

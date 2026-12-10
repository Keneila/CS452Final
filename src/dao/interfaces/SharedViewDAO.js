import { notImplemented } from './notImplemented.js';

/** Interface: what a close relationship may see about the person they support (see
    model/sharing.js for the summary's shape). Never returns answers, check-ins or notes. */
export class SharedViewDAO {
  /** @returns {Promise<object|null>} the summary, or null if supporterId isn't an approved supporter of ownerId */
  get(ownerId, supporterId) { return notImplemented('SharedViewDAO', 'get'); }
}

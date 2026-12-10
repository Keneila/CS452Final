import { notImplemented } from './notImplemented.js';

/**
 * Read-only app content: the Library, topic pages and per-stage tips.
 * See src/data/contentSeed.js for the exact shapes.
 */
export class ContentDAO {
  /** @returns {Promise<Object<string, object>>} topic id -> { title, intro, points, doctor, src } */
  getTopics() { return notImplemented('ContentDAO', 'getTopics'); }
  /** @returns {Promise<object[]>} categories, each with subs (articles) in display order */
  getLibrary() { return notImplemented('ContentDAO', 'getLibrary'); }
  /** @returns {Promise<Object<string, object>>} stage id (p1, p2, fol, ov, early, late) -> tips */
  getStages() { return notImplemented('ContentDAO', 'getStages'); }
  /** @returns {Promise<Object<string, {path:string, label:string}>>} tip key -> Library link */
  getTipLinks() { return notImplemented('ContentDAO', 'getTipLinks'); }
}

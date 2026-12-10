import { notImplemented } from './notImplemented.js';

/** Interface: food groups a person chose by hand when the AI sorted a food wrong.
    Keys are lowercase food names, e.g. { 'turkey sandwich': ['Protein', 'Grains'] }. */
export class FoodPreferenceDAO {
  /** @returns {Promise<Object<string, string[]>>} */
  getAll(accountId) { return notImplemented('FoodPreferenceDAO', 'getAll'); }
  /** @returns {Promise<void>} */
  set(accountId, foodName, groups) { return notImplemented('FoodPreferenceDAO', 'set'); }
  /** @returns {Promise<void>} */
  remove(accountId, foodName) { return notImplemented('FoodPreferenceDAO', 'remove'); }
}

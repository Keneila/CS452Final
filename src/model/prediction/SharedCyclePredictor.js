/* The predictor a close relationship's screens use. It is built from the shared summary (see
   model/sharing.js) instead of the person's answers and check-ins, which supporters never receive,
   and answers the same questions as CyclePredictor so the screens don't need to know the difference. */
import { CyclePredictor, stageOf } from './CyclePredictor.js';
import { likelySentence } from '../sharing.js';
import { today } from '../../util/dates.js';

export class SharedCyclePredictor extends CyclePredictor {
  /** @param {object} summary from buildSharedSummary  @param {string} firstName used in the "might feel" note */
  constructor(summary, firstName) {
    super({}, {}, {});
    this.summary = summary;
    this.firstName = firstName || summary.name;
    this._model = { start: { rough: summary.rough }, starts: summary.starts, cycle: { irregular: false }, period: {}, L: summary.L, P: summary.P };
    this._habitPatterns = [];
  }

  isPaused() { return !!this.summary.paused; }

  /** Only today and later get a personal note; earlier days show the general text for the phase. */
  symptomOutlook(k, info) {
    const c = info || this.dayInfo(k), likely = k >= today() ? this.summary.likely[k] || [] : [];
    return { stage: stageOf(c), note: likely.length ? likelySentence(this.firstName, likely) : '', mine: [] };
  }
}

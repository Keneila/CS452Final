/* Builds CyclePredictors. Presenters ask this service for a predictor instead of creating one,
   so a different prediction model can be swapped in here later. */
import { CyclePredictor } from './CyclePredictor.js';
import { SharedCyclePredictor } from './SharedCyclePredictor.js';
import { PainPredictor } from './PainPredictor.js';

export class PredictionService {
  /** @param {import('../../dao/DAOFactory.js').DAOFactory} daoFactory */
  constructor(daoFactory) {
    this.profiles = daoFactory.getProfileDAO();
    this.checkins = daoFactory.getCheckinDAO();
    this.habits = daoFactory.getHabitDAO();
    this.pain = daoFactory.getPainDAO();
  }

  /** Loads a person's answers, check-ins, habits and pain log, then returns a predictor for them. */
  async forAccount(accountId) {
    const [profile, logs, habits, pain] = await Promise.all([this.profiles.get(accountId), this.checkins.getAllForAccount(accountId), this.habits.getAllForAccount(accountId), this.pain.getAllForAccount(accountId)]);
    return this.fromData(profile, logs, habits, pain);
  }

  /** Predictor from data that is already loaded. Leave habits and pain out for anyone but the person themselves. */
  fromData(profile, logs, habits, pain) { return new CyclePredictor(profile, logs, habits, undefined, pain); }

  /** Hourly pain patterns and forecasts for the person themselves, on top of their cycle predictor.
      Never for someone you support: hourly pain is not shared. */
  painFrom(cyclePredictor, painLog) { return new PainPredictor(cyclePredictor, painLog); }

  /** Predictor for someone you support, from the summary they share (model/sharing.js). */
  fromShared(summary, firstName) { return new SharedCyclePredictor(summary, firstName); }
}

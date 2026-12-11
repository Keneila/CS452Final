/* Simulated Google Calendar connection: a few sample events and tips based on the cycle.
   Turned off for now (FEATURES.calendar in src/features.js): with it off there are no events, so
   no event tips and no "Add a reminder" button anywhere. */
import { add, today } from '../util/dates.js';
import { FEATURES } from '../features.js';

export class CalendarService {
  /** Sample events keyed by day, or {} when the calendar isn't connected. */
  eventsFor(profile) {
    if (!FEATURES.calendar || !profile || !profile.cal) return {};
    const t = today(), e = {};
    e[add(t, 1)] = { time: '8:00 AM', title: 'Early class' };
    e[add(t, 5)] = { time: '10:00 AM', title: 'Exam' };
    e[add(t, 9)] = { time: '6:00 PM', title: 'Intramural game' };
    e[add(t, 13)] = { time: '7:00 AM', title: 'Early shift' };
    return e;
  }

  /** Suggestion for an event day. @param {import('../model/prediction/CyclePredictor.js').CyclePredictor} predictor */
  eventTip(predictor, k) {
    const st = predictor.stageOn(k);
    if (st === 'p1' || st === 'p2') return 'This is a predicted period day. Pack pain relief, period products and a snack, and plan a little extra rest.';
    if (st === 'late') return 'Sleep is often lighter late in your cycle. Try heading to bed early the night before.';
    if (st === 'ov' || st === 'fol') return 'Energy is often higher in this phase, so this could be a great day to take on something demanding.';
    return 'Energy is usually steady now. Eat regular meals so you stay fueled.';
  }
}

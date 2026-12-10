import { HabitDAO } from '../interfaces/HabitDAO.js';
import { dayRecordMethods } from './LocalDayRecordDAO.js';

export class LocalHabitDAO extends HabitDAO {
  constructor(store) { super(); this.store = store; }
}
Object.assign(LocalHabitDAO.prototype, dayRecordMethods('habits'));

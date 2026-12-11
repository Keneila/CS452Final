import { CheckinDAO } from '../interfaces/CheckinDAO.js';
import { dayRecordMethods } from './LocalDayRecordDAO.js';

export class LocalCheckinDAO extends CheckinDAO {
  constructor(store) { super(); this.store = store; }
}
Object.assign(LocalCheckinDAO.prototype, dayRecordMethods('checkins'));

/* Wires every service to one DAO factory. Presenters only ever see this object. */
import { AccountService } from './AccountService.js';
import { AuthService } from './AuthService.js';
import { LinkService } from './LinkService.js';
import { SessionService } from './SessionService.js';
import { CheckinService } from './CheckinService.js';
import { ContentService } from './ContentService.js';
import { CalendarService } from './CalendarService.js';
import { DataService } from './DataService.js';
import { PainService } from './PainService.js';
import { StorageService } from './StorageService.js';
import { BackupService } from './BackupService.js';
import { PredictionService } from '../model/prediction/PredictionService.js';

/** @param {import('../dao/DAOFactory.js').DAOFactory} f */
export function createServices(f) {
  const accounts = new AccountService(f), auth = new AuthService(f), links = new LinkService(f);
  const prediction = new PredictionService(f);
  const data = new DataService(f);
  return {
    accounts, auth, links, prediction,
    backup: new BackupService(f, { accounts, auth, data }),
    session: new SessionService(auth, accounts, links),
    checkins: new CheckinService(f),
    content: new ContentService(f),
    calendar: new CalendarService(),
    data,
    pain: new PainService(f),
    storage: new StorageService(f)
  };
}

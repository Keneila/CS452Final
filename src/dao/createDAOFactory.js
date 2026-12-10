/* Picks the concrete DAO factory. Change STORAGE (or pass a kind) to switch where data lives.
     'hybrid'        each person chooses at sign-up: on this device only (localStorage, no server
                     contact) or the beta (the server, with an offline copy). See HybridDAOFactory.
     'api'           the browser talks to server/index.js (npm start) for everything, online only.
     'localStorage'  browser only, no server or database (npm run start:static).
     'postgres'      server side only: server/index.js builds this one itself. */
import { LocalStorageDAOFactory } from './local/LocalStorageDAOFactory.js';
import { PostgresDAOFactory } from './postgres/PostgresDAOFactory.js';
import { ApiDAOFactory } from './api/ApiDAOFactory.js';
import { HybridDAOFactory } from './hybrid/HybridDAOFactory.js';

export const STORAGE = 'hybrid';

/** @param {'hybrid'|'api'|'localStorage'|'postgres'} [kind] @returns {import('./DAOFactory.js').DAOFactory} */
export function createDAOFactory(kind = STORAGE, options = {}) {
  switch (kind) {
    case 'hybrid': return new HybridDAOFactory(options);
    case 'api': return new ApiDAOFactory(options);
    case 'localStorage': return new LocalStorageDAOFactory(options);
    case 'postgres': return new PostgresDAOFactory(options);
    default: throw new Error('Unknown storage: ' + kind);
  }
}

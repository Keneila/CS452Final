/* Starts the app (encrypted storage -> DAO factory -> services -> MobileApp) and hands it to every
   screen through React context. useApp() redraws the calling component whenever the app changes. */
import { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { HybridDAOFactory } from '../../../src/dao/hybrid/HybridDAOFactory.js';
import { createServices } from '../../../src/service/createServices.js';
import { EncryptedDeviceStorage } from './secureStorage';
import { MobileApp } from './MobileApp';
import { AppLock } from './appLock';
import { apiBase, appFetch, PHONE_HASH_ROUNDS } from './config';
import { setHashRounds } from '../../../src/util/passwords.js';
import { colorsFor } from '../theme';

export const AppCtx = createContext(null);

/** Builds everything once. Same layers as the website's src/main.js, with phone storage. */
export async function boot() {
  setHashRounds(PHONE_HASH_ROUNDS);
  const storage = await EncryptedDeviceStorage.open();
  const factory = new HybridDAOFactory({ storage, base: apiBase(), fetch: appFetch });
  await factory.init();
  const app = new MobileApp(createServices(factory), storage);
  app.lock = new AppLock(storage, () => app.redraw());
  await app.start();
  watch(app);
  return app;
}

/** Beta accounts: check the connection again when the app comes back and every 30 seconds while
    offline. Saves any pending encrypted writes when the app goes to the background. */
function watch(app) {
  const storage = app.services.storage;
  const retry = () => { if (storage.kind() === 'cloud' && !storage.status().online) app.run(() => storage.checkConnection()); };
  AppState.addEventListener('change', (state) => {
    if (state === 'active') retry();
    if (state === 'background') app.storage.flush();
  });
  setInterval(retry, 30000);
}

/** The running MobileApp. The calling component redraws when it changes. */
export function useApp() {
  const app = useContext(AppCtx);
  const [, setVersion] = useState(0);
  useEffect(() => app.subscribe(setVersion), [app]);
  return app;
}

/** Colors for the signed-in person's theme. */
export function useColors() {
  const app = useApp();
  const me = app.ctx && app.ctx.me;
  return colorsFor(me && me.account.theme);
}

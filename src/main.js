/* Entry point: storage -> services -> presenter.
     DAO factory (src/dao)          where data is kept
     Services (src/service, src/model/prediction)   app rules; the only code that uses DAOs
     Presenters (src/presenter)     screen logic; build view models from services
     Views (src/view)               turn view models into HTML */
import { createDAOFactory } from './dao/createDAOFactory.js';
import { createServices } from './service/createServices.js';
import { AppPresenter } from './presenter/AppPresenter.js';

async function main() {
  const root = document.getElementById('app');
  try {
    const daoFactory = createDAOFactory();
    await daoFactory.init();
    await new AppPresenter(root, createServices(daoFactory)).start();
  } catch (err) {
    console.error(err);
    root.innerHTML = '<main class="screen"><h1 class="h1-sm">The app couldn\'t start</h1><p class="sub">' + String(err.message || err).replace(/[&<>]/g, '') + '</p></main>';
  }
}

/** Saves the app's own files on this device (sw.js) so it opens without internet. Needs https or
    localhost. Only app files are saved there, never personal data. */
function keepAppFilesOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      const loaded = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.indexOf(location.origin + '/') === 0);
      if (reg.active) reg.active.postMessage({ type: 'cache', urls: loaded.concat([location.origin + location.pathname]) });
    })
    .catch((e) => console.warn('The app won\'t open offline:', e));
}

main().then(keepAppFilesOffline);

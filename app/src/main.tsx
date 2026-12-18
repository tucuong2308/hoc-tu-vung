import { render } from 'preact';
import { App } from './app';
import { idbKV } from './kv';
import { createStore, startAutoSync } from './store';
import { loadSettings, saveSettings } from './settings';
import { ServicesContext, makeApiFor, now, today, type Services } from './services';
import './styles.css';

const settings = loadSettings();
// Built once so demo mode keeps its in-memory progress across calls.
const api = settings.url.trim() ? makeApiFor(settings) : null;
const store = createStore({ kv: idbKV, api: () => api, now });

const services: Services = {
  settings,
  saveSettings(s) {
    saveSettings(s);
    location.hash = '#/';
    // Reload so the API and store are rebuilt with the new configuration.
    location.reload();
  },
  makeApi: makeApiFor,
  today,
  now,
  store,
};

void store.init().then(() => {
  void store.refresh();
  void store.flush();
});
startAutoSync(store);

render(
  <ServicesContext.Provider value={services}>
    <App />
  </ServicesContext.Provider>,
  document.getElementById('app')!,
);

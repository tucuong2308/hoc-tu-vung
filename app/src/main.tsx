import { render } from 'preact';
import { App } from './app';
import { loadSettings, saveSettings } from './settings';
import { ServicesContext, makeApiFor, now, today, type Services } from './services';
import './styles.css';

const services: Services = {
  settings: loadSettings(),
  saveSettings(s) {
    saveSettings(s);
    location.hash = '#/';
    // Reload so the API and store are rebuilt with the new configuration.
    location.reload();
  },
  makeApi: makeApiFor,
  today,
  now,
};

render(
  <ServicesContext.Provider value={services}>
    <App />
  </ServicesContext.Provider>,
  document.getElementById('app')!,
);

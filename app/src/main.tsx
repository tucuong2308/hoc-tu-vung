import { render } from 'preact';
import { App } from './app';
import { idbKV } from './kv';
import { createStore, startAutoSync } from './store';
import { loadSettings, saveSettings } from './settings';
import { ServicesContext, makeApiFor, now, today, type Services } from './services';
import { createTokenCache, assessPronunciation } from './azure';
import { startRecording } from './recorder';
import { parseAssessment } from './phonemes';
import { ApiError } from './api';
import { createAudio, browserAudioDeps } from './audio';
import { registerSW } from 'virtual:pwa-register';
import './styles.css';

registerSW({ immediate: true });

const settings = loadSettings();
// Built once so demo mode keeps its in-memory progress across calls.
const api = settings.url.trim() ? makeApiFor(settings) : null;
// Shared token cache (reused by pronunciation scoring); rejects until an API is configured.
const tokens = createTokenCache(() => (api ? api.azureToken() : Promise.reject(new Error('Chưa kết nối'))));
const audio = createAudio(browserAudioDeps({ kv: idbKV, tokens }));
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
  audio,
  speech: {
    record: startRecording,
    assess: async (wav, text) => {
      if (!api) throw new ApiError('NOT_CONFIGURED', 'Chưa cấu hình Azure');
      return parseAssessment(await assessPronunciation(wav, text, await tokens.get()));
    },
  },
};

// Render after the saved data is loaded: practice screens build their session from it on first render.
void store.init().then(() => {
  render(
    <ServicesContext.Provider value={services}>
      <App />
    </ServicesContext.Provider>,
    document.getElementById('app')!,
  );
  void store.refresh();
  void store.flush();
});
startAutoSync(store);

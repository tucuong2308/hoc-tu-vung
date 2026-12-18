import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { createApi, type Api } from './api';
import { todayLocal } from './dates';
import { createDemoApi, DEMO_URL } from './demo';
import type { AppSettings } from './settings';
import type { Store } from './store';
import type { AudioPlayer } from './audio';

export interface Services {
  settings: AppSettings;
  saveSettings(s: AppSettings): void;
  makeApi(cfg: { url: string; secret: string }): Api;
  today(): string;
  now(): string;
  store: Store;
  audio: AudioPlayer;
}

export function makeApiFor(cfg: { url: string; secret: string }): Api {
  return cfg.url.trim() === DEMO_URL ? createDemoApi() : createApi(cfg);
}

export function today(): string {
  return todayLocal();
}

export function now(): string {
  return new Date().toISOString();
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('ServicesContext missing');
  return s;
}

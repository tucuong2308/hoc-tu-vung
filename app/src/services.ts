import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { createApi, type Api } from './api';
import { createDemoApi, DEMO_URL } from './demo';
import type { AppSettings } from './settings';
import type { Store } from './store';

export interface Services {
  settings: AppSettings;
  saveSettings(s: AppSettings): void;
  makeApi(cfg: { url: string; secret: string }): Api;
  today(): string;
  now(): string;
  store: Store;
}

export function makeApiFor(cfg: { url: string; secret: string }): Api {
  return cfg.url.trim() === DEMO_URL ? createDemoApi() : createApi(cfg);
}

/** Local calendar date as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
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

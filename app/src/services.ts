import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { createApi, type Api } from './api';
import { todayLocal } from './dates';
import { createDemoApi, DEMO_URL } from './demo';
import type { AppSettings } from './settings';
import type { Store } from './store';
import type { AudioPlayer } from './audio';
import type { Recording } from './recorder';
import type { Assessment } from './phonemes';

export interface SpeechService {
  record(maxMs: number): Promise<{ stop(): void; result: Promise<Recording> }>;
  assess(wav: ArrayBuffer, referenceText: string): Promise<Assessment>;
}

export interface Services {
  settings: AppSettings;
  saveSettings(s: AppSettings): void;
  makeApi(cfg: { url: string; secret: string }): Api;
  today(): string;
  now(): string;
  store: Store;
  audio: AudioPlayer;
  speech: SpeechService;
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

export interface AppSettings {
  url: string;
  secret: string;
  newPerDay: number;
}

export const DEFAULT_SETTINGS: AppSettings = { url: '', secret: '', newPerDay: 10 };

const KEY = 'settings.v1';

export function loadSettings(storage: Storage = localStorage): AppSettings {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return { ...DEFAULT_SETTINGS };
    return {
      url: typeof o.url === 'string' ? o.url : DEFAULT_SETTINGS.url,
      secret: typeof o.secret === 'string' ? o.secret : DEFAULT_SETTINGS.secret,
      newPerDay: Number.isFinite(o.newPerDay) ? o.newPerDay : DEFAULT_SETTINGS.newPerDay,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: AppSettings, storage: Storage = localStorage): void {
  storage.setItem(KEY, JSON.stringify(s));
}

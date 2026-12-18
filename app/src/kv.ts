import { get, set } from 'idb-keyval';

export interface KV {
  get<T>(k: string): Promise<T | undefined>;
  set(k: string, v: unknown): Promise<void>;
}

export const idbKV: KV = {
  get: <T,>(k: string) => get<T>(k),
  set: (k, v) => set(k, v),
};

/** In-memory KV for tests; copies values like IndexedDB does. */
export function memoryKV(): KV {
  const m = new Map<string, unknown>();
  return {
    get: async <T,>(k: string) => (m.has(k) ? (structuredClone(m.get(k)) as T) : undefined),
    set: async (k, v) => { m.set(k, structuredClone(v)); },
  };
}

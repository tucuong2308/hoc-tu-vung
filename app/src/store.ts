import type { Api } from './api';
import type { KV } from './kv';
import { normalizeSnapshot } from './parse';
import type { Progress, Snapshot } from './types';

type Status = 'active' | 'known';

export interface StoreState {
  snapshot: Snapshot;
  progress: Map<string, Progress>;
  pending: number;
  syncing: boolean;
  lastSync: string | null;
  error: string | null;
}

export interface Store {
  init(): Promise<void>;
  getState(): StoreState;
  subscribe(fn: () => void): () => void;
  refresh(): Promise<void>;
  record(p: Progress): Promise<void>;
  setStatus(word_id: string, status: Status): Promise<void>;
  flush(): Promise<void>;
  pendingCount(): number;
}

export interface StoreDeps {
  kv: KV;
  api: () => Api | null;
  now: () => string;
}

const NOT_CONNECTED = 'Chưa kết nối — vào Cài đặt';
const SNAPSHOT_KEY = 'snapshot.v1';
const PENDING_KEY = 'pending.v1';
const PENDING_STATUS_KEY = 'pendingStatus.v1';

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Per word_id the item with the newer updated_at wins; server order first, then local-only items. */
export function mergeProgress(server: Progress[], local: Progress[]): Progress[] {
  const localBy = new Map(local.map((p) => [p.word_id, p]));
  const out = server.map((s) => {
    const l = localBy.get(s.word_id);
    return l && l.updated_at > s.updated_at ? l : s;
  });
  const seen = new Set(server.map((s) => s.word_id));
  for (const l of local) if (!seen.has(l.word_id)) out.push(l);
  return out;
}

export function createStore(deps: StoreDeps): Store {
  let snapshot: Snapshot = { lessons: [], words: [], progress: [] };
  let progress = new Map<string, Progress>();
  const pending = new Map<string, Progress>();
  const pendingStatus = new Map<string, Status>();
  let syncing = false;
  let lastSync: string | null = null;
  let error: string | null = null;
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const pendingCount = () => pending.size + pendingStatus.size;
  let state: StoreState;
  const emit = () => {
    state = { snapshot, progress: new Map(progress), pending: pendingCount(), syncing, lastSync, error };
    for (const fn of [...listeners]) fn();
  };
  emit();

  const rebuildProgress = () => {
    progress = new Map(mergeProgress(snapshot.progress, [...pending.values()]).map((p) => [p.word_id, p]));
  };
  /** Applies queued statuses to the words; `earlier` entries lose to the current queue. */
  const applyStatuses = (earlier: Map<string, Status> = new Map()) => {
    const all = new Map([...earlier, ...pendingStatus]);
    if (!all.size) return;
    snapshot = { ...snapshot, words: snapshot.words.map((w) => (all.has(w.word_id) ? { ...w, status: all.get(w.word_id)! } : w)) };
  };
  const savePending = () => deps.kv.set(PENDING_KEY, [...pending.values()]);
  const savePendingStatus = () => deps.kv.set(PENDING_STATUS_KEY, [...pendingStatus]);
  const saveSnapshot = () => deps.kv.set(SNAPSHOT_KEY, snapshot);

  async function init() {
    let snap: Snapshot | undefined, pend: Progress[] | undefined, pendSt: [string, Status][] | undefined;
    try {
      [snap, pend, pendSt] = await Promise.all([
        deps.kv.get<Snapshot>(SNAPSHOT_KEY),
        deps.kv.get<Progress[]>(PENDING_KEY),
        deps.kv.get<[string, Status][]>(PENDING_STATUS_KEY),
      ]);
    } catch {
      error = 'Không đọc được dữ liệu đã lưu trên máy.';
      emit();
      return;
    }
    if (snap) snapshot = snap;
    // Keep anything recorded before init() finished; the newer item wins.
    for (const p of mergeProgress(pend ?? [], [...pending.values()])) pending.set(p.word_id, p);
    for (const [id, st] of pendSt ?? []) if (!pendingStatus.has(id)) pendingStatus.set(id, st);
    applyStatuses();
    rebuildProgress();
    emit();
  }

  async function refresh() {
    const api = deps.api();
    if (!api) {
      error = NOT_CONNECTED;
      emit();
      return;
    }
    try {
      const statusesAtStart = new Map(pendingStatus);
      const fetched = normalizeSnapshot(await api.getAll());
      // Progress confirmed while getAll was in flight must survive a stale read: newer updated_at wins.
      const ids = new Set(fetched.words.map((w) => w.word_id));
      const held = snapshot.progress.filter((p) => ids.has(p.word_id));
      snapshot = { ...fetched, progress: mergeProgress(fetched.progress, held) };
      applyStatuses(statusesAtStart);
      rebuildProgress();
      error = null;
      lastSync = deps.now();
      emit();
      await saveSnapshot();
    } catch (e) {
      error = messageOf(e);
      emit();
    }
  }

  async function record(p: Progress) {
    pending.set(p.word_id, p);
    rebuildProgress();
    emit();
    await savePending();
  }

  async function setStatus(word_id: string, status: Status) {
    // Queue and persist before calling the API, so a page killed mid-call still re-sends it.
    pendingStatus.set(word_id, status);
    snapshot = { ...snapshot, words: snapshot.words.map((w) => (w.word_id === word_id ? { ...w, status } : w)) };
    emit();
    try {
      await Promise.all([saveSnapshot(), savePendingStatus()]);
    } catch {
      error = 'Không lưu được dữ liệu trên máy.';
      emit();
    }
    const api = deps.api();
    if (!api) return;
    try {
      await api.setWordStatus(word_id, status);
    } catch {
      return; // stays queued; flush retries it
    }
    if (pendingStatus.get(word_id) !== status) return; // a newer change is queued
    pendingStatus.delete(word_id);
    emit();
    try {
      await savePendingStatus();
    } catch {
      /* the next successful write fixes the stored queue */
    }
  }

  async function send() {
    const api = deps.api();
    if (!api) {
      error = NOT_CONNECTED;
      emit();
      return;
    }
    // Snapshot what is pending and start the call before any await, so later changes stay pending.
    const sent = [...pending.values()];
    const sentStatus = [...pendingStatus];
    const saving = sent.length ? api.saveProgress(sent) : null;
    syncing = true;
    emit();
    try {
      if (saving) {
        await saving;
        for (const p of sent) if (pending.get(p.word_id)?.updated_at === p.updated_at) pending.delete(p.word_id);
        snapshot = { ...snapshot, progress: mergeProgress(snapshot.progress, sent) };
        rebuildProgress();
        await Promise.all([savePending(), saveSnapshot()]);
      }
      for (const [id, st] of sentStatus) {
        if (pendingStatus.get(id) !== st) continue; // changed meanwhile; its own call handles it
        await api.setWordStatus(id, st);
        if (pendingStatus.get(id) === st) pendingStatus.delete(id);
        await savePendingStatus();
      }
      error = null;
      lastSync = deps.now();
    } catch (e) {
      error = messageOf(e);
    } finally {
      syncing = false;
      emit();
    }
  }

  function flush(): Promise<void> {
    if (inflight) return inflight;
    if (!pendingCount()) return Promise.resolve();
    const run = send().finally(() => { inflight = null; });
    inflight = run;
    return run;
  }

  function subscribe(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }

  return { init, getState: () => state, subscribe, refresh, record, setStatus, flush, pendingCount };
}

/** Flushes pending progress every 30 s, when the network returns, and when the page is hidden. */
export function startAutoSync(store: Store, opts: { intervalMs?: number } = {}): () => void {
  const tick = () => { if (store.pendingCount() > 0) void store.flush(); };
  const onHidden = () => { if (document.visibilityState === 'hidden') tick(); };
  const timer = setInterval(tick, opts.intervalMs ?? 30_000);
  window.addEventListener('online', tick);
  document.addEventListener('visibilitychange', onHidden);
  return () => {
    clearInterval(timer);
    window.removeEventListener('online', tick);
    document.removeEventListener('visibilitychange', onHidden);
  };
}

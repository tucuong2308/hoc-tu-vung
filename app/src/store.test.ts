import { it, expect, vi } from 'vitest';
import { createStore, mergeProgress, startAutoSync } from './store';
import { memoryKV } from './kv';
import { createDemoApi } from './demo';
import { ApiError } from './api';
import { newProgress } from './types';

const P = (id: string, box: number, at: string) => ({ ...newProgress(id), box, updated_at: at });
const setup = (kv = memoryKV(), api = createDemoApi()) =>
  ({ kv, api, store: createStore({ kv, api: () => api, now: () => '2026-12-18T09:00:00.000Z' }) });

it('refresh tải dữ liệu; record rồi flush thì gửi tiến độ', async () => {
  const { store, api } = setup();
  const save = vi.spyOn(api, 'saveProgress');
  await store.init(); await store.refresh();
  expect(store.getState().snapshot.words).toHaveLength(6);
  await store.record(P('w1', 1, '2026-12-18T09:00:00.000Z'));
  expect(store.pendingCount()).toBe(1);
  await store.flush();
  expect(save).toHaveBeenCalledWith([expect.objectContaining({ word_id: 'w1', box: 1 })]);
  expect(store.pendingCount()).toBe(0);
});
it('mất mạng: tiến độ chờ gửi còn nguyên sau khi mở lại app', async () => {
  const kv = memoryKV(), api = createDemoApi();
  const save = vi.spyOn(api, 'saveProgress')
    .mockRejectedValueOnce(new ApiError('NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng.'));
  const a = setup(kv, api).store;
  await a.init(); await a.refresh();
  await a.record(P('w1', 2, '2026-12-18T09:00:00.000Z'));
  await a.flush();
  expect(a.pendingCount()).toBe(1);
  expect(a.getState().error).toMatch('Kiểm tra mạng');
  const b = setup(kv, api).store;   // mở lại app
  await b.init();
  expect(b.pendingCount()).toBe(1);
  await b.flush();
  expect(b.pendingCount()).toBe(0);
  expect(save).toHaveBeenCalledTimes(2);
});
it('thay đổi xảy ra trong lúc đang gửi thì vẫn ở trạng thái chờ gửi', async () => {
  const { store, api } = setup();
  let release!: () => void;
  vi.spyOn(api, 'saveProgress').mockImplementationOnce(() => new Promise((r) => { release = () => r(1); }));
  await store.init();
  await store.record(P('w1', 1, '2026-12-18T09:00:00.000Z'));
  const f = store.flush();
  await store.record(P('w1', 2, '2026-12-18T09:00:01.000Z'));
  release(); await f;
  expect(store.pendingCount()).toBe(1);
});
it('refresh giữ bản cục bộ mới hơn; setStatus khi mất mạng thì gửi lại sau', async () => {
  const { store, api } = setup();
  await store.init(); await store.refresh();
  await store.record(P('w1', 1, '2026-12-18T09:00:00.000Z')); await store.flush();
  await store.record(P('w1', 4, '2026-12-18T10:00:00.000Z'));
  await store.refresh();
  expect(store.getState().progress.get('w1')?.box).toBe(4);
  const set = vi.spyOn(api, 'setWordStatus').mockRejectedValueOnce(new ApiError('NETWORK', 'x'));
  await store.setStatus('w2', 'known');
  expect(store.getState().snapshot.words.find((w) => w.word_id === 'w2')?.status).toBe('known');
  await store.flush();
  expect(set).toHaveBeenCalledTimes(2);
  expect(set).toHaveBeenLastCalledWith('w2', 'known');
});
it('mergeProgress; tự đồng bộ sau 30 giây', async () => {
  expect(mergeProgress([P('w1', 1, 'a'), P('w2', 1, 'c')], [P('w1', 2, 'b'), P('w2', 2, 'b')]).map((p) => p.box)).toEqual([2, 1]);
  vi.useFakeTimers();
  const { store } = setup();
  const flush = vi.spyOn(store, 'flush');
  const stop = startAutoSync(store);
  await store.record(P('w1', 1, 'x'));
  await vi.advanceTimersByTimeAsync(30_000);
  expect(flush).toHaveBeenCalled();
  stop(); vi.useRealTimers();
});

it('refresh cũ không xoá tiến độ vừa được flush xác nhận', async () => {
  const { store, api } = setup();
  await store.init(); await store.refresh();
  await store.record(P('w1', 2, '2026-12-18T09:00:00.000Z'));
  const stale = structuredClone(await api.getAll());
  let resolveStale!: () => void;
  vi.spyOn(api, 'getAll').mockImplementationOnce(() => new Promise((r) => { resolveStale = () => r(stale); }));
  const r = store.refresh();
  await store.flush();
  resolveStale(); await r;
  expect(store.getState().progress.get('w1')?.box).toBe(2);
  expect(store.getState().snapshot.progress.map((p) => p.word_id)).toContain('w1');
});

it('setStatus xếp hàng trước khi gọi API nên còn nguyên nếu app bị tắt giữa chừng', async () => {
  const kv = memoryKV();
  const { store, api } = setup(kv);
  let release!: () => void;
  const set = vi.spyOn(api, 'setWordStatus').mockImplementationOnce(() => new Promise((r) => { release = () => r(true); }));
  await store.init(); await store.refresh();
  const p = store.setStatus('w2', 'known');
  await vi.waitFor(() => expect(set).toHaveBeenCalled());
  expect(store.pendingCount()).toBe(1);
  const b = setup(kv, api).store;
  await b.init();
  expect(b.pendingCount()).toBe(1);
  release(); await p;
  expect(store.pendingCount()).toBe(0);
});

it('setStatus thành công với giá trị cũ không xoá giá trị mới đang chờ', async () => {
  const { store, api } = setup();
  let release!: () => void;
  const set = vi.spyOn(api, 'setWordStatus')
    .mockImplementationOnce(() => new Promise((r) => { release = () => r(true); }))
    .mockRejectedValueOnce(new ApiError('NETWORK', 'x'));
  await store.init(); await store.refresh();
  const first = store.setStatus('w2', 'known');
  await vi.waitFor(() => expect(set).toHaveBeenCalledTimes(1));
  await store.setStatus('w2', 'active');
  release(); await first;
  expect(store.pendingCount()).toBe(1);
  expect(store.getState().snapshot.words.find((w) => w.word_id === 'w2')?.status).toBe('active');
});

it('flush không gửi trạng thái đã bị đổi trong lúc đang gửi', async () => {
  const { store, api } = setup();
  let release!: () => void;
  const set = vi.spyOn(api, 'setWordStatus')
    .mockRejectedValueOnce(new ApiError('NETWORK', 'x'))
    .mockRejectedValueOnce(new ApiError('NETWORK', 'x'))
    .mockImplementationOnce(() => new Promise((r) => { release = () => r(true); }))
    .mockRejectedValueOnce(new ApiError('NETWORK', 'x'));
  await store.init(); await store.refresh();
  await store.setStatus('w2', 'known');
  await store.setStatus('w3', 'known');
  const f = store.flush();
  await vi.waitFor(() => expect(set).toHaveBeenCalledTimes(3));
  await store.setStatus('w3', 'active');
  release(); await f;
  expect(set.mock.calls.filter((c) => c[0] === 'w3' && c[1] === 'known')).toHaveLength(1);
});

it('init không ném lỗi khi KV hỏng; refresh vẫn tải được dữ liệu', async () => {
  const kv = { ...memoryKV(), get: () => Promise.reject(new Error('idb')) } as unknown as ReturnType<typeof memoryKV>;
  const { store } = setup(kv);
  await expect(store.init()).resolves.toBeUndefined();
  expect(store.getState().error).toBe('Không đọc được dữ liệu đã lưu trên máy.');
  await store.refresh();
  expect(store.getState().snapshot.words).toHaveLength(6);
});

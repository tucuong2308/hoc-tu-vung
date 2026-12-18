import type { Progress, RawSnapshot } from './types';

export type ApiErrorCode = 'BAD_REQUEST' | 'BAD_SECRET' | 'NOT_CONFIGURED' | 'SERVER' | 'NETWORK' | 'BAD_RESPONSE';

export class ApiError extends Error {
  code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export interface Api {
  ping(): Promise<boolean>;
  getAll(): Promise<RawSnapshot>;
  saveProgress(items: Progress[]): Promise<number>;
  setWordStatus(word_id: string, status: 'active' | 'known'): Promise<boolean>;
  azureToken(): Promise<{ token: string; region: string; expires_in: number }>;
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export function createApi(cfg: { url: string; secret: string }, fetchFn: FetchFn = (u, i) => fetch(u, i)): Api {
  async function call<T>(action: string, data: Record<string, unknown> = {}): Promise<T> {
    let res: Response;
    try {
      res = await fetchFn(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, secret: cfg.secret, ...data }),
      });
    } catch {
      throw new ApiError('NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng.');
    }
    let body: any;
    try {
      body = JSON.parse(await res.text());
    } catch {
      body = null;
    }
    if (!body || typeof body !== 'object' || typeof body.ok !== 'boolean') {
      throw new ApiError('BAD_RESPONSE', 'Máy chủ trả dữ liệu lạ — kiểm tra URL Apps Script (phải kết thúc bằng /exec).');
    }
    if (!body.ok) throw new ApiError(body.code ?? 'SERVER', String(body.error ?? ''));
    return body.data as T;
  }

  return {
    ping: async () => (await call<{ pong: boolean }>('ping')).pong === true,
    getAll: () => call<RawSnapshot>('getAll'),
    saveProgress: async (items) => (await call<{ saved: number }>('saveProgress', { items })).saved,
    setWordStatus: async (word_id, status) =>
      (await call<{ updated: boolean }>('setWordStatus', { word_id, status })).updated,
    azureToken: () => call('azureToken'),
  };
}

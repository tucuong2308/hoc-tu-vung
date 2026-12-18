import { it, expect, vi } from 'vitest';
import { createApi } from './api';
const cfg = { url: 'https://x/exec', secret: 's' };
const reply = (body: string) => vi.fn(async (_u: string, _i: any) => new Response(body)) as any;

it('gửi POST text/plain kèm action và secret', async () => {
  const f = reply(JSON.stringify({ ok: true, data: { pong: true } }));
  expect(await createApi(cfg, f).ping()).toBe(true);
  const [url, init] = f.mock.calls[0];
  expect([url, init.method]).toEqual([cfg.url, 'POST']);
  expect(init.headers['Content-Type']).toMatch(/^text\/plain/);
  expect(JSON.parse(init.body)).toEqual({ action: 'ping', secret: 's' });
});
it('ánh xạ lỗi', async () => {
  await expect(createApi(cfg, reply('{"ok":false,"code":"BAD_SECRET","error":"Sai mã bí mật"}')).getAll())
    .rejects.toMatchObject({ code: 'BAD_SECRET', message: 'Sai mã bí mật' });
  await expect(createApi(cfg, reply('<html>')).ping()).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  const down = vi.fn(async () => { throw new TypeError('Failed to fetch'); }) as any;
  await expect(createApi(cfg, down).ping()).rejects.toMatchObject({ code: 'NETWORK' });
});

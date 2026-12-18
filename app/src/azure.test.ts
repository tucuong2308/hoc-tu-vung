import { it, expect, vi } from 'vitest';
import { createTokenCache } from './azure';
it('giữ token 540 giây, gộp các lần gọi cùng lúc, không giữ lại lỗi', async () => {
  let t = 0;
  const fetchToken = vi.fn().mockRejectedValueOnce(new Error('mạng')).mockResolvedValue({ token: 'a', region: 'r' });
  const c = createTokenCache(fetchToken, () => t);
  await expect(c.get()).rejects.toThrow('mạng');
  const [x, y] = await Promise.all([c.get(), c.get()]);
  expect(x).toEqual({ token: 'a', region: 'r' }); expect(y).toBe(x);
  expect(fetchToken).toHaveBeenCalledTimes(2);
  t = 539_999; await c.get(); expect(fetchToken).toHaveBeenCalledTimes(2);
  t = 540_000; await c.get(); expect(fetchToken).toHaveBeenCalledTimes(3);
});

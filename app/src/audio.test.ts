import { it, expect, vi } from 'vitest';
import { createAudio, ttsKey } from './audio';
const deps = (over = {}) => ({
  playUrl: vi.fn(async () => {}), playBlob: vi.fn(async () => {}),
  cacheGet: vi.fn(async () => undefined), cacheSet: vi.fn(async () => {}),
  tts: vi.fn(async () => new ArrayBuffer(4)), speakBrowser: vi.fn(async () => {}), ...over }) as any;

it('có audio_url thì chỉ phát file đó', async () => {
  const d = deps(); await createAudio(d).play('run', 'https://a/run-us.mp3');
  expect(d.playUrl).toHaveBeenCalledWith('https://a/run-us.mp3'); expect(d.tts).not.toHaveBeenCalled();
});
it('file lỗi thì dùng Azure TTS và lưu đệm theo nội dung + giọng', async () => {
  const d = deps({ playUrl: vi.fn(async () => { throw new Error('404'); }) });
  await createAudio(d).play('run', 'https://a/x.mp3');
  expect(ttsKey('run')).toBe('tts:en-US-JennyNeural:run');
  expect(d.tts).toHaveBeenCalledWith('run');
  expect(d.cacheSet).toHaveBeenCalledWith(ttsKey('run'), expect.any(ArrayBuffer));
  expect(d.playBlob).toHaveBeenCalled();
});
it('có bản đệm thì không gọi Azure; Azure lỗi thì dùng giọng trình duyệt', async () => {
  const cached = new ArrayBuffer(8);
  const d1 = deps({ cacheGet: vi.fn(async () => cached) });
  await createAudio(d1).play('hello');
  expect(d1.playBlob).toHaveBeenCalledWith(cached); expect(d1.tts).not.toHaveBeenCalled();
  const d2 = deps({ tts: vi.fn(async () => { throw new Error('offline'); }) });
  await createAudio(d2).play('hello');
  expect(d2.speakBrowser).toHaveBeenCalledWith('hello');
});
it('trình duyệt chặn tự phát (NotAllowedError) thì báo lỗi luôn, không thử cách khác', async () => {
  const d = deps({ playUrl: vi.fn(async () => { throw new DOMException('blocked', 'NotAllowedError'); }) });
  await expect(createAudio(d).play('run', 'https://a/x.mp3')).rejects.toMatchObject({ name: 'NotAllowedError' });
  expect(d.tts).not.toHaveBeenCalled(); expect(d.speakBrowser).not.toHaveBeenCalled();
});

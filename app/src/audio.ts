import type { KV } from './kv';
import { synthesize, type TokenCache } from './azure';

export interface AudioDeps {
  playUrl(url: string): Promise<void>;
  playBlob(data: ArrayBuffer): Promise<void>;
  cacheGet(key: string): Promise<ArrayBuffer | undefined>;
  cacheSet(key: string, data: ArrayBuffer): Promise<void>;
  tts(text: string): Promise<ArrayBuffer>;
  speakBrowser(text: string): Promise<void>;
}

export interface AudioPlayer {
  play(text: string, url?: string): Promise<void>;
}

const VOICE = 'en-US-JennyNeural';
export const ttsKey = (text: string, voice = VOICE) => `tts:${voice}:${text}`;

const blocked = (e: unknown) => (e as { name?: string } | null)?.name === 'NotAllowedError';

export function createAudio(d: AudioDeps): AudioPlayer {
  return {
    async play(text, url) {
      if (url) {
        try {
          return await d.playUrl(url);
        } catch (e) {
          if (blocked(e)) throw e;
        }
      }
      try {
        const key = ttsKey(text);
        let data = await d.cacheGet(key);
        if (!data) {
          data = await d.tts(text);
          await d.cacheSet(key, data);
        }
        await d.playBlob(data);
      } catch (e) {
        if (blocked(e)) throw e;
        await d.speakBrowser(text);
      }
    },
  };
}

function playSrc(src: string, revoke = false): Promise<void> {
  const a = new Audio(src);
  return new Promise((resolve, reject) => {
    a.onended = () => { if (revoke) URL.revokeObjectURL(src); resolve(); };
    a.onerror = () => { if (revoke) URL.revokeObjectURL(src); reject(new Error('Không phát được âm thanh')); };
    a.play().catch((e) => { if (revoke) URL.revokeObjectURL(src); reject(e); });
  });
}

export function browserAudioDeps({ kv, tokens }: { kv: KV; tokens: TokenCache }): AudioDeps {
  return {
    playUrl: (url) => playSrc(url),
    playBlob: (data) => playSrc(URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' })), true),
    cacheGet: (key) => kv.get<ArrayBuffer>(key),
    cacheSet: (key, data) => kv.set(key, data),
    tts: async (text) => synthesize(text, await tokens.get()),
    speakBrowser: (text) => new Promise<void>((resolve, reject) => {
      if (typeof speechSynthesis === 'undefined') return reject(new Error('Trình duyệt không hỗ trợ đọc'));
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.onend = () => resolve();
      u.onerror = () => reject(new Error('Không đọc được'));
      speechSynthesis.speak(u);
    }),
  };
}

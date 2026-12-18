import {
  SpeechConfig, SpeechSynthesizer, SpeechSynthesisOutputFormat, ResultReason,
} from 'microsoft-cognitiveservices-speech-sdk';

export interface Token { token: string; region: string }
export interface TokenCache {
  get(): Promise<Token>;
  clear(): void;
}

export function createTokenCache(
  fetchToken: () => Promise<Token>,
  now: () => number = Date.now,
  ttlMs = 540_000,
): TokenCache {
  let cached: { value: Promise<Token>; expiresAt: number } | null = null;
  return {
    get() {
      if (cached && now() < cached.expiresAt) return cached.value;
      const value = fetchToken().then(({ token, region }) => ({ token, region }));
      const entry = { value, expiresAt: now() + ttlMs };
      cached = entry;
      value.catch(() => { if (cached === entry) cached = null; });
      return value;
    },
    clear() { cached = null; },
  };
}

export function synthesize(text: string, tok: Token, voice = 'en-US-JennyNeural'): Promise<ArrayBuffer> {
  const config = SpeechConfig.fromAuthorizationToken(tok.token, tok.region);
  config.speechSynthesisVoiceName = voice;
  config.speechSynthesisOutputFormat = SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;
  const synth = new SpeechSynthesizer(config, null as never);
  return new Promise((resolve, reject) => {
    synth.speakTextAsync(
      text,
      (result) => {
        synth.close();
        if (result.reason === ResultReason.SynthesizingAudioCompleted) resolve(result.audioData);
        else reject(new Error(result.errorDetails || 'Azure TTS thất bại'));
      },
      (err) => { synth.close(); reject(new Error(String(err))); },
    );
  });
}

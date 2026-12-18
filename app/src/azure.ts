import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { NoSpeechError } from './phonemes';

const { SpeechConfig, SpeechSynthesizer, SpeechSynthesisOutputFormat, ResultReason } = sdk;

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

/** Scores a 16 kHz mono WAV against the reference text; returns Azure's raw JSON. */
export async function assessPronunciation(wav: ArrayBuffer, referenceText: string, tok: Token): Promise<unknown> {
  const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(tok.token, tok.region);
  speechConfig.speechRecognitionLanguage = 'en-US';
  const audioConfig = sdk.AudioConfig.fromWavFileInput(new File([wav], 'rec.wav', { type: 'audio/wav' }));
  const config = new sdk.PronunciationAssessmentConfig(
    referenceText,
    sdk.PronunciationAssessmentGradingSystem.HundredMark,
    sdk.PronunciationAssessmentGranularity.Phoneme,
    false,
  );
  config.phonemeAlphabet = 'IPA';
  config.nbestPhonemeCount = 5;
  const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
  config.applyTo(recognizer);
  try {
    const r = await new Promise<sdk.SpeechRecognitionResult>(
      (resolve, reject) => recognizer.recognizeOnceAsync(resolve, (e) => reject(new Error(String(e)))),
    );
    if (r.reason === sdk.ResultReason.NoMatch) throw new NoSpeechError();
    if (r.reason === sdk.ResultReason.Canceled) throw new Error(sdk.CancellationDetails.fromResult(r).errorDetails);
    return JSON.parse(r.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult));
  } finally {
    recognizer.close();
  }
}

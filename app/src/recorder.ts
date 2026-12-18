import { encodeWav, resampleLinear } from './wav';

export interface Recording { wav: ArrayBuffer; blobUrl: string }

export class MicError extends Error {
  kind: 'blocked' | 'missing' | 'unsupported';
  constructor(kind: 'blocked' | 'missing' | 'unsupported') {
    super(`mic ${kind}`);
    this.name = 'MicError';
    this.kind = kind;
  }
}

export async function startRecording(maxMs: number): Promise<{ stop(): void; result: Promise<Recording> }> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new MicError('unsupported');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new MicError('blocked');
    if (name === 'NotFoundError') throw new MicError('missing');
    throw e;
  }
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const result = new Promise<Recording>((resolve, reject) => {
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      try {
        const blob = new Blob(chunks, { type: rec.mimeType });
        const ctx = new AudioContext();
        const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
        void ctx.close();
        const samples = resampleLinear(audio.getChannelData(0), audio.sampleRate, 16000);
        resolve({ wav: encodeWav(samples, 16000), blobUrl: URL.createObjectURL(blob) });
      } catch (e) {
        reject(e);
      }
    };
  });
  rec.start();
  const timer = setTimeout(() => stop(), maxMs);
  function stop() {
    clearTimeout(timer);
    if (rec.state !== 'inactive') rec.stop();
  }
  return { stop, result };
}

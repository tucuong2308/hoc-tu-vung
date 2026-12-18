import { useMemo, useRef, useState } from 'preact/hooks';
import { useServices } from '../services';
import { href } from '../router';
import { ApiError } from '../api';
import { MicError, type Recording } from '../recorder';
import { NoSpeechError, tipFor, type Assessment } from '../phonemes';
import { AudioButton } from '../components/AudioButton';
import { newProgress, type Word } from '../types';

type Phase = 'idle' | 'starting' | 'recording' | 'scoring';

function messageFor(e: unknown): string {
  if (e instanceof MicError) {
    if (e.kind === 'blocked') return 'Hãy cho phép dùng micro trong cài đặt trình duyệt rồi thử lại.';
    if (e.kind === 'missing') return 'Không tìm thấy micro.';
    return 'Trình duyệt này không hỗ trợ thu âm.';
  }
  if (e instanceof NoSpeechError) return 'Không nghe thấy giọng bạn — thử nói to và rõ hơn.';
  if (e instanceof ApiError && e.code === 'NOT_CONFIGURED') return 'Chưa cấu hình Azure — xem README.';
  if (e instanceof ApiError && e.code === 'NETWORK') return 'Phát âm cần có mạng.';
  return `Không chấm được: ${(e as Error)?.message ?? String(e)}`;
}

export function Pronounce({ lessonId }: { lessonId: string }) {
  const { store, speech, now } = useServices();
  const words = useMemo<Word[]>(
    () => store.getState().snapshot.words.filter((w) => w.lesson_id === lessonId && w.status === 'active'),
    [],
  );
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Assessment | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);
  const handle = useRef<{ stop(): void } | null>(null);
  const word = words[index];

  if (words.length === 0) return <section><p>Bài này chưa có từ nào để luyện.</p></section>;
  if (!word) {
    return (
      <section>
        <h2>Xong!</h2>
        <a class="btn" href={href({ name: 'lesson', id: lessonId })}>Về bài học</a>
      </section>
    );
  }

  const start = async () => {
    setError(null);
    setResult(null);
    setRecording(null);
    setPhase('starting');
    try {
      const h = await speech.record(5000);
      handle.current = h;
      setPhase('recording');
      const rec = await h.result;
      setRecording(rec);
      setPhase('scoring');
      const a = await speech.assess(rec.wav, word.headword);
      const p = store.getState().progress.get(word.word_id) ?? newProgress(word.word_id);
      void store.record({ ...p, pron_last: a.overall, pron_best: Math.max(p.pron_best, a.overall), updated_at: now() });
      setResult(a);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      handle.current = null;
      setPhase('idle');
    }
  };
  const next = () => {
    setIndex(index + 1);
    setResult(null);
    setRecording(null);
    setError(null);
  };

  return (
    <section class="pronounce">
      <h2>{word.headword}</h2>
      <p>{word.ipa} <AudioButton text={word.headword} url={word.audio_url} label="Mẫu" /> Mẫu</p>
      {phase === 'recording'
        ? <button type="button" onClick={() => handle.current?.stop()}>Dừng</button>
        : <button type="button" disabled={phase !== 'idle'} onClick={() => void start()}>🎤 Chạm để nói</button>}
      {phase === 'scoring' && <p>Đang chấm…</p>}
      {error && <p class="error">{error}</p>}
      {result && (
        <div class="result">
          <p>{`Điểm: ${result.overall}`}</p>
          <p class="phonemes">
            {result.phonemes.map((p, i) => <span key={i} class={p.color}>{p.phoneme}</span>)}
          </p>
          {result.phonemes.filter((p) => p.color !== 'good' && p.heardAs).map((p, i) => {
            const tip = tipFor(p.phoneme, p.heardAs, p.isFinal);
            return (
              <p key={i}>
                <span>{`bạn đọc gần /${p.heardAs}/`}</span>
                {tip && <><br /><small>{tip}</small></>}
              </p>
            );
          })}
          <div class="row">
            {recording && <button type="button" onClick={() => void new Audio(recording.blobUrl).play()}>▶ Giọng bạn</button>}
            <button type="button" onClick={() => void start()}>Lại</button>
            <button type="button" onClick={next}>Từ tiếp</button>
          </div>
        </div>
      )}
    </section>
  );
}

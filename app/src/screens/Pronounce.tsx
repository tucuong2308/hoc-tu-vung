import { useMemo, useRef, useState } from 'preact/hooks';
import { useServices } from '../services';
import { href } from '../router';
import { ApiError } from '../api';
import { MicError, type Recording } from '../recorder';
import { NoSpeechError, tipFor, type Assessment } from '../phonemes';
import { AudioButton } from '../components/AudioButton';
import { Board } from '../components/Board';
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

  if (words.length === 0) return <section class="screen"><Board><p class="lyric">Bài này chưa có từ nào để luyện.</p></Board></section>;
  if (!word) {
    return (
      <section class="screen">
        <Board progress={1}>
          <h2 class="lyric font-bold">Xong!</h2>
          <a class="btn btn-chalk mt-6 h-12 text-base" href={href({ name: 'lesson', id: lessonId })}>Về bài học</a>
        </Board>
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
    <section class="screen">
      <Board progress={index / words.length}>
        <div class="flex items-center justify-between gap-3">
          <div lang="en">
            <h2 class="text-4xl leading-tight font-bold">{word.headword}</h2>
            <p class="mt-1 text-chalk/80">{word.ipa}</p>
          </div>
          <AudioButton text={word.headword} url={word.audio_url} label="Nghe mẫu" size="lg" />
        </div>
      </Board>
      {phase === 'recording'
        ? <button type="button" class="btn btn-error h-14 text-base" onClick={() => handle.current?.stop()}>Dừng</button>
        : <button type="button" class="btn btn-primary h-14 text-base" disabled={phase !== 'idle'} onClick={() => void start()}>🎤 Chạm để nói</button>}
      {phase === 'scoring' && <p>Đang chấm…</p>}
      {error && <p class="alert alert-error alert-soft" role="alert">{error}</p>}
      {result && (
        <div class="flex flex-col gap-3">
          <p class="text-2xl font-bold">{`Điểm: ${result.overall}`}</p>
          <p class="flex flex-wrap gap-2 text-3xl font-bold">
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
          <div class="grid grid-cols-3 gap-2">
            {recording && <button type="button" class="btn h-12" onClick={() => void new Audio(recording.blobUrl).play()}>▶ Giọng bạn</button>}
            <button type="button" class="btn h-12" onClick={() => void start()}>Lại</button>
            <button type="button" class="btn btn-primary h-12" onClick={next}>Từ tiếp</button>
          </div>
        </div>
      )}
    </section>
  );
}

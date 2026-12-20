import { useEffect, useState } from 'preact/hooks';
import { useServices } from '../services';
import { href } from '../router';
import { createSession, type Session } from '../session';
import { review, todayQueue, type Grade } from '../srs';
import { markNewIntroduced, newIntroducedToday } from '../daily';
import { newProgress } from '../types';
import { Board } from '../components/Board';
import { WordBoard, WordEnglish } from '../components/WordFront';

export function Flashcards({ lessonId }: { lessonId?: string }) {
  const { store, settings, today, now } = useServices();
  const [session] = useState<Session>(() => {
    const { snapshot, progress } = store.getState();
    const words = lessonId
      ? snapshot.words.filter((w) => w.lesson_id === lessonId && w.status === 'active')
      : todayQueue(snapshot, progress, today(), Math.max(0, settings.newPerDay - newIntroducedToday(today())));
    return createSession(words);
  });
  const [, setTick] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const word = session.current();
  const done = session.done();

  useEffect(() => { if (done) void store.flush(); }, [done]);

  if (!word) {
    return (
      <section class="screen">
        <Board progress={session.reviewed() === 0 ? 0 : 1}>
          {session.reviewed() === 0
            ? <p class="lyric">Không có thẻ nào cần ôn hôm nay.</p>
            : <h2 class="lyric font-bold">{`Xong! Đã ôn ${session.reviewed()} thẻ`}</h2>}
          <a class="btn btn-chalk mt-6 h-12 text-base" href={href({ name: 'home' })}>Về trang chủ</a>
        </Board>
      </section>
    );
  }

  const grade = (g: Grade) => {
    const p = store.getState().progress.get(word.word_id);
    if (!p || p.box === 0) markNewIntroduced(today());
    void store.record(review(p ?? newProgress(word.word_id), g, today(), now()));
    session.answer(g);
    setFlipped(false);
    setTick((t) => t + 1);
  };
  const known = () => {
    void store.setStatus(word.word_id, 'known');
    session.skip();
    setFlipped(false);
    setTick((t) => t + 1);
  };

  return (
    <section class="screen">
      <Board progress={session.reviewed() / (session.reviewed() + session.remaining())}>
        <p class="mb-4 text-chalk/80">Còn {session.remaining()} thẻ</p>
        <WordBoard word={word} />
      </Board>
      {flipped && (
        <div class="reveal border-b border-base-300 pb-5">
          <p class="text-2xl leading-snug font-bold">{word.meaning_vi}</p>
          {word.synonyms.length > 0 && <p class="mt-1 text-base-content/75">{`Đồng nghĩa: ${word.synonyms.join(', ')}`}</p>}
        </div>
      )}
      <WordEnglish word={word} />
      {flipped && word.dict.definitions.length > 0 && (
        <details>
          <summary class="flex min-h-11 cursor-pointer items-center underline underline-offset-4">Xem thêm trong từ điển</summary>
          <ul class="list-disc space-y-1 pl-5" lang="en">{word.dict.definitions.map((d, i) => <li key={i}>{d}</li>)}</ul>
          {word.dict.example && <p class="mt-2 text-base-content/75" lang="en">{word.dict.example}</p>}
          <small class="mt-2 block text-base-content/75">Nguồn: Wiktionary (CC BY-SA 3.0)</small>
        </details>
      )}
      {!flipped ? (
        <div class="actions grid-cols-[1fr_2fr]">
          <button type="button" class="btn btn-outline h-13 border-base-300 text-base font-normal" onClick={known}>Đã biết</button>
          <button type="button" class="btn btn-primary h-13 text-base" onClick={() => setFlipped(true)}>Lật thẻ</button>
        </div>
      ) : (
        <div class="actions grid-cols-3">
          <button type="button" class="btn btn-error btn-soft h-13 text-base" onClick={() => grade('again')}>Quên</button>
          <button type="button" class="btn btn-warning btn-soft h-13 text-base" onClick={() => grade('hard')}>Khó</button>
          <button type="button" class="btn btn-primary h-13 text-base" onClick={() => grade('good')}>Nhớ</button>
        </div>
      )}
    </section>
  );
}

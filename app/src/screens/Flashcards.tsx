import { useEffect, useState } from 'preact/hooks';
import { useServices } from '../services';
import { href } from '../router';
import { createSession, type Session } from '../session';
import { review, todayQueue, type Grade } from '../srs';
import { markNewIntroduced, newIntroducedToday } from '../daily';
import { newProgress } from '../types';
import { WordFront } from '../components/WordFront';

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
      <section>
        {session.reviewed() === 0 ? <p>Không có thẻ nào cần ôn hôm nay.</p> : <h2>{`Xong! Đã ôn ${session.reviewed()} thẻ`}</h2>}
        <a class="btn" href={href({ name: 'home' })}>Về trang chủ</a>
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
    <section class="card">
      <p>Còn {session.remaining()} thẻ</p>
      <WordFront word={word} />
      {!flipped ? (
        <div class="row">
          <button type="button" onClick={() => setFlipped(true)}>Lật thẻ</button>
          <button type="button" onClick={known}>Đã biết</button>
        </div>
      ) : (
        <div class="back">
          <p class="meaning">{word.meaning_vi}</p>
          {word.synonyms.length > 0 && <p>{`Đồng nghĩa: ${word.synonyms.join(', ')}`}</p>}
          {word.dict.definitions.length > 0 && (
            <details>
              <summary>Xem thêm trong từ điển</summary>
              <ul>{word.dict.definitions.map((d, i) => <li key={i}>{d}</li>)}</ul>
              {word.dict.example && <p>{word.dict.example}</p>}
              <small>Nguồn: Wiktionary (CC BY-SA 3.0)</small>
            </details>
          )}
          <div class="row">
            <button type="button" onClick={() => grade('again')}>Quên</button>
            <button type="button" onClick={() => grade('hard')}>Khó</button>
            <button type="button" onClick={() => grade('good')}>Nhớ</button>
          </div>
        </div>
      )}
    </section>
  );
}

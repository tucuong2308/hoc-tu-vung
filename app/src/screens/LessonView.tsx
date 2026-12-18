import { useState } from 'preact/hooks';
import { useStoreState } from '../hooks';
import { useServices } from '../services';
import { href } from '../router';
import { isMastered } from '../srs';
import { canPlayMatching } from '../matching';

export function LessonView({ lessonId }: { lessonId: string }) {
  const { store } = useServices();
  const state = useStoreState();
  const [showKnown, setShowKnown] = useState(false);
  const lesson = state.snapshot.lessons.find((l) => l.lesson_id === lessonId);
  const words = state.snapshot.words.filter((w) => w.lesson_id === lessonId);
  const mastered = words.filter((w) => isMastered(state.progress.get(w.word_id), w)).length;
  const shown = words.filter((w) => showKnown || w.status === 'active');
  return (
    <section>
      <h2>{lesson?.title ?? 'Bài học'}</h2>
      <p>{words.length} từ · đã thuộc {mastered}</p>
      <nav class="row">
        <a class="btn" href={href({ name: 'cards', id: lessonId })}>Flashcard</a>
        {canPlayMatching(words)
          ? <a class="btn" href={href({ name: 'match', id: lessonId })}>Nối từ</a>
          : <a class="btn disabled" aria-disabled="true">Nối từ</a>}
        <a class="btn" href={href({ name: 'spell', id: lessonId })}>Nghe-viết</a>
        <a class="btn" href={href({ name: 'speak', id: lessonId })}>Phát âm</a>
      </nav>
      <label>
        <input type="checkbox" checked={showKnown} onChange={(e) => setShowKnown((e.target as HTMLInputElement).checked)} />
        {' '}Hiện từ đã biết
      </label>
      <ul class="words">
        {shown.map((w) => (
          <li key={w.word_id}>
            <strong>{w.headword}</strong> <span>{w.meaning_vi}</span>
            {w.status === 'active' ? (
              <button onClick={() => void store.setStatus(w.word_id, 'known')}>Đã biết</button>
            ) : (
              <button onClick={() => void store.setStatus(w.word_id, 'active')}>Học lại</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

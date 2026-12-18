import { useStoreState } from '../hooks';
import { useServices } from '../services';
import { href } from '../router';
import { todayQueue, isMastered } from '../srs';
import { newIntroducedToday } from '../daily';

export function Home() {
  const { settings, today } = useServices();
  const state = useStoreState();
  const day = today();
  const limit = Math.max(0, settings.newPerDay - newIntroducedToday(day));
  const due = todayQueue(state.snapshot, state.progress, day, limit).length;
  const lessons = [...state.snapshot.lessons].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const notConnected = !settings.url.trim();
  return (
    <section>
      <div class="row">
        <h2>Ôn tập hôm nay: {due} thẻ</h2>
        <a class="btn" href={href({ name: 'review' })} aria-label="Bắt đầu ôn tập" style={due === 0 ? 'opacity:0.4' : ''}>▶</a>
      </div>
      {notConnected ? (
        <a href={href({ name: 'settings' })}>Chưa kết nối — vào Cài đặt</a>
      ) : state.error ? (
        <p class="error">{state.error}</p>
      ) : null}
      {state.pending > 0 && <p>Chưa đồng bộ: {state.pending} thay đổi</p>}
      <h3>Bài học</h3>
      <ul class="lessons">
        {lessons.map((l) => {
          const words = state.snapshot.words.filter((w) => w.lesson_id === l.lesson_id);
          const mastered = words.filter((w) => isMastered(state.progress.get(w.word_id), w)).length;
          return (
            <li key={l.lesson_id}>
              <a href={href({ name: 'lesson', id: l.lesson_id })}>{l.title}</a>
              <span>{mastered}/{words.length}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

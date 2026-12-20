import { useStoreState } from '../hooks';
import { useServices } from '../services';
import { href } from '../router';
import { todayQueue, isMastered } from '../srs';
import { newIntroducedToday } from '../daily';
import { Board } from '../components/Board';
import { Icon } from '../components/Icon';
import { Lyric } from '../components/Lyric';

export function Home() {
  const { settings, today } = useServices();
  const state = useStoreState();
  const day = today();
  const limit = Math.max(0, settings.newPerDay - newIntroducedToday(day));
  const queue = todayQueue(state.snapshot, state.progress, day, limit);
  const due = queue.length;
  const lessons = [...state.snapshot.lessons].sort((a, b) => b.created_at.localeCompare(a.created_at));

  if (!settings.url.trim()) {
    return (
      <section class="screen">
        <Board>
          <p class="lyric">Kết nối với Google Sheet của bạn để bắt đầu học.</p>
          <a class="btn btn-chalk mt-6 h-12 text-base" href={href({ name: 'settings' })}>Chưa kết nối — vào Cài đặt</a>
        </Board>
      </section>
    );
  }
  return (
    <section class="screen">
      <Board>
        {queue[0] && <div class="mb-6"><Lyric word={queue[0]} /></div>}
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 class="text-lg">Ôn tập hôm nay: {due} thẻ</h2>
          {due > 0 && <a class="btn btn-chalk h-12 px-5 text-base" href={href({ name: 'review' })}>Bắt đầu ôn tập</a>}
        </div>
      </Board>

      {state.error && <p class="alert alert-error alert-soft" role="alert">{state.error}</p>}
      {state.pending > 0 && (
        <p class="flex items-center gap-2 text-base-content/75">
          <Icon name="icon-[lucide--cloud-upload]" />
          <span>Chưa đồng bộ: {state.pending} thay đổi</span>
        </p>
      )}

      <div>
        <h3 class="text-xl font-bold">Bài học</h3>
        {lessons.length === 0 && <p class="mt-2 text-base-content/75">Chưa có bài nào. Tạo bài đầu tiên trên máy tính, rồi mở lại app này.</p>}
        <ul class="mt-1 divide-y divide-base-300">
          {lessons.map((l) => {
            const words = state.snapshot.words.filter((w) => w.lesson_id === l.lesson_id);
            const mastered = words.filter((w) => isMastered(state.progress.get(w.word_id), w)).length;
            return (
              <li key={l.lesson_id}>
                <a class="flex items-center gap-4 py-4" href={href({ name: 'lesson', id: l.lesson_id })}>
                  <div class="min-w-0 flex-1">
                    <p class="leading-snug font-bold">{l.title}</p>
                    <progress class="progress progress-primary mt-2 h-1.5" value={mastered} max={Math.max(1, words.length)} aria-label="Số từ đã thuộc" />
                  </div>
                  <span class="text-base-content/75 tabular-nums">{mastered}/{words.length}</span>
                  <Icon name="icon-[lucide--chevron-right]" class="size-5 text-base-content/50" />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

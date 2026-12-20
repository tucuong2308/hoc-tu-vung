import { useState } from 'preact/hooks';
import { useStoreState } from '../hooks';
import { useServices } from '../services';
import { href } from '../router';
import { isMastered } from '../srs';
import { canPlayMatching } from '../matching';
import { AudioButton } from '../components/AudioButton';
import { Board } from '../components/Board';
import { Icon } from '../components/Icon';

export function LessonView({ lessonId }: { lessonId: string }) {
  const { store } = useServices();
  const state = useStoreState();
  const [showKnown, setShowKnown] = useState(false);
  const lesson = state.snapshot.lessons.find((l) => l.lesson_id === lessonId);
  const words = state.snapshot.words.filter((w) => w.lesson_id === lessonId);
  const mastered = words.filter((w) => isMastered(state.progress.get(w.word_id), w)).length;
  const shown = words.filter((w) => showKnown || w.status === 'active');
  const matching = canPlayMatching(words);
  const mode = 'btn btn-ghost h-auto flex-col gap-1.5 px-1 py-3 text-base font-normal';
  return (
    <section class="screen">
      <Board progress={words.length ? mastered / words.length : 0}>
        <h2 class="text-2xl leading-snug font-bold text-balance">{lesson?.title ?? 'Bài học'}</h2>
        <p class="mt-1 text-chalk/80">{words.length} từ · đã thuộc {mastered}</p>
        <nav class="mt-5 grid grid-cols-3 gap-2" aria-label="Cách luyện">
          <a class={mode} href={href({ name: 'cards', id: lessonId })}><Icon name="icon-[lucide--gallery-vertical-end]" class="size-6" />Flashcard</a>
          {matching
            ? <a class={mode} href={href({ name: 'match', id: lessonId })}><Icon name="icon-[lucide--cable]" class="size-6" />Nối từ</a>
            : <a class={`${mode} pointer-events-none opacity-45`} aria-disabled="true"><Icon name="icon-[lucide--cable]" class="size-6" />Nối từ</a>}
          <a class={mode} href={href({ name: 'spell', id: lessonId })}><Icon name="icon-[lucide--ear]" class="size-6" />Nghe-viết</a>
        </nav>
        {!matching && words.length > 0 && <p class="mt-3 text-sm text-chalk/80">Cần ít nhất 3 từ có từ đồng nghĩa để luyện nối.</p>}
      </Board>
      <div>
        <label class="flex min-h-11 items-center justify-between gap-3">
          <span>Hiện từ đã biết</span>
          <input type="checkbox" class="toggle toggle-primary" checked={showKnown} onChange={(e) => setShowKnown((e.target as HTMLInputElement).checked)} />
        </label>
        <ul class="divide-y divide-base-300">
          {shown.map((w) => (
            <li key={w.word_id} class="flex items-center gap-1 py-3 [&>span]:-ml-3">
              <AudioButton text={w.headword} url={w.audio_url} />
              <div class={`min-w-0 flex-1 ${w.status === 'known' ? 'opacity-60' : ''}`}>
                <strong class="block text-lg leading-snug" lang="en">{w.headword}</strong>
                <span class="block leading-snug text-base-content/75">{w.meaning_vi}</span>
              </div>
              {w.status === 'active' ? (
                <button type="button" class="btn btn-outline h-11 border-base-300 font-normal" onClick={() => void store.setStatus(w.word_id, 'known')}>Đã biết</button>
              ) : (
                <button type="button" class="btn btn-outline h-11 border-base-300 font-normal" onClick={() => void store.setStatus(w.word_id, 'active')}>Học lại</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

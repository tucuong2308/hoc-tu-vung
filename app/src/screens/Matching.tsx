import { useEffect, useRef, useState } from 'preact/hooks';
import { useStoreState } from '../hooks';
import { href } from '../router';
import { buildRound } from '../matching';
import { Board } from '../components/Board';

export function Matching({ lessonId, rng = Math.random }: { lessonId: string; rng?: () => number }) {
  const state = useStoreState();
  const words = state.snapshot.words.filter((w) => w.lesson_id === lessonId);
  const [round, setRound] = useState(() => buildRound(words, 5, rng));
  const [matched, setMatched] = useState<string[]>([]); // matched right-hand answers
  const [left, setLeft] = useState<string | null>(null);
  const [shaking, setShaking] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (round.pairs.length === 0) {
    return (
      <section class="screen">
        <Board>
          <p class="lyric">Bài này chưa đủ từ đồng nghĩa để nối.</p>
          <a class="btn btn-chalk mt-6 h-12 text-base" href={href({ name: 'lesson', id: lessonId })}>Quay lại bài</a>
        </Board>
      </section>
    );
  }
  const finished = matched.length === round.pairs.length;
  const pickRight = (right: string) => {
    if (left === null) return;
    const pair = round.pairs.find((p) => p.left === left)!;
    if (pair.right === right) {
      setMatched([...matched, right]);
    } else {
      setShaking([left, right]);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShaking([]), 400);
    }
    setLeft(null);
  };
  const cls = (name: string, isMatched: boolean, extra = '') =>
    ['tile', extra, isMatched ? 'matched' : '', shaking.includes(name) ? 'shake' : ''].filter(Boolean).join(' ');
  return (
    <section class="screen">
      <Board progress={matched.length / round.pairs.length}>
        {finished ? (
          <>
            <h2 class="lyric font-bold">Hoàn thành!</h2>
            <div class="mt-6 flex flex-wrap gap-2">
              <button type="button" class="btn btn-chalk h-12 text-base"
                onClick={() => { setRound(buildRound(words, 5, rng)); setMatched([]); setLeft(null); }}>Lượt mới</button>
              <a class="btn btn-ghost h-12 text-base font-normal" href={href({ name: 'lesson', id: lessonId })}>Về bài học</a>
            </div>
          </>
        ) : (
          <p class="text-lg leading-snug">Chọn một từ bên trái, rồi chọn từ đồng nghĩa ở bên phải.</p>
        )}
      </Board>
      <div class="grid grid-cols-2 gap-3" lang="en">
        <div class="flex flex-col gap-2">
          {round.pairs.map((p) => {
            const m = matched.includes(p.right);
            return (
              <button type="button" key={p.word_id} class={cls(p.left, m, left === p.left ? 'selected' : '')} aria-disabled={m ? 'true' : undefined}
                onClick={() => { if (!m) setLeft(p.left); }}>{p.left}</button>
            );
          })}
        </div>
        <div class="flex flex-col gap-2">
          {round.rights.map((r) => {
            const m = matched.includes(r);
            return (
              <button type="button" key={r} class={cls(r, m)} aria-disabled={m ? 'true' : undefined}
                onClick={() => { if (!m) pickRight(r); }}>{r}</button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

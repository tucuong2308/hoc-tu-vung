import { useEffect, useRef, useState } from 'preact/hooks';
import { useStoreState } from '../hooks';
import { href } from '../router';
import { buildRound } from '../matching';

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
      <section>
        <p>Bài này chưa đủ từ đồng nghĩa để nối.</p>
        <a class="btn" href={href({ name: 'lesson', id: lessonId })}>Quay lại bài</a>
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
    ['match-btn', extra, isMatched ? 'matched disabled' : '', shaking.includes(name) ? 'shake' : ''].filter(Boolean).join(' ');
  return (
    <section>
      <div class="match">
        <div class="col">
          {round.pairs.map((p) => {
            const m = matched.includes(p.right);
            return (
              <button type="button" key={p.word_id} class={cls(p.left, m, left === p.left ? 'selected' : '')} aria-disabled={m ? 'true' : undefined}
                onClick={() => { if (!m) setLeft(p.left); }}>{p.left}</button>
            );
          })}
        </div>
        <div class="col">
          {round.rights.map((r) => {
            const m = matched.includes(r);
            return (
              <button type="button" key={r} class={cls(r, m)} aria-disabled={m ? 'true' : undefined}
                onClick={() => { if (!m) pickRight(r); }}>{r}</button>
            );
          })}
        </div>
      </div>
      {finished && (
        <div>
          <h2>Hoàn thành!</h2>
          <button type="button" onClick={() => { setRound(buildRound(words, 5, rng)); setMatched([]); setLeft(null); }}>Lượt mới</button>
        </div>
      )}
    </section>
  );
}

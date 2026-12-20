import { Fragment } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useServices } from '../services';
import { href } from '../router';
import { shuffle } from '../random';
import { checkAnswer, countsAsRight, initSpell, letterBank, maskView, revealNext, type SpellState } from '../spelling';
import { newProgress, type Word } from '../types';
import { Board } from '../components/Board';
import { Icon } from '../components/Icon';
import { WordEnglish } from '../components/WordFront';

type Phase = 'typing' | 'right' | 'revealed';

export function Spelling({ lessonId, rng = Math.random }: { lessonId: string; rng?: () => number }) {
  const { store, audio, now } = useServices();
  const words = useMemo<Word[]>(
    () => shuffle(store.getState().snapshot.words.filter((w) => w.lesson_id === lessonId && w.status === 'active'), rng),
    [],
  );
  const [index, setIndex] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [spell, setSpell] = useState<SpellState | null>(() => (words[0] ? initSpell(words[0].headword) : null));
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState<Phase>('typing');
  const [wrong, setWrong] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const word = words[index];
  const bank = useMemo(() => (word ? letterBank(word.headword, rng) : []), [index]);
  const finished = index >= words.length;

  const play = async () => {
    if (!word) return;
    try {
      await audio.play(word.headword, word.audio_url);
      setBlocked(false);
    } catch (e) {
      if ((e as { name?: string } | null)?.name === 'NotAllowedError') setBlocked(true);
    }
  };
  useEffect(() => { void play(); }, [index]);
  useEffect(() => { if (finished && words.length > 0) void store.flush(); }, [finished]);

  if (words.length === 0) {
    return (
      <section class="screen">
        <Board>
          <p class="lyric">Bài này chưa có từ nào để luyện.</p>
          <a class="btn btn-chalk mt-6 h-12 text-base" href={href({ name: 'lesson', id: lessonId })}>Về bài học</a>
        </Board>
      </section>
    );
  }
  if (finished || !word || !spell) {
    return (
      <section class="screen">
        <Board progress={1}>
          <h2 class="lyric font-bold">{`Xong! Đúng ${rightCount}/${words.length} từ`}</h2>
          <a class="btn btn-chalk mt-6 h-12 text-base" href={href({ name: 'lesson', id: lessonId })}>Về bài học</a>
        </Board>
      </section>
    );
  }

  const finish = (correct: boolean, next: Phase) => {
    const right = countsAsRight(spell, correct);
    const p = store.getState().progress.get(word.word_id) ?? newProgress(word.word_id);
    void store.record({ ...p, spell_total: p.spell_total + 1, spell_right: p.spell_right + (right ? 1 : 0), updated_at: now() });
    if (right) setRightCount((n) => n + 1);
    setPhase(next);
  };
  const check = () => {
    if (checkAnswer(spell, input)) { setWrong(false); finish(true, 'right'); } else setWrong(true);
  };
  const next = () => {
    const i = index + 1;
    setIndex(i);
    setSpell(words[i] ? initSpell(words[i].headword) : null);
    setInput('');
    setPhase('typing');
    setWrong(false);
  };

  return (
    <section class="screen">
      <Board progress={index / words.length}>
        <div class="flex items-center justify-between gap-3">
          <p class="text-xl leading-snug">{word.meaning_vi}</p>
          <button type="button" class="btn btn-circle btn-ghost size-14" aria-label="Nghe lại" onClick={() => void play()}>
            <Icon name="icon-[lucide--volume-2]" class="size-7" />
          </button>
        </div>
        {blocked && <p class="mt-1 text-sm text-chalk/80">Chạm vào loa để nghe</p>}
        <p data-testid="mask" class="slots mt-6" lang="en">
          {maskWords(maskView(spell)).map((w, i) => (
            <Fragment key={i}>
              {i > 0 && <span class="gap"> </span>}
              <span class="slot-word">
                {w.map((c, k) => <span key={k} class={c === "'" || c === '-' ? '' : `slot ${c === '_' ? 'empty' : ''}`}>{c}</span>)}
              </span>
            </Fragment>
          ))}
        </p>
      </Board>
      {phase === 'typing' ? (
        <>
          <label class="block">
            <span class="mb-1.5 block">Gõ từ bạn nghe</span>
            <input class={`input h-14 w-full text-xl ${wrong ? 'input-error' : ''}`} value={input} lang="en"
              autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} enterkeyhint="done"
              onInput={(e) => { setInput((e.target as HTMLInputElement).value); setWrong(false); }}
              onKeyDown={(e) => { if (e.key === 'Enter') check(); }} />
          </label>
          <div class="flex flex-wrap gap-2" lang="en">
            {bank.map((ch, i) => (
              <button type="button" key={i} class="btn size-11 border-base-300 bg-base-100 p-0 text-xl font-normal"
                onClick={() => { setInput(input + ch); setWrong(false); }}>{ch}</button>
            ))}
            <button type="button" class="btn btn-ghost h-11 px-3" aria-label="Xóa chữ cuối" disabled={!input}
              onClick={() => setInput(input.slice(0, -1))}>
              <Icon name="icon-[lucide--delete]" class="size-6" />
            </button>
          </div>
          {wrong && (
            <div class="flex items-center justify-between gap-3 text-error" role="alert">
              <p>Chưa đúng, thử lại</p>
              <button type="button" class="btn btn-ghost h-11 font-normal underline underline-offset-4"
                onClick={() => finish(false, 'revealed')}>Xem đáp án</button>
            </div>
          )}
          <div class="actions grid-cols-[1fr_2fr]">
            <button type="button" class="btn btn-outline h-13 border-base-300 text-base font-normal" onClick={() => setSpell(revealNext(spell))}>Gợi ý</button>
            <button type="button" class="btn btn-primary h-13 text-base" onClick={check}>Kiểm tra</button>
          </div>
        </>
      ) : (
        <>
          {phase === 'right'
            ? <p class="reveal text-2xl font-bold text-success">Chính xác!</p>
            : <p class="reveal text-2xl">Đáp án: <strong lang="en">{word.headword}</strong></p>}
          <WordEnglish word={word} />
          <div class="actions">
            <button type="button" class="btn btn-primary h-13 text-base" onClick={next}>Tiếp</button>
          </div>
        </>
      )}
    </section>
  );
}

/** Splits the masked letters at spaces so a phrase wraps between words, never inside one. */
function maskWords(view: string[]): string[][] {
  return view.reduce<string[][]>((acc, c) => {
    if (c === ' ') acc.push([]);
    else acc[acc.length - 1].push(c);
    return acc;
  }, [[]]);
}

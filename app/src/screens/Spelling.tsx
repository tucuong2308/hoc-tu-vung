import { useEffect, useMemo, useState } from 'preact/hooks';
import { useServices } from '../services';
import { href } from '../router';
import { shuffle } from '../random';
import { checkAnswer, countsAsRight, initSpell, letterBank, maskView, revealNext, type SpellState } from '../spelling';
import { newProgress, type Word } from '../types';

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

  if (words.length === 0) return <section><p>Bài này chưa có từ nào để luyện.</p></section>;
  if (finished || !word || !spell) {
    return (
      <section>
        <h2>{`Xong! Đúng ${rightCount}/${words.length} từ`}</h2>
        <a class="btn" href={href({ name: 'lesson', id: lessonId })}>Về bài học</a>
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
    <section class="spell">
      <p class="meaning">{word.meaning_vi}</p>
      <p data-testid="mask" class="mask">
        {maskView(spell).map((c, i) => <span key={i}>{c}</span>)}
      </p>
      {blocked && <p><small>Chạm "Nghe lại" để phát</small></p>}
      {phase === 'typing' && (
        <div>
          <label>
            Gõ từ bạn nghe
            <input value={input} autocomplete="off" autocapitalize="none" spellcheck={false}
              onInput={(e) => setInput((e.target as HTMLInputElement).value)} />
          </label>
          <div class="bank">
            {bank.map((ch, i) => <button type="button" key={i} onClick={() => setInput(input + ch)}>{ch}</button>)}
          </div>
          <div class="row">
            <button type="button" onClick={() => setSpell(revealNext(spell))}>Gợi ý</button>
            <button type="button" onClick={() => void play()}>Nghe lại</button>
            <button type="button" onClick={check}>Kiểm tra</button>
          </div>
          {wrong && (
            <p class="error">
              Chưa đúng, thử lại{' '}
              <button type="button" onClick={() => finish(false, 'revealed')}>Xem đáp án</button>
            </p>
          )}
        </div>
      )}
      {phase === 'right' && <p class="ok">Chính xác!</p>}
      {phase === 'revealed' && <p>Đáp án: <strong>{word.headword}</strong></p>}
      {phase !== 'typing' && <button type="button" onClick={next}>Tiếp</button>}
    </section>
  );
}

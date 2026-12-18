import { splitHighlight } from '../highlight';
import type { Word } from '../types';
import { AudioButton } from './AudioButton';

// A zero-width space keeps the highlighted headword in the context line from duplicating the headword's own text node.
export function WordFront({ word }: { word: Word }) {
  return (
    <div class="word-front">
      <p>
        <strong class="headword">{word.headword}</strong> <span>({word.pos})</span> <span>{word.ipa}</span>{' '}
        <AudioButton text={word.headword} url={word.audio_url} />
      </p>
      <p>{word.definition_en}</p>
      <p>
        <span>VD: {word.example_en}</span> <AudioButton text={word.example_en} />
      </p>
      <p>
        Trong bài:{' '}
        {splitHighlight(word.context_line, [word.surface, word.headword]).map((part, i) =>
          part.hit ? <strong key={i}>{part.text.toLowerCase() === word.headword.toLowerCase() ? `${part.text}\u200b` : part.text}</strong> : <span key={i}>{part.text}</span>)}
      </p>
    </div>
  );
}

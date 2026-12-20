import { splitHighlight } from '../highlight';
import type { Word } from '../types';

/** The line of the song or text the word came from, with the word itself in yellow chalk. */
export function Lyric({ word }: { word: Word }) {
  return (
    <p class="lyric" lang="en">
      {splitHighlight(word.context_line, [word.surface, word.headword]).map((part, i) =>
        // A zero-width space keeps the highlighted headword from duplicating the headword's own text node.
        part.hit
          ? <strong key={i} class="chalk-hit">{part.text.toLowerCase() === word.headword.toLowerCase() ? `${part.text}\u200b` : part.text}</strong>
          : <span key={i}>{part.text}</span>)}
    </p>
  );
}

import type { Word } from '../types';
import { AudioButton } from './AudioButton';
import { Lyric } from './Lyric';

/** Board side of a card: the line it came from, then the word and how it sounds. */
export function WordBoard({ word }: { word: Word }) {
  return (
    <div class="flex flex-col gap-5">
      <Lyric word={word} />
      <div class="flex items-end justify-between gap-3">
        <div class="min-w-0">
          <strong class="block text-4xl leading-tight break-words" lang="en">{word.headword}</strong>
          <p class="mt-1 text-chalk/80"><span lang="en">{word.ipa}</span> <span class="ml-1">({word.pos})</span></p>
        </div>
        <AudioButton text={word.headword} url={word.audio_url} size="lg" />
      </div>
    </div>
  );
}

/** English definition and example sentence. */
export function WordEnglish({ word }: { word: Word }) {
  return (
    <div class="flex flex-col gap-3" lang="en">
      <p class="text-lg leading-snug">{word.definition_en}</p>
      {word.example_en && (
        <div class="flex items-start justify-between gap-3 border-l-2 border-base-300 pl-3">
          <p class="text-base-content/75">{word.example_en}</p>
          <AudioButton text={word.example_en} label="Nghe câu ví dụ" />
        </div>
      )}
    </div>
  );
}

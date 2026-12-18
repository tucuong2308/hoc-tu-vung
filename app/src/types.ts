export interface Lesson {
  lesson_id: string;
  title: string;
  source_text: string;
  level: string;
  word_count: number;
  created_at: string;
}

export interface Word {
  word_id: string;
  lesson_id: string;
  headword: string;
  surface: string;
  pos: string;
  ipa: string;
  audio_url: string;
  definition_en: string;
  example_en: string;
  context_line: string;
  meaning_vi: string;
  synonyms: string[];
  dict: { definitions: string[]; example: string | null };
  cefr: string;
  status: 'active' | 'known';
  created_at: string;
}

export interface Progress {
  word_id: string;
  box: number;
  due: string;
  reviews: number;
  lapses: number;
  last_review: string;
  pron_best: number;
  pron_last: number;
  spell_right: number;
  spell_total: number;
  updated_at: string;
}

export interface Snapshot {
  lessons: Lesson[];
  words: Word[];
  progress: Progress[];
}

export type RawRow = Record<string, unknown>;
export type RawSnapshot = { lessons: RawRow[]; words: RawRow[]; progress: RawRow[] };

/** Raw column names of the Words tab, in Sheet order. */
export const WORD_FIELDS = [
  'word_id', 'lesson_id', 'headword', 'surface', 'pos', 'ipa', 'audio_url', 'definition_en',
  'example_en', 'context_line', 'meaning_vi', 'synonyms', 'dict_definitions', 'cefr', 'status', 'created_at',
] as const;

/** Raw column names of the Progress tab, in Sheet order. */
export const PROGRESS_FIELDS = [
  'word_id', 'box', 'due', 'reviews', 'lapses', 'last_review', 'pron_best', 'pron_last',
  'spell_right', 'spell_total', 'updated_at',
] as const;

export function newProgress(word_id: string): Progress {
  return {
    word_id, box: 0, due: '', reviews: 0, lapses: 0, last_review: '',
    pron_best: 0, pron_last: 0, spell_right: 0, spell_total: 0, updated_at: '',
  };
}

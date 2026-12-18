import type { Lesson, Progress, RawRow, RawSnapshot, Snapshot, Word } from './types';

const str = (v: unknown): string => String(v ?? '');
const num = (v: unknown): number => Number(v) || 0;

function parseJson(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function parseDict(v: unknown): Word['dict'] {
  const d = parseJson(v);
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { definitions: [], example: null };
  const o = d as { definitions?: unknown; example?: unknown };
  return { definitions: strings(o.definitions), example: typeof o.example === 'string' ? o.example : null };
}

function toLesson(r: RawRow): Lesson {
  return {
    lesson_id: str(r.lesson_id), title: str(r.title), source_text: str(r.source_text),
    level: str(r.level), word_count: num(r.word_count), created_at: str(r.created_at),
  };
}

function toWord(r: RawRow): Word {
  return {
    word_id: str(r.word_id), lesson_id: str(r.lesson_id), headword: str(r.headword), surface: str(r.surface),
    pos: str(r.pos), ipa: str(r.ipa), audio_url: str(r.audio_url), definition_en: str(r.definition_en),
    example_en: str(r.example_en), context_line: str(r.context_line), meaning_vi: str(r.meaning_vi),
    synonyms: strings(parseJson(r.synonyms)), dict: parseDict(r.dict_definitions), cefr: str(r.cefr),
    status: r.status === 'known' ? 'known' : 'active', created_at: str(r.created_at),
  };
}

function toProgress(r: RawRow): Progress {
  return {
    word_id: str(r.word_id), box: num(r.box), due: str(r.due).slice(0, 10), reviews: num(r.reviews),
    lapses: num(r.lapses), last_review: str(r.last_review), pron_best: num(r.pron_best),
    pron_last: num(r.pron_last), spell_right: num(r.spell_right), spell_total: num(r.spell_total),
    updated_at: str(r.updated_at),
  };
}

/** Turns the raw Sheet rows into typed data, dropping broken cells and orphan rows. */
export function normalizeSnapshot(raw: RawSnapshot): Snapshot {
  const lessons = (raw.lessons ?? []).map(toLesson).filter((l) => l.lesson_id);
  const lessonIds = new Set(lessons.map((l) => l.lesson_id));
  const words = (raw.words ?? []).map(toWord).filter((w) => w.word_id && lessonIds.has(w.lesson_id));
  const wordIds = new Set(words.map((w) => w.word_id));
  const progress = (raw.progress ?? []).map(toProgress).filter((p) => p.word_id && wordIds.has(p.word_id));
  return { lessons, words, progress };
}

import { ApiError, type Api } from './api';
import { PROGRESS_FIELDS, type Progress, type RawRow, type RawSnapshot } from './types';

export const DEMO_URL = 'demo';

const CREATED = '2026-12-01T00:00:00.000Z';

const SOURCE_TEXT = [
  'Two roads diverged in a yellow wood,',
  'And sorry I could not travel both',
  'And be one traveler, long I stood',
  'And looked down one as far as I could',
  'To where it bent in the undergrowth;',
  '',
  'Then took the other, as just as fair,',
  'And having perhaps the better claim,',
  'Because it was grassy and wanted wear;',
  'Though as for that the passing there',
  'Had worn them really about the same,',
  '',
  'And both that morning equally lay',
  'In leaves no step had trodden black.',
  'Oh, I kept the first for another day!',
  'Yet knowing how way leads on to way,',
  'I doubted if I should ever come back.',
  '',
  'I shall be telling this with a sigh',
  'Somewhere ages and ages hence:',
  'Two roads diverged in a wood, and I—',
  'I took the one less traveled by,',
  'And that has made all the difference.',
].join('\n');

// id, headword, surface, pos, ipa, definition_en, example_en, context_line, meaning_vi, synonyms, cefr
const WORD_TABLE: [string, string, string, string, string, string, string, string, string, string[], string][] = [
  ['w1', 'diverge', 'diverged', 'verb', '/daɪˈvɝdʒ/', 'to split and go in different directions',
    'The two paths diverge at the old bridge.', 'Two roads diverged in a yellow wood,', 'rẽ ra, tách ra',
    ['split', 'branch', 'fork'], 'B2'],
  ['w2', 'undergrowth', 'undergrowth', 'noun', '/ˈʌndɚˌɡroʊθ/', 'bushes and small plants growing under tall trees',
    'We pushed through the thick undergrowth.', 'To where it bent in the undergrowth;', 'bụi cây thấp',
    ['bushes', 'brush'], 'C1'],
  ['w3', 'tread', 'trodden', 'verb', '/trɛd/', 'to walk on or press down with your feet',
    'Be careful where you tread on the wet rocks.', 'In leaves no step had trodden black.', 'giẫm lên',
    ['step', 'walk'], 'B2'],
  ['w4', 'hence', 'hence', 'adverb', '/hɛns/', 'from this time; from now',
    'Two years hence, the town will look very different.', 'Somewhere ages and ages hence:', 'kể từ bây giờ',
    ['from now'], 'C1'],
  ['w5', 'sigh', 'sigh', 'noun', '/saɪ/', 'a long, deep breath that shows sadness, relief or tiredness',
    'She gave a long sigh and closed the book.', 'I shall be telling this with a sigh', 'tiếng thở dài',
    [], 'B2'],
  ['w6', 'fair', 'fair', 'adjective', '/fɛr/', 'pleasant, attractive or good',
    'The weather was fair all week.', 'Then took the other, as just as fair,', 'đẹp, tốt',
    ['beautiful', 'pleasant'], 'B1'],
];

export const DEMO_RAW: RawSnapshot = {
  lessons: [{
    lesson_id: 'l_demo',
    title: 'The Road Not Taken (Robert Frost)',
    source_text: SOURCE_TEXT,
    level: 'B1',
    word_count: WORD_TABLE.length,
    created_at: CREATED,
  }],
  words: WORD_TABLE.map(([id, headword, surface, pos, ipa, def, example, line, vi, syn, cefr]) => ({
    word_id: id,
    lesson_id: 'l_demo',
    headword,
    surface,
    pos,
    ipa,
    audio_url: '',
    definition_en: def,
    example_en: example,
    context_line: line,
    meaning_vi: vi,
    synonyms: JSON.stringify(syn),
    dict_definitions: '{"definitions":[],"example":null}',
    cefr,
    status: 'active',
    created_at: CREATED,
  })),
  progress: [],
};

/** In-memory API for the demo mode. Progress merges with "newer updated_at wins". */
export function createDemoApi(raw: RawSnapshot = DEMO_RAW): Api {
  const data: RawSnapshot = JSON.parse(JSON.stringify(raw));
  const pick = (p: Progress): RawRow => Object.fromEntries(PROGRESS_FIELDS.map((f) => [f, p[f]]));
  return {
    ping: async () => true,
    getAll: async () => JSON.parse(JSON.stringify(data)),
    saveProgress: async (items) => {
      let saved = 0;
      for (const item of items) {
        const i = data.progress.findIndex((r) => r.word_id === item.word_id);
        if (i < 0) {
          data.progress.push(pick(item));
          saved++;
        } else if (String(item.updated_at) > String(data.progress[i].updated_at ?? '')) {
          data.progress[i] = pick(item);
          saved++;
        }
      }
      return saved;
    },
    setWordStatus: async (word_id, status) => {
      const w = data.words.find((r) => r.word_id === word_id);
      if (!w) return false;
      w.status = status;
      return true;
    },
    azureToken: async () => {
      throw new ApiError('NOT_CONFIGURED', 'Chế độ demo không có Azure');
    },
  };
}

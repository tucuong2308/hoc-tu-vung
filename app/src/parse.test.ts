import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { normalizeSnapshot } from './parse';
import { WORD_FIELDS, PROGRESS_FIELDS } from './types';
import { DEMO_RAW } from './demo';

const code = readFileSync(resolve(import.meta.dirname, '../../apps-script/Code.js'), 'utf8');
const cols = (tab: string) =>
  [...code.match(new RegExp(tab + ':\\s*\\[([^\\]]*)\\]'))![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

it('tên cột khớp Apps Script', () => {
  expect(cols('Words')).toEqual([...WORD_FIELDS]);
  expect(cols('Progress')).toEqual([...PROGRESS_FIELDS]);
});
it('chịu được ô JSON hỏng và dòng mồ côi', () => {
  const raw = structuredClone(DEMO_RAW);
  raw.words[0].synonyms = '[oops';
  raw.words[1].dict_definitions = '{"definitions":["a",3],"example":"b"}';
  raw.words.push({ ...raw.words[2], word_id: 'w_orphan', lesson_id: 'l_gone' });
  raw.progress = [{ word_id: 'w1', box: '3', due: '2026-12-18T00:00:00.000Z' }, { word_id: 'w_deleted', box: 1 }];
  const s = normalizeSnapshot(raw);
  expect(s.words.map((w) => w.word_id)).not.toContain('w_orphan');
  expect(s.words[0].synonyms).toEqual([]);
  expect(s.words[1].dict).toEqual({ definitions: ['a'], example: 'b' });
  expect(s.progress).toEqual([expect.objectContaining({ word_id: 'w1', box: 3, due: '2026-12-18', reviews: 0 })]);
});

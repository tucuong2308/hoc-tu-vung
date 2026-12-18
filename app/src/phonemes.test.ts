import { it, expect } from 'vitest';
import { colorFor, parseAssessment, tipFor, NoSpeechError } from './phonemes';
import think from './test/fixtures/assess-think.json';
import nomatch from './test/fixtures/assess-nomatch.json';

it('màu theo điểm', () => expect([80, 79, 60, 59].map(colorFor)).toEqual(['good', 'ok', 'ok', 'bad']));
it('đọc kết quả khi "think" bị đọc thành "tink"', () => {
  const a = parseAssessment(think);
  expect(a.overall).toBe(58);
  expect(a.phonemes.map((p) => [p.phoneme, p.color, p.heardAs]))
    .toEqual([['θ', 'bad', 't'], ['ɪ', 'good', null], ['ŋ', 'ok', 'n'], ['k', 'good', null]]);
  expect(a.phonemes.map((p) => p.isFinal)).toEqual([false, false, false, true]);
  expect(() => parseAssessment(nomatch)).toThrow(NoSpeechError);
});
it('mẹo tiếng Việt', () => {
  expect(tipFor('θ', 't', false)).toContain('/θ/');
  expect(tipFor('s', null, true)).toContain('cuối');
  expect(tipFor('s', null, false)).toBeNull();
  expect(tipFor('p', 'b', false)).toBeNull();
});

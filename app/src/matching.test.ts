import { it, expect } from 'vitest';
import { buildRound, canPlayMatching } from './matching';
import { normalizeSnapshot } from './parse';
import { DEMO_RAW } from './demo';
import { makeWord } from './test/fakes';

const demo = normalizeSnapshot(DEMO_RAW).words;
const w = (headword: string, synonyms: string[]) => makeWord({ word_id: headword, headword, synonyms });

it('bài demo cho 5 cặp; bỏ từ không có đồng nghĩa', () => {
  const { pairs, rights } = buildRound(demo, 5, () => 0.3);
  expect(pairs.map((p) => p.left).sort()).toEqual(['diverge', 'fair', 'hence', 'tread', 'undergrowth']);
  for (const p of pairs) expect(demo.find((x) => x.headword === p.left)!.synonyms).toContain(p.right);
  expect([...rights].sort()).toEqual(pairs.map((p) => p.right).sort());
});
it('không trùng đáp án, không lấy headword khác làm đáp án, vẫn ghép được khi hai từ chung đồng nghĩa', () => {
  const words = [w('a', ['step']), w('b', ['step', 'walk']), w('big', ['large', 'huge']), w('large', ['big']), w('c', ['x'])];
  for (const r of [0, 0.5, 0.99]) {
    const right = Object.fromEntries(buildRound(words, 5, () => r).pairs.map((p) => [p.left, p.right]));
    expect(right).toEqual({ a: 'step', b: 'walk', big: 'huge', c: 'x' });
  }
});
it('dưới 3 cặp thì không chơi; tối đa size cặp', () => {
  expect(buildRound([w('a', ['x']), w('b', ['y'])]).pairs).toEqual([]);
  expect(canPlayMatching([w('a', ['x']), w('b', ['y'])])).toBe(false);
  const many = 'abcdefgh'.split('').map((h) => w(h, [h + 'x']));
  expect(buildRound(many, 5).pairs).toHaveLength(5);
  expect(canPlayMatching(many)).toBe(true);
});

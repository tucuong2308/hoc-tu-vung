import { it, expect } from 'vitest';
import { createSession } from './session';
import { makeWord } from './test/fakes';
it('Quên đưa thẻ về cuối phiên; skip (Đã biết) bỏ thẻ mà không tính lượt ôn', () => {
  const s = createSession(['a', 'b', 'c'].map((id) => makeWord({ word_id: id })));
  s.answer('again'); expect(s.current()?.word_id).toBe('b');
  s.answer('good'); s.skip(); expect(s.current()?.word_id).toBe('a');
  s.answer('hard'); expect(s.done()).toBe(true);
  expect(s.reviewed()).toBe(3);
});

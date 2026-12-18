import { it, expect } from 'vitest';
import { newIntroducedToday, markNewIntroduced } from './daily';
it('đếm số thẻ mới đã học theo từng ngày', () => {
  markNewIntroduced('2026-12-18'); markNewIntroduced('2026-12-18');
  expect(newIntroducedToday('2026-12-18')).toBe(2);
  expect(newIntroducedToday('2026-12-19')).toBe(0);
});

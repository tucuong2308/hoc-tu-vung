import { it, expect } from 'vitest';
import { initSpell, revealNext, maskView, checkAnswer, letterBank, countsAsRight } from './spelling';

it('ô trống: chữ đầu hiện sẵn, khoảng trắng của cụm từ hiện sẵn', () => {
  expect(maskView(initSpell('reckless'))).toEqual(['r', '_', '_', '_', '_', '_', '_', '_']);
  expect(maskView(initSpell('give up'))).toEqual(['g', '_', '_', '_', ' ', '_', '_']);
});
it('Gợi ý mở thêm một chữ, không vượt quá độ dài', () => {
  let s = revealNext(initSpell('give up'));
  expect(maskView(s)).toEqual(['g', 'i', '_', '_', ' ', '_', '_']);
  expect(s.hintsUsed).toBe(1);
  for (let i = 0; i < 10; i++) s = revealNext(s);
  expect(maskView(s).join('')).toBe('give up');
});
it('so đáp án không phân biệt hoa thường, khoảng trắng thừa, kiểu nháy', () => {
  expect(checkAnswer(initSpell("don't"), ' Don’t ')).toBe(true);
  expect(checkAnswer(initSpell('give up'), '  Give  Up')).toBe(true);
  expect(checkAnswer(initSpell('reckless'), 'reckles')).toBe(false);
});
it('bàn phím chữ; chỉ tính đúng khi không dùng gợi ý', () => {
  const bank = letterBank('give up', () => 0);
  expect(bank).toHaveLength(9);
  for (const ch of 'giveup') expect(bank).toContain(ch);
  expect(countsAsRight(initSpell('a'), true)).toBe(true);
  expect(countsAsRight(revealNext(initSpell('ab')), true)).toBe(false);
  expect(countsAsRight(initSpell('a'), false)).toBe(false);
});

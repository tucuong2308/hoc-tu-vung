import { it, expect } from 'vitest';
import { review, isMastered, todayQueue, INTERVALS } from './srs';
import { addDays } from './dates';
import { newProgress } from './types';
import { makeWord, makeLesson } from './test/fakes';

const T = '2026-12-18', NOW = '2026-12-18T09:00:00.000Z';
const at = (box: number, p = {}) => ({ ...newProgress('w'), box, ...p });

it('addDays qua năm mới', () => expect(addDays('2026-12-30', 3)).toBe('2027-01-02'));
it('Nhớ: lên một hộp, hẹn theo khoảng cách của hộp mới', () => {
  expect([0, 1, 2, 3, 4, 5].map((b) => { const r = review(at(b), 'good', T, NOW); return [r.box, r.due]; }))
    .toEqual([[1, '2026-12-19'], [2, '2026-12-21'], [3, '2026-12-25'], [4, '2027-01-01'], [5, '2027-01-17'], [5, '2027-01-17']]);
  expect(INTERVALS).toEqual({ 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 });
});
it('Quên và Khó', () => {
  expect(review(at(3), 'again', T, NOW)).toMatchObject({ box: 1, due: T, lapses: 1, reviews: 1, last_review: NOW, updated_at: NOW });
  expect(review(at(0), 'hard', T, NOW)).toMatchObject({ box: 1, due: '2026-12-19' });
  expect(review(at(3), 'hard', T, NOW)).toMatchObject({ box: 3, due: '2026-12-19' });
});
it('isMastered: hộp 4 trở lên hoặc đã biết', () => {
  expect(isMastered(at(4), makeWord())).toBe(true);
  expect(isMastered(at(3), makeWord())).toBe(false);
  expect(isMastered(undefined, makeWord({ status: 'known' }))).toBe(true);
});
it('todayQueue: thẻ đến hạn trước, rồi thẻ mới của bài cũ trước, có giới hạn thẻ mới', () => {
  const lessons = [makeLesson({ lesson_id: 'new', created_at: '2026-12-10T00:00:00.000Z' }),
                   makeLesson({ lesson_id: 'old', created_at: '2026-12-01T00:00:00.000Z' })];
  const w = (id: string, lesson_id: string, status: 'active' | 'known' = 'active') => makeWord({ word_id: id, lesson_id, status });
  const words = [w('n1', 'new'), w('n2', 'new'), w('o1', 'old'), w('o2', 'old'), w('o3', 'old'),
                 w('due', 'new'), w('later', 'old'), w('k', 'old', 'known')];
  const progress = new Map([['due', at(2, { word_id: 'due', due: '2026-12-17' })],
                            ['later', at(2, { word_id: 'later', due: '2026-12-20' })]]);
  expect(todayQueue({ lessons, words, progress: [] }, progress, T, 4).map((x) => x.word_id))
    .toEqual(['due', 'o1', 'o2', 'o3', 'n1']);
});

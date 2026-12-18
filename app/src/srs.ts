import { addDays } from './dates';
import type { Progress, Snapshot, Word } from './types';

export const INTERVALS: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
export type Grade = 'again' | 'hard' | 'good';

export function review(p: Progress, g: Grade, today: string, now: string): Progress {
  const base = { ...p, reviews: p.reviews + 1, last_review: now, updated_at: now };
  if (g === 'again') return { ...base, box: 1, due: today, lapses: p.lapses + 1 };
  if (g === 'hard') return { ...base, box: Math.max(1, p.box), due: addDays(today, 1) };
  const box = Math.min(5, p.box + 1);
  return { ...base, box, due: addDays(today, INTERVALS[box]) };
}

export function isMastered(p: Progress | undefined, w: Word): boolean {
  return w.status === 'known' || (p?.box ?? 0) >= 4;
}

export function todayQueue(s: Snapshot, progress: Map<string, Progress>, today: string, newLimit: number): Word[] {
  const active = s.words.filter((w) => w.status === 'active');
  const due = active
    .filter((w) => { const p = progress.get(w.word_id); return !!p && p.box >= 1 && p.due <= today; })
    .sort((a, b) => progress.get(a.word_id)!.due.localeCompare(progress.get(b.word_id)!.due));
  const created = new Map(s.lessons.map((l) => [l.lesson_id, l.created_at]));
  const fresh = active
    .filter((w) => (progress.get(w.word_id)?.box ?? 0) === 0)
    .map((w, i) => ({ w, i }))
    .sort((a, b) => (created.get(a.w.lesson_id) ?? '').localeCompare(created.get(b.w.lesson_id) ?? '') || a.i - b.i)
    .slice(0, Math.max(0, newLimit))
    .map((x) => x.w);
  return [...due, ...fresh];
}

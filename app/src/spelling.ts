import { shuffle } from './random';

export interface SpellState { answer: string; revealed: number; hintsUsed: number }

const KEEP = new Set([' ', "'", '-']);

export function normalizeAnswer(s: string): string {
  return s.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
}

export function initSpell(answer: string): SpellState {
  return { answer, revealed: 1, hintsUsed: 0 };
}

const letters = (answer: string) => [...answer].filter((c) => !KEEP.has(c));

export function revealNext(s: SpellState): SpellState {
  if (s.revealed >= letters(s.answer).length) return s;
  return { ...s, revealed: s.revealed + 1, hintsUsed: s.hintsUsed + 1 };
}

export function maskView(s: SpellState): string[] {
  let k = 0;
  return [...s.answer].map((c) => {
    if (KEEP.has(c)) return c;
    return k++ < s.revealed ? c : '_';
  });
}

export function checkAnswer(s: SpellState, input: string): boolean {
  return normalizeAnswer(input) === normalizeAnswer(s.answer);
}

export function letterBank(answer: string, rng: () => number = Math.random, extra = 3): string[] {
  const base = letters(answer.toLowerCase());
  const noise = Array.from({ length: extra }, () => String.fromCharCode(97 + Math.floor(rng() * 26)));
  return shuffle([...base, ...noise], rng);
}

export function countsAsRight(s: SpellState, correct: boolean): boolean {
  return correct && s.hintsUsed === 0;
}

import type { Grade } from './srs';
import type { Word } from './types';

export interface Session {
  current(): Word | null;
  answer(g: Grade): void;
  skip(): void;
  done(): boolean;
  reviewed(): number;
  remaining(): number;
}

export function createSession(words: Word[]): Session {
  const queue = [...words];
  let count = 0;
  return {
    current: () => queue[0] ?? null,
    answer(g) {
      const w = queue.shift();
      if (!w) return;
      count++;
      if (g === 'again') queue.push(w);
    },
    skip() { queue.shift(); },
    done: () => queue.length === 0,
    reviewed: () => count,
    remaining: () => queue.length,
  };
}

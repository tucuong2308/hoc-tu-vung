import { shuffle } from './random';
import type { Word } from './types';

export interface MatchPair { word_id: string; left: string; right: string }

/** Kuhn bipartite matching: each item needs a distinct option. Returns item index -> option, or null. */
function matchAll(options: string[][]): (string | null)[] | null {
  const owner = new Map<string, number>();
  const assigned: (string | null)[] = options.map(() => null);
  const tryAssign = (i: number, seen: Set<string>): boolean => {
    for (const o of options[i]) {
      if (seen.has(o)) continue;
      seen.add(o);
      const cur = owner.get(o);
      if (cur === undefined || tryAssign(cur, seen)) {
        owner.set(o, i);
        assigned[i] = o;
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < options.length; i++) if (!tryAssign(i, new Set())) return null;
  return assigned;
}

export function buildRound(words: Word[], size = 5, rng: () => number = Math.random): { pairs: MatchPair[]; rights: string[] } {
  const heads = new Set(words.map((w) => w.headword.toLowerCase()));
  const cands = words
    .filter((w) => w.status === 'active')
    .map((w) => ({ w, syn: w.synonyms.filter((s) => !heads.has(s.toLowerCase())) }))
    .filter((c) => c.syn.length > 0);
  let chosen: typeof cands = [];
  let best: (string | null)[] = [];
  for (const c of shuffle(cands, rng)) {
    if (chosen.length >= size) break;
    const m = matchAll([...chosen, c].map((x) => x.syn));
    if (m) { chosen = [...chosen, c]; best = m; }
  }
  if (chosen.length < 3) return { pairs: [], rights: [] };
  const pairs = chosen.map((c, i) => ({ word_id: c.w.word_id, left: c.w.headword, right: best[i] as string }));
  return { pairs, rights: shuffle(pairs.map((p) => p.right), rng) };
}

export function canPlayMatching(words: Word[]): boolean {
  return buildRound(words, 5).pairs.length >= 3;
}

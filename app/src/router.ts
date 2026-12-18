import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'review' }
  | { name: 'lesson' | 'cards' | 'match' | 'spell' | 'speak'; id: string };

const LESSON_SUBROUTES = ['cards', 'match', 'spell', 'speak'] as const;

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'settings' && parts.length === 1) return { name: 'settings' };
  if (parts[0] === 'review' && parts.length === 1) return { name: 'review' };
  if (parts[0] === 'lesson' && parts[1]) {
    let id: string;
    try {
      id = decodeURIComponent(parts[1]);
    } catch {
      return { name: 'home' };
    }
    if (parts.length === 2) return { name: 'lesson', id };
    const sub = parts[2] as (typeof LESSON_SUBROUTES)[number];
    if (parts.length === 3 && LESSON_SUBROUTES.includes(sub)) return { name: sub, id };
  }
  return { name: 'home' };
}

export function href(r: Route): string {
  switch (r.name) {
    case 'home': return '#/';
    case 'settings': return '#/settings';
    case 'review': return '#/review';
    case 'lesson': return `#/lesson/${encodeURIComponent(r.id)}`;
    default: return `#/lesson/${encodeURIComponent(r.id)}/${r.name}`;
  }
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parseRoute(hash);
}

import { it, expect } from 'vitest';
import { parseRoute, href, type Route } from './router';
it('parseRoute và href là nghịch đảo của nhau', () => {
  const routes: Route[] = [{ name: 'home' }, { name: 'settings' }, { name: 'review' }, { name: 'lesson', id: 'l 1' },
    { name: 'cards', id: 'l1' }, { name: 'match', id: 'l1' }, { name: 'spell', id: 'l1' }, { name: 'speak', id: 'l1' }];
  for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
  expect(href({ name: 'cards', id: 'l1' })).toBe('#/lesson/l1/cards');
  expect(parseRoute('#/nope')).toEqual({ name: 'home' });
  expect(parseRoute('')).toEqual({ name: 'home' });
});

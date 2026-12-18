import { it, expect } from 'vitest';
import { splitHighlight } from './highlight';
it('tô đậm đúng từ, không phân biệt hoa thường hay kiểu nháy, không bắt nửa từ', () => {
  expect(splitHighlight('Two roads diverged in a yellow wood', ['diverged'])).toEqual([
    { text: 'Two roads ', hit: false }, { text: 'diverged', hit: true }, { text: ' in a yellow wood', hit: false }]);
  expect(splitHighlight('I don’t know', ["don't"]).find((p) => p.hit)?.text).toBe('don’t');
  expect(splitHighlight('Diverged roads', ['diverged'])[0]).toEqual({ text: 'Diverged', hit: true });
  expect(splitHighlight('An affair to remember', ['fair'])).toEqual([{ text: 'An affair to remember', hit: false }]);
  expect(splitHighlight('I ran away', ['run', 'ran']).find((p) => p.hit)?.text).toBe('ran');
});

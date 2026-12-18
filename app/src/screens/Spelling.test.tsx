import { it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Spelling } from './Spelling';
import { demoServices, renderWith } from '../test/fakes';

it('tự phát audio; đúng thì tính đúng; dùng gợi ý thì không tính đúng', async () => {
  const s = await demoServices();
  const record = vi.spyOn(s.store, 'record');
  renderWith(<Spelling lessonId="l_demo" rng={() => 0.99} />, s);   // rng 0.99 thì giữ nguyên thứ tự
  const type = (v: string) => fireEvent.input(screen.getByLabelText('Gõ từ bạn nghe'), { target: { value: v } });
  expect(s.audio.play).toHaveBeenCalledWith('diverge', '');
  expect(screen.getByText('rẽ ra, tách ra')).toBeInTheDocument();
  expect(screen.getByTestId('mask').textContent).toBe('d______');
  type('x'); fireEvent.click(screen.getByText('Kiểm tra'));
  expect(screen.getByText('Chưa đúng, thử lại')).toBeInTheDocument();
  type('Diverge'); fireEvent.click(screen.getByText('Kiểm tra'));
  expect(screen.getByText('Chính xác!')).toBeInTheDocument();
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w1', spell_right: 1, spell_total: 1 }));
  fireEvent.click(screen.getByText('Tiếp'));
  fireEvent.click(screen.getByText('Gợi ý'));
  type('undergrowth'); fireEvent.click(screen.getByText('Kiểm tra'));
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w2', spell_right: 0, spell_total: 1 }));
});

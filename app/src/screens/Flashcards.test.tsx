import { it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Flashcards } from './Flashcards';
import { demoServices, renderWith } from '../test/fakes';

const flipAnd = (grade: string) => { fireEvent.click(screen.getByText('Lật thẻ')); fireEvent.click(screen.getByText(grade)); };

it('lật thẻ, chấm Nhớ, Quên đưa thẻ về cuối, xong thì gửi tiến độ', async () => {
  const s = await demoServices();
  const record = vi.spyOn(s.store, 'record'); const flush = vi.spyOn(s.store, 'flush');
  renderWith(<Flashcards lessonId="l_demo" />, s);
  expect(screen.getByText('diverge')).toBeInTheDocument();
  expect(screen.getByText('diverged').tagName).toBe('STRONG');
  fireEvent.click(screen.getByText('Lật thẻ'));
  expect(screen.getByText('rẽ ra, tách ra')).toBeInTheDocument();
  expect(screen.getByText('Đồng nghĩa: split, branch, fork')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Nhớ'));
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w1', box: 1, due: '2026-12-19' }));
  expect(screen.getByText('undergrowth')).toBeInTheDocument();
  flipAnd('Quên');                                   // undergrowth xuống cuối phiên
  for (let i = 0; i < 5; i++) flipAnd('Nhớ');
  expect(await screen.findByText('Xong! Đã ôn 7 thẻ')).toBeInTheDocument();
  expect(flush).toHaveBeenCalled();
});
it('Ôn tập hôm nay: giới hạn thẻ mới; Đã biết bỏ thẻ', async () => {
  const s = await demoServices({ settings: { url: 'demo', secret: '', newPerDay: 2 } });
  const setStatus = vi.spyOn(s.store, 'setStatus');
  renderWith(<Flashcards />, s);
  fireEvent.click(screen.getByText('Đã biết'));
  expect(setStatus).toHaveBeenCalledWith('w1', 'known');
  flipAnd('Nhớ');
  expect(await screen.findByText('Xong! Đã ôn 1 thẻ')).toBeInTheDocument();
  expect(localStorage.getItem('newIntroduced.v1')).toContain('"count":1');
});

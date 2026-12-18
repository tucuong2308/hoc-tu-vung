import { it, expect } from 'vitest';
import { screen } from '@testing-library/preact';
import { Home } from './Home';
import { demoServices, fakeServices, renderWith, NOW } from '../test/fakes';
import { newProgress } from '../types';

it('số thẻ ôn hôm nay, tiến độ từng bài, số thay đổi chưa gửi', async () => {
  const s = await demoServices();
  await s.store.record({ ...newProgress('w1'), box: 4, due: '2026-12-30', updated_at: NOW });
  renderWith(<Home />, s);
  expect(screen.getByText('Ôn tập hôm nay: 5 thẻ')).toBeInTheDocument();
  expect(screen.getByText('1/6')).toBeInTheDocument();
  expect(screen.getByText('Chưa đồng bộ: 1 thay đổi')).toBeInTheDocument();
});
it('chưa cài đặt thì nhắc vào Cài đặt', () => {
  renderWith(<Home />, fakeServices({ settings: { url: '', secret: '', newPerDay: 10 } }));
  expect(screen.getByText('Chưa kết nối — vào Cài đặt')).toBeInTheDocument();
});

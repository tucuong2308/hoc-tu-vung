import { it, expect } from 'vitest';
import { screen, fireEvent, within, waitFor } from '@testing-library/preact';
import { LessonView } from './LessonView';
import { demoServices, renderWith } from '../test/fakes';

it('danh sách từ, Đã biết, bộ lọc và Học lại', async () => {
  const s = await demoServices();
  renderWith(<LessonView lessonId="l_demo" />, s);
  expect(screen.getByText('6 từ · đã thuộc 0')).toBeInTheDocument();
  fireEvent.click(within(screen.getByText('diverge').closest('li')!).getByText('Đã biết'));
  await waitFor(() => expect(screen.queryByText('diverge')).toBeNull());
  expect(screen.getByText('6 từ · đã thuộc 1')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Hiện từ đã biết'));
  fireEvent.click(within(screen.getByText('diverge').closest('li')!).getByText('Học lại'));
  await waitFor(() => expect(s.store.getState().snapshot.words[0].status).toBe('active'));
});

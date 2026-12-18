import { it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/preact';
import { Settings } from './Settings';
import { renderWith, fakeServices } from '../test/fakes';
import { ApiError } from '../api';

it('thử kết nối thành công rồi lưu', async () => {
  const s = fakeServices({ makeApi: vi.fn(() => ({ ping: async () => true }) as any), saveSettings: vi.fn() });
  renderWith(<Settings />, s);
  fireEvent.input(screen.getByLabelText('URL Apps Script'), { target: { value: 'https://x/exec' } });
  fireEvent.input(screen.getByLabelText('Mã bí mật'), { target: { value: 'abc' } });
  fireEvent.click(screen.getByText('Thử kết nối'));
  expect(await screen.findByText('Kết nối thành công')).toBeInTheDocument();
  expect(s.makeApi).toHaveBeenCalledWith({ url: 'https://x/exec', secret: 'abc' });
  fireEvent.click(screen.getByText('Lưu'));
  expect(s.saveSettings).toHaveBeenCalledWith({ url: 'https://x/exec', secret: 'abc', newPerDay: 10 });
});
it('hiện lỗi tiếng Việt', async () => {
  const s = fakeServices({ makeApi: () => ({ ping: async () => { throw new ApiError('BAD_SECRET', 'Sai mã bí mật'); } }) as any });
  renderWith(<Settings />, s);
  fireEvent.click(screen.getByText('Thử kết nối'));
  expect(await screen.findByText('Sai mã bí mật')).toBeInTheDocument();
});

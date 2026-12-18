import { it, expect } from 'vitest';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from './settings';
it('settings: mặc định, lưu và đọc lại, JSON hỏng', () => {
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(DEFAULT_SETTINGS.newPerDay).toBe(10);
  saveSettings({ url: 'https://x/exec', secret: 's', newPerDay: 5 });
  expect(loadSettings()).toEqual({ url: 'https://x/exec', secret: 's', newPerDay: 5 });
  localStorage.setItem('settings.v1', '{oops');
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});

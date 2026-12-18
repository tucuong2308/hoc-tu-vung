import { it, expect, vi } from 'vitest';
import { screen, fireEvent, cleanup } from '@testing-library/preact';
import { Pronounce } from './Pronounce';
import { demoServices, renderWith, NOW } from '../test/fakes';
import { createStore } from '../store';
import { memoryKV } from '../kv';
import { createDemoApi, DEMO_RAW } from '../demo';
import { parseAssessment, NoSpeechError } from '../phonemes';
import { MicError } from '../recorder';
import { newProgress } from '../types';
import think from '../test/fixtures/assess-think.json';

const recorder = () => {   // result chỉ xong khi bấm Dừng
  let done!: (r: any) => void;
  const handle = { stop: vi.fn(() => done({ wav: new ArrayBuffer(0), blobUrl: 'blob:x' })), result: new Promise((r) => { done = r; }) };
  return vi.fn(async () => handle);
};
async function setup(over: { record?: any; assess?: () => Promise<any> } = {}) {
  const raw = structuredClone(DEMO_RAW);
  Object.assign(raw.words[0], { headword: 'think', surface: 'think', ipa: '/θɪŋk/' });
  return demoServices({
    store: createStore({ kv: memoryKV(), api: () => createDemoApi(raw), now: () => NOW }),
    speech: { record: over.record ?? recorder(), assess: vi.fn(over.assess ?? (async () => parseAssessment(think))) },
  });
}
const speak = async () => {
  fireEvent.click(screen.getByText('🎤 Chạm để nói'));
  fireEvent.click(await screen.findByText('Dừng'));
};

it('"think" đọc thành "tink": θ đỏ, báo bạn đọc gần /t/, pron_best giữ điểm cao nhất', async () => {
  const s = await setup();
  await s.store.record({ ...newProgress('w1'), pron_best: 70, updated_at: NOW });
  const record = vi.spyOn(s.store, 'record');
  renderWith(<Pronounce lessonId="l_demo" />, s);
  await speak();
  expect(s.speech.record).toHaveBeenCalledWith(5000);
  expect(await screen.findByText('Điểm: 58')).toBeInTheDocument();
  expect(screen.getByText('θ')).toHaveClass('bad');
  expect(screen.getByText('bạn đọc gần /t/')).toBeInTheDocument();
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ word_id: 'w1', pron_last: 58, pron_best: 70 }));
});
it('micro bị chặn hoặc không nghe thấy tiếng: báo dễ hiểu, nút thu âm dùng lại được', async () => {
  renderWith(<Pronounce lessonId="l_demo" />, await setup({ record: vi.fn(async () => { throw new MicError('blocked'); }) }));
  fireEvent.click(screen.getByText('🎤 Chạm để nói'));
  expect(await screen.findByText(/cho phép dùng micro/)).toBeInTheDocument();
  expect(screen.getByText('🎤 Chạm để nói')).not.toBeDisabled();
  cleanup();
  renderWith(<Pronounce lessonId="l_demo" />, await setup({ assess: async () => { throw new NoSpeechError(); } }));
  await speak();
  expect(await screen.findByText(/Không nghe thấy/)).toBeInTheDocument();
});

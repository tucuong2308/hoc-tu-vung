import type { ComponentChild } from 'preact';
import { render } from '@testing-library/preact';
import { vi } from 'vitest';
import { ServicesContext, makeApiFor, type Services } from '../services';
import { createDemoApi } from '../demo';
import { memoryKV } from '../kv';
import { createStore } from '../store';
import type { Lesson, Word } from '../types';

export const TODAY = '2026-12-18';
export const NOW = '2026-12-18T09:00:00.000Z';

export function fakeServices(over: Partial<Services> = {}): Services {
  return {
    settings: { url: 'demo', secret: '', newPerDay: 10 },
    saveSettings: vi.fn(),
    makeApi: makeApiFor,
    today: () => TODAY,
    now: () => NOW,
    audio: { play: vi.fn(async () => {}) },
    speech: {
      record: vi.fn(async () => { throw new Error('speech.record not faked'); }),
      assess: vi.fn(async () => { throw new Error('speech.assess not faked'); }),
    },
    store: createStore({ kv: memoryKV(), api: () => createDemoApi(), now: () => NOW }),
    ...over,
  };
}

/** Services whose store is already initialised and loaded with the demo snapshot. */
export async function demoServices(over: Partial<Services> = {}): Promise<Services> {
  const services = fakeServices(over);
  await services.store.init();
  await services.store.refresh();
  return services;
}

export function renderWith(ui: ComponentChild, services: Services) {
  return render(<ServicesContext.Provider value={services}>{ui}</ServicesContext.Provider>);
}

export function makeWord(p: Partial<Word> = {}): Word {
  return {
    word_id: 'w1',
    lesson_id: 'l_demo',
    headword: 'diverge',
    surface: 'diverged',
    pos: 'verb',
    ipa: '/daɪˈvɝdʒ/',
    audio_url: '',
    definition_en: 'to split and go in different directions',
    example_en: 'The two paths diverge at the old bridge.',
    context_line: 'Two roads diverged in a yellow wood,',
    meaning_vi: 'rẽ ra, tách ra',
    synonyms: ['split', 'branch', 'fork'],
    dict: { definitions: [], example: null },
    cefr: 'B2',
    status: 'active',
    created_at: '2026-12-01T00:00:00.000Z',
    ...p,
  };
}

export function makeLesson(p: Partial<Lesson> = {}): Lesson {
  return {
    lesson_id: 'l_demo',
    title: 'The Road Not Taken (Robert Frost)',
    source_text: 'Two roads diverged in a yellow wood,',
    level: 'B1',
    word_count: 6,
    created_at: '2026-12-01T00:00:00.000Z',
    ...p,
  };
}

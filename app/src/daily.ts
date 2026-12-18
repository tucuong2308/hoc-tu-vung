const KEY = 'newIntroduced.v1';

function read(storage: Storage): { date: string; count: number } {
  try {
    const o = JSON.parse(storage.getItem(KEY) ?? 'null');
    if (o && typeof o.date === 'string' && Number.isFinite(o.count)) return o;
  } catch { /* fall through */ }
  return { date: '', count: 0 };
}

export function newIntroducedToday(today: string, storage: Storage = localStorage): number {
  const o = read(storage);
  return o.date === today ? o.count : 0;
}

export function markNewIntroduced(today: string, storage: Storage = localStorage): void {
  storage.setItem(KEY, JSON.stringify({ date: today, count: newIntroducedToday(today, storage) + 1 }));
}

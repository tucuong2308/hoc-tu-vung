import { useState } from 'preact/hooks';
import { useServices } from '../services';

type Status = { kind: 'idle' } | { kind: 'testing' } | { kind: 'ok' } | { kind: 'error'; message: string };

export function Settings() {
  const svc = useServices();
  const [url, setUrl] = useState(svc.settings.url);
  const [secret, setSecret] = useState(svc.settings.secret);
  const [newPerDay, setNewPerDay] = useState(svc.settings.newPerDay);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function test() {
    setStatus({ kind: 'testing' });
    try {
      await svc.makeApi({ url, secret }).ping();
      setStatus({ kind: 'ok' });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <section class="screen">
      <div>
        <label class="mb-1.5 block font-bold" for="set-url">URL Apps Script</label>
        <input id="set-url" class="input h-13 w-full text-base" type="url" value={url} placeholder="https://script.google.com/macros/s/…/exec"
          onInput={(e) => setUrl((e.target as HTMLInputElement).value)} />
        <p class="mt-1.5 text-sm text-base-content/75">Nhập demo vào ô này để dùng thử với dữ liệu mẫu.</p>
      </div>
      <div>
        <label class="mb-1.5 block font-bold" for="set-secret">Mã bí mật</label>
        <input id="set-secret" class="input h-13 w-full text-base" type="password" value={secret} autocomplete="off"
          onInput={(e) => setSecret((e.target as HTMLInputElement).value)} />
      </div>
      <div class="flex items-center justify-between gap-4">
        <label class="font-bold" for="set-new">Số thẻ mới mỗi ngày</label>
        <input id="set-new" class="input h-13 w-24 text-center text-base" type="number" inputmode="numeric" min={1} max={100} value={newPerDay}
          onInput={(e) => {
            const n = Number((e.target as HTMLInputElement).value);
            if (Number.isFinite(n) && n >= 1) setNewPerDay(Math.floor(n));
          }} />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" class="btn btn-outline h-13 border-base-300 text-base font-normal" onClick={test} disabled={status.kind === 'testing'}>Thử kết nối</button>
        <button type="button" class="btn btn-primary h-13 text-base" onClick={() => svc.saveSettings({ url, secret, newPerDay })}>Lưu</button>
      </div>
      <p role="status" class={status.kind === 'error' ? 'text-error' : 'text-success'}>
        {status.kind === 'ok' && 'Kết nối thành công'}
        {status.kind === 'error' && status.message}
      </p>
    </section>
  );
}

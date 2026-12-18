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
    <section class="settings">
      <h1>Cài đặt</h1>
      <label for="set-url">URL Apps Script</label>
      <input id="set-url" type="url" value={url} placeholder="https://script.google.com/macros/s/…/exec"
        onInput={(e) => setUrl((e.target as HTMLInputElement).value)} />
      <p class="hint">Nhập demo vào ô URL để dùng thử với dữ liệu mẫu.</p>
      <label for="set-secret">Mã bí mật</label>
      <input id="set-secret" type="password" value={secret} autocomplete="off"
        onInput={(e) => setSecret((e.target as HTMLInputElement).value)} />
      <label for="set-new">Số thẻ mới mỗi ngày</label>
      <input id="set-new" type="number" min={1} max={100} value={newPerDay}
        onInput={(e) => {
          const n = Number((e.target as HTMLInputElement).value);
          if (Number.isFinite(n) && n >= 1) setNewPerDay(Math.floor(n));
        }} />
      <div class="actions">
        <button type="button" onClick={test} disabled={status.kind === 'testing'}>Thử kết nối</button>
        <button type="button" class="primary" onClick={() => svc.saveSettings({ url, secret, newPerDay })}>Lưu</button>
      </div>
      <p role="status" class={status.kind === 'error' ? 'error' : 'ok'}>
        {status.kind === 'ok' && 'Kết nối thành công'}
        {status.kind === 'error' && status.message}
      </p>
    </section>
  );
}

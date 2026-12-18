import { useState } from 'preact/hooks';
import { useServices } from '../services';

export function AudioButton({ text, url, label = 'Nghe' }: { text: string; url?: string; label?: string }) {
  const { audio } = useServices();
  const [blocked, setBlocked] = useState(false);
  const play = async () => {
    try {
      await audio.play(text, url);
      setBlocked(false);
    } catch (e) {
      if ((e as { name?: string } | null)?.name === 'NotAllowedError') setBlocked(true);
    }
  };
  return (
    <span class="audio">
      <button type="button" class="icon" aria-label={label} onClick={() => void play()}>🔊</button>
      {blocked && <small>Chạm lần nữa để phát</small>}
    </span>
  );
}

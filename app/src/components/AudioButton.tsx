import { useState } from 'preact/hooks';
import { useServices } from '../services';
import { Icon } from './Icon';

export function AudioButton({ text, url, label = 'Nghe', size = 'md' }: { text: string; url?: string; label?: string; size?: 'md' | 'lg' }) {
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
    <span class="flex shrink-0 flex-col items-center gap-1">
      <button type="button" class={`btn btn-circle btn-ghost ${size === 'lg' ? 'size-14' : 'size-11'}`} aria-label={label} onClick={() => void play()}>
        <Icon name="icon-[lucide--volume-2]" class={size === 'lg' ? 'size-7' : 'size-5'} />
      </button>
      {blocked && <small>Chạm lần nữa để phát</small>}
    </span>
  );
}

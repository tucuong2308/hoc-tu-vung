import type { ComponentChildren } from 'preact';

/** The green board at the top of a screen. `progress` (0–1) draws the chalk line on its tray. */
export function Board({ children, progress = 0 }: { children: ComponentChildren; progress?: number }) {
  return (
    <div class="board">
      {children}
      <div class="tray" aria-hidden="true">
        <span style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }} />
      </div>
    </div>
  );
}

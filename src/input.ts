export interface Controls {
  press(): void; release(): void; key(k: string): void; pad(name: 'undo' | 'music' | 'laugh' | 'dance'): void; padSeen(name: string): void;
}

/** Space bar and gamepad both work as the mic button. */
export function createInput(c: Controls) {
  let down = false, pads = 0, held = new Set<number>(), raf = 0;
  const typing = (e: Event) => (e.target as HTMLElement)?.closest?.('input,textarea') !== null && e.target instanceof HTMLElement;
  const kd = (e: KeyboardEvent) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && !down) { down = true; c.press(); } return; }
    if (!e.repeat) c.key(e.key.toLowerCase());
    if (e.key === '/') e.preventDefault();
  };
  const ku = (e: KeyboardEvent) => { if (e.code === 'Space' && down) { e.preventDefault(); down = false; c.release(); } };
  const blur = () => { if (down) { down = false; c.release(); } };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const poll = () => {
    raf = requestAnimationFrame(poll);
    const all = navigator.getGamepads?.().filter(Boolean) as Gamepad[] ?? [];
    if (all.length !== pads) { if (all.length > pads) c.padSeen(all[all.length - 1].id.replace(/\s*\(.*$/, '')); pads = all.length; }
    const now = new Set<number>();
    for (const p of all) p.buttons.forEach((b, i) => { if (b.pressed) now.add(i); });
    const face = [0, 1, 2, 3, 7].some((i) => now.has(i)), was = [0, 1, 2, 3, 7].some((i) => held.has(i));
    if (face && !was) c.press();
    if (!face && was) c.release();
    const hit = (i: number) => now.has(i) && !held.has(i);
    if (hit(14)) c.pad('undo'); if (hit(12)) c.pad('laugh'); if (hit(13)) c.pad('dance'); if (hit(9)) c.pad('music');
    held = now;
  };
  poll();
  return { dispose() { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); } };
}

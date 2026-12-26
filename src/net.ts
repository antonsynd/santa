import { BRIDGE_PORT } from '../shared/ports.ts';
import type { ToBridge, ToPage } from '../shared/types.ts';

/** The page's one connection. It reconnects by itself, so the bridge can restart at any time. */
export function connect(on: (m: ToPage) => void, state: (up: boolean) => void) {
  let ws: WebSocket | null = null, closed = false, wait = 300;
  const open = () => {
    if (closed) return;
    ws = new WebSocket(`ws://127.0.0.1:${BRIDGE_PORT}/page`);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { wait = 300; state(true); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data) as ToPage; if (m.t === 'benched') closed = true; on(m); };
    ws.onclose = () => { state(false); if (!closed) { setTimeout(open, wait); wait = Math.min(3000, wait * 1.6); } };
  };
  open();
  const up = () => ws?.readyState === WebSocket.OPEN;
  return {
    send(m: ToBridge) { if (up()) ws!.send(JSON.stringify(m)); },
    pcm(d: ArrayBuffer) { if (up()) ws!.send(d); },
  };
}

/**
 * Background music: one YouTube video on a loop. The player is out of sight unless someone presses V.
 * It steps back while anyone talks. While YouTube can't play, the page plays its own carols and tries again every minute.
 * To change the music, put another YouTube link here; it swaps in without a reload.
 */
const VIDEO = 'https://www.youtube.com/watch?v=uBxuxT_uA6A';
const HOME = 'https://www.youtube-nocookie.com';
const idOf = (link: string) => /(?:v=|youtu\.be\/|embed\/)([\w-]{11})/.exec(link)?.[1] ?? '';

export type Quiet = 'full' | 'talking' | 'listening';

export function createMusic(host: HTMLElement, on: { fallback(play: boolean): void; volume(k: number): void }) {
  const id = idOf(VIDEO);
  let frame: HTMLIFrameElement | null = null, playing = false, wanted = false, broken = false, heard = false;
  let loud = Number(localStorage.getItem('music') ?? 38), level = 0, quiet: Quiet = 'full', hello = 0, patience = 0;
  let state = -1, at = 0, resume = 0, movedAt = 0, nudges = 0, again = 0;
  const USUAL = 38;
  on.volume(loud / USUAL);
  const box = document.createElement('div'); box.className = 'jukebox'; host.append(box);
  const post = (m: object) => frame?.contentWindow?.postMessage(JSON.stringify({ ...m, id: 1, channel: 'widget' }), HOME);
  const tell = (func: string, ...args: unknown[]) => post({ event: 'command', func, args });
  const goal = () => !wanted ? 0 : quiet === 'full' ? loud * 0.75 : quiet === 'talking' ? loud * 0.3 : loud * 0.12;

  function close() { clearInterval(hello); clearTimeout(patience); frame?.remove(); frame = null; heard = playing = false; level = 0; }
  /** A player that has not started after a while is not going to. Nobody is waiting for it when the music is off. */
  function expect() { clearTimeout(patience); patience = window.setTimeout(() => { if (!playing && wanted) fail('it did not start in 15 seconds'); }, 15_000); }
  function fail(why: string) {
    close(); nudges = 0;
    if (!broken) { broken = true; console.warn('[music] YouTube is out, playing the built-in carols for now:', why); if (wanted) on.fallback(true); }
    clearTimeout(again); again = window.setTimeout(() => { if (wanted && !frame) open(); }, 60_000);
  }
  function hear(e: MessageEvent) {
    if (e.origin !== HOME || e.source !== frame?.contentWindow) return;
    let m: { event?: string; info?: unknown }; try { m = JSON.parse(String(e.data)); } catch { return; }
    if (!heard) { heard = true; clearInterval(hello); tell('setVolume', 0); tell('unMute'); if (wanted) tell('playVideo'); }
    if (m.event === 'onError') { fail(`error ${String(m.info)}`); return; }
    const info = m.info as { playerState?: number; currentTime?: number } | null;
    if (typeof info?.currentTime === 'number' && info.currentTime !== at) { at = info.currentTime; movedAt = performance.now(); if (state === 1) { nudges = 0; if (at > 5) resume = at; } }
    const s = m.event === 'onStateChange' ? m.info : info?.playerState;
    if (typeof s !== 'number') return;
    state = s;
    if (state === 1) {
      if (!playing) movedAt = performance.now();
      playing = true; clearTimeout(patience);
      if (broken) { broken = false; on.fallback(false); console.info('[music] YouTube is back'); }
      if (!wanted) tell('pauseVideo');
    }
    if (state === 0 && wanted) { resume = 0; tell('seekTo', 0, true); tell('playVideo'); }
  }
  window.addEventListener('message', hear);
  // a click on the player must not steal the talk key from the page
  const refocus = () => setTimeout(() => { if (document.activeElement === frame) { frame?.blur(); window.focus(); } }, 0);
  window.addEventListener('blur', refocus);
  // volume glides instead of jumping
  const glide = window.setInterval(() => {
    if (!playing) return;
    const g = goal(), next = Math.abs(g - level) < 1 ? g : level + (g - level) * (g < level ? 0.45 : 0.12);
    if (next !== level) { level = next; tell('setVolume', Math.round(level)); }
  }, 60);

  // if the video stops moving (a network hiccup, a sleeping tab), nudge it, then load it again, then give up on it
  const watch = window.setInterval(() => {
    if (!wanted || broken || !playing || document.hidden || performance.now() - movedAt < 12_000) return;
    movedAt = performance.now(); nudges++;
    if (nudges <= 2) { tell('seekTo', resume, true); tell('playVideo'); }
    else if (nudges === 3) { close(); open(); }
    else fail('it stopped and would not start again');
  }, 2000);

  function open() {
    if (!id || !navigator.onLine) { fail('no link or no internet'); return; }
    frame = document.createElement('iframe');
    frame.title = 'Party music'; frame.allow = 'autoplay; encrypted-media'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = `${HOME}/embed/${id}?${new URLSearchParams({ autoplay: '1', loop: '1', playlist: id, enablejsapi: '1', playsinline: '1', rel: '0', origin: location.origin, ...(resume ? { start: String(Math.floor(resume)) } : {}) })}`;
    frame.addEventListener('load', () => { hello = window.setInterval(() => post({ event: 'listening' }), 300); });
    box.append(frame);
    expect();
  }
  return {
    get on() { return wanted; },
    get state() { return { wanted, playing, broken, level: Math.round(level), quiet, state, at: Math.round(at), nudges }; },
    toggle(play = !wanted) {
      wanted = play; movedAt = performance.now(); nudges = 0;
      if (broken) on.fallback(play);
      if (!play) clearTimeout(patience);
      if (!frame) { if (play) open(); }
      else { tell(play ? 'playVideo' : 'pauseVideo'); if (play && !playing) expect(); }
      return wanted;
    },
    louder(step: number) { loud = Math.max(8, Math.min(100, loud + step)); localStorage.setItem('music', String(loud)); on.volume(loud / USUAL); return loud; },
    duck(q: Quiet) { quiet = q; },
    /** Shows or hides the player. */
    peek() { return box.classList.toggle('on'); },
    dispose() { clearInterval(glide); clearInterval(watch); clearInterval(hello); clearTimeout(patience); clearTimeout(again); window.removeEventListener('message', hear); window.removeEventListener('blur', refocus); box.remove(); if (broken) on.fallback(false); },
  };
}

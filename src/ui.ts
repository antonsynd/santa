import type { ChatLine, Job } from '../shared/types.ts';

export type Phase = 'offline' | 'ready' | 'listening' | 'thinking' | 'talking';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const LABEL: Record<Phase, string> = { offline: 'Waking the North Pole', ready: 'Hold Space to talk', listening: 'Santa is listening', thinking: 'Santa is thinking', talking: 'Press Space to cut in' };

export function createUI(host: HTMLElement, on: { text(t: string): void; start(): void; micDown(): void; micUp(): void }) {
  host.replaceChildren();
  const root = el('div', 'ui'); host.append(root);

  const jobs = el('div', 'jobs'); jobs.setAttribute('aria-live', 'polite');
  const log = el('div', 'log'); log.setAttribute('aria-label', 'Conversation');
  const said = el('p', 'said'); said.setAttribute('aria-live', 'polite');

  const heard = el('p', 'heard');
  const sure = el('span', 'sure'), maybe = el('span', 'maybe');
  heard.append(sure, maybe);

  const bar = el('div', 'bar');
  const mic = el('button', 'mic'); mic.type = 'button'; mic.setAttribute('aria-label', 'Hold to talk');
  mic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
  const label = el('span', 'label');
  const form = el('form', 'type'); const input = el('input'); input.placeholder = 'or type to Santa'; input.setAttribute('aria-label', 'Type to Santa'); input.autocomplete = 'off'; input.maxLength = 400; form.append(input);
  bar.append(mic, label, form);
  const foot = el('div', 'foot'); foot.append(said, heard, bar);

  const toast = el('div', 'toast'); toast.setAttribute('role', 'status');
  const gate = el('button', 'gate'); gate.type = 'button';
  gate.append(el('span', 'gate-title', 'Santa is in'), el('span', 'gate-line', 'Click to turn on his voice and your mic'));
  root.append(log, jobs, foot, toast, gate);

  mic.addEventListener('pointerdown', (e) => { mic.setPointerCapture(e.pointerId); on.micDown(); });
  mic.addEventListener('pointerup', on.micUp); mic.addEventListener('pointercancel', on.micUp);
  form.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value.trim(); if (t) on.text(t); input.value = ''; input.blur(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') input.blur(); });
  gate.addEventListener('click', () => { gate.classList.add('gone'); on.start(); });

  let toastTimer = 0, saidTimer = 0, heardTimer = 0;
  let phase: Phase = 'offline', wake = false;
  const show = () => { label.textContent = phase === 'ready' && wake ? 'Say “Hey Santa” or “嘿，圣诞老人”' : LABEL[phase]; };
  const api = {
    phase(p: Phase) { phase = p; root.dataset.phase = p; show(); },
    /** Says out loud that the mic is open for the wake word. */
    wake(on: boolean) { wake = on; root.classList.toggle('wake', on); show(); },
    level(v: number) { root.style.setProperty('--level', v.toFixed(3)); },
    openGate(open: boolean) { gate.classList.toggle('gone', !open); },
    heard(committed: string, tentative: string, final: boolean) {
      clearTimeout(heardTimer);
      sure.textContent = committed; maybe.textContent = tentative;
      heard.classList.toggle('on', !!(committed || tentative)); heard.classList.toggle('final', final);
      if (final) heardTimer = window.setTimeout(() => heard.classList.remove('on'), 4200);
    },
    said(text: string) { clearTimeout(saidTimer); said.textContent = text; said.classList.add('on'); },
    saidDone() { clearTimeout(saidTimer); saidTimer = window.setTimeout(() => said.classList.remove('on'), 2600); },
    chat(lines: ChatLine[]) {
      log.replaceChildren(...lines.slice(-4).map((l) => { const p = el('p', `line ${l.role}`); const t = el('span'); t.append(el('b', '', l.role === 'guest' ? 'You' : l.role === 'santa' ? 'Santa' : 'Elves'), l.text); p.append(t); return p; }));
    },
    jobs(list: Job[]) {
      jobs.replaceChildren(...list.map((j) => { const c = el('div', `job ${j.state}`); c.append(el('span', 'job-state', { queued: 'Next in line', working: 'Elves hammering', live: 'Delivered', failed: 'Broke on the bench' }[j.state]), el('span', 'job-what', j.request)); return c; }));
    },
    toast(text: string, ms = 3600) { toast.textContent = text; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toast.classList.remove('on'), ms); },
    focus() { input.focus(); },
    toggleLog() { root.classList.toggle('nolog'); },
    dispose() { host.replaceChildren(); },
  };
  api.phase('offline');
  return api;
}
export type UI = ReturnType<typeof createUI>;

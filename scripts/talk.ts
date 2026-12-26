// Plays a WAV file into the page's mic, as if a guest had said it, and watches what happens.
// node scripts/talk.ts <outdir> <file.wav | "typed text"> [...more]
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';
const [out, ...turns] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--window-size=1600,900'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log('  page', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('  pageerror', String(e).slice(0, 400)));
// stand in for the mic: a stream this script can play files into
await page.evaluateOnNewDocument(`(() => { let c, d; const open = () => { c ??= new AudioContext({ sampleRate: 48000 }); d ??= c.createMediaStreamDestination(); return d.stream; };
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => open() });
  window.__speak = async (b64) => { open(); await c.resume(); const b = await c.decodeAudioData(Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)).buffer); const s = c.createBufferSource(); s.buffer = b; s.connect(d); s.start(); return b.duration; }; })()`);
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'load' });
await page.waitForFunction('window.__santa?.state.online', { timeout: 60000 });
await page.mouse.click(640, 120); await nap(1500);
const read = () => page.evaluate(`({ p: __santa.state.phase, heard: document.querySelector('.sure').textContent + ' | ' + document.querySelector('.maybe').textContent, said: document.querySelector('.said').textContent, fx: __santa.state.effects.join(), jobs: [...document.querySelectorAll('.job')].map(j=>j.textContent).join('; ') })`) as Promise<{ p: string; heard: string; said: string; fx: string; jobs: string }>;
let shot = 0, prev = '';
const watch = async (ms: number, until?: (s: Awaited<ReturnType<typeof read>>) => boolean) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(), k = JSON.stringify(s); if (k !== prev) { console.log(`  +${((Date.now() - t) / 1000).toFixed(1)}`, k); prev = k; } if (until?.(s)) return; await nap(90); } };
for (const turn of turns) {
  if (turn.startsWith('wait:')) { await watch(Number(turn.slice(5))); await page.screenshot({ path: `${out}/t${shot++}.png` as `${string}.png` }); continue; }
  console.log('>>', turn.split('/').at(-1));
  if (turn.endsWith('.wav')) {
    await page.keyboard.down('Space'); await nap(150);
    const secs = await page.evaluate(`__speak(${JSON.stringify(readFileSync(turn).toString('base64'))})`) as number;
    await watch(secs * 600); await page.screenshot({ path: `${out}/t${shot++}-listening.png` as `${string}.png` }); await watch(secs * 400 + 150);
    await page.keyboard.up('Space');
  } else { await page.focus('.type input'); await page.keyboard.type(turn); await page.keyboard.press('Enter'); }
  await watch(20000, (s) => s.p === 'talking'); await nap(700);
  await page.screenshot({ path: `${out}/t${shot++}-talking.png` as `${string}.png` });
  await watch(25000, (s) => s.p === 'ready');
}
console.log(JSON.stringify(await page.evaluate('__santa.state')));
await browser.close();

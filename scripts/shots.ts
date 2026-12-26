// Takes screenshots of the page in headless Chrome: node scripts/shots.ts <outdir> [name=expression ...]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const [out = '.state/shots', ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--window-size=1600,900'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') console.log(m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 400)));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'load' });
await page.waitForFunction('window.__santa', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 2500));
for (const j of jobs.length ? jobs : ['home=0']) {
  const i = j.indexOf('='), name = j.slice(0, i), [expr, wait = '1200'] = j.slice(i + 1).split('@@');
  await page.evaluate(`(async()=>{const S=window.__santa;document.querySelector('.gate')?.classList.add('gone');S.skip();${expr}})()`);
  await new Promise((r) => setTimeout(r, Number(wait)));
  await page.screenshot({ path: `${out}/${name}.png` as `${string}.png` });
  console.log(name, JSON.stringify(await page.evaluate('window.__santa.state')));
}
await browser.close();

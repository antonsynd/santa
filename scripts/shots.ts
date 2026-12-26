// Takes screenshots of the page in headless Chrome: node scripts/shots.ts <outdir> [name=expression ...]
import { mkdirSync } from 'node:fs';
import { openChrome, PAGE } from './chrome.ts';
const [out = '.state/shots', ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { browser, page } = await openChrome();
await page.goto(PAGE, { waitUntil: 'load' });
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

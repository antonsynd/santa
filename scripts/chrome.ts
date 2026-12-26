// Opens the party page in a headless Chrome, with its warnings and errors printed here.
import puppeteer from 'puppeteer-core';
import { PAGE_PORT } from '../shared/ports.ts';

export const PAGE = `http://127.0.0.1:${PAGE_PORT}/`;
export async function openChrome(...flags: string[]) {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--window-size=1600,900', ...flags], defaultViewport: { width: 1600, height: 900 } });
  const page = await browser.newPage();
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log('  page', m.type(), m.text().slice(0, 300)); });
  page.on('pageerror', (e) => console.log('  pageerror', String(e).slice(0, 400)));
  return { browser, page };
}

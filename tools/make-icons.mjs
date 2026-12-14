// Renders the app icons from dev/icon.html (needs the dev server running).
//   node tools/make-icons.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.env.BASE || 'http://localhost:8123';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(base + '/dev/icon.html', { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
for (const size of [512, 192, 180]) {
  const data = await page.evaluate((s) => {
    const src = document.getElementById('c');
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, s, s);
    return c.toDataURL('image/png').split(',')[1];
  }, size);
  writeFileSync(new URL(`../assets/icon-${size}.png`, import.meta.url), Buffer.from(data, 'base64'));
  console.log('wrote assets/icon-' + size + '.png');
}
await browser.close();

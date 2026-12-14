// Headless screenshot helper (Playwright + software WebGL).
// usage: node tools/shot.mjs <url-path> <out.png> [width] [height] [waitMs] [jsToEval]
// The dev server must be running (npm start). Console errors are printed.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [, , urlPath = '/', out = 'shot.png', w = '1280', h = '800', wait = '1500', js = ''] = process.argv;
const base = process.env.BASE || 'http://localhost:8123';
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(base + urlPath, { waitUntil: 'load' });
await page.waitForTimeout(+wait);
if (js) { const r = await page.evaluate(js); if (r !== undefined) console.log('eval →', JSON.stringify(r)); await page.waitForTimeout(600); }
await page.screenshot({ path: out });
await browser.close();
console.log('saved', out);

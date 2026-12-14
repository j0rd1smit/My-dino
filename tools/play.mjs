// Scripted play-through in headless Chromium (software WebGL), for checking
// the real game without a tablet.
//   node tools/play.mjs <url-path> <out-dir> <width> <height> <steps…>
// steps:  wait:1500   goto:/path   tap:x,y   down:x,y   move:x,y   up   shot:name   eval:<js>   hold:x,y,ms   drag:x1,y1,x2,y2
//         tapA:i (tap dinosaur i)   rubA:i (pet dinosaur i)
// Coordinates may be fractions of the viewport (0.5,0.5 = centre).
// Tip: add ?fast=4&q=1 to the URL so game time runs faster than the slow software renderer.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [, , urlPath = '/', outDir = '.', w = '1180', h = '820', ...steps] = process.argv;
const W = +w, H = +h;
const base = process.env.BASE || 'http://localhost:8123';
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: process.env.TOUCH === '1' });
const page = await ctx.newPage();
const seen = new Set();
page.on('console', (m) => {
  if (m.type() !== 'error' && m.type() !== 'warning') return;
  const txt = m.text();
  if (/GPU stall|GL Driver Message/.test(txt) || seen.has(txt)) return;
  seen.add(txt); console.log(`[${m.type()}]`, txt);
});
page.on('pageerror', (e) => console.log('[pageerror]', e.message, '\n', (e.stack ?? '').split('\n').slice(0, 4).join('\n')));
await page.goto(base + urlPath, { waitUntil: 'load' });
const px = (v, size) => (Math.abs(+v) <= 1 ? +v * size : +v);
for (const s of steps) {
  const i = s.indexOf(':');
  const cmd = i < 0 ? s : s.slice(0, i), arg = i < 0 ? '' : s.slice(i + 1);
  const a = arg.split(',');
  if (cmd === 'wait') await page.waitForTimeout(+arg);
  else if (cmd === 'goto') await page.goto(base + arg, { waitUntil: 'load' });
  else if (cmd === 'tap') { await page.mouse.move(px(a[0], W), px(a[1], H)); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); }
  else if (cmd === 'down') { await page.mouse.move(px(a[0], W), px(a[1], H)); await page.mouse.down(); }
  else if (cmd === 'move') await page.mouse.move(px(a[0], W), px(a[1], H), { steps: 6 });
  else if (cmd === 'up') await page.mouse.up();
  else if (cmd === 'hold') { await page.mouse.move(px(a[0], W), px(a[1], H)); await page.mouse.down(); await page.waitForTimeout(+a[2]); await page.mouse.up(); }
  else if (cmd === 'drag') { await page.mouse.move(px(a[0], W), px(a[1], H)); await page.mouse.down(); await page.mouse.move(px(a[2], W), px(a[3], H), { steps: 12 }); await page.waitForTimeout(80); await page.mouse.up(); }
  else if (cmd === 'tapA' || cmd === 'rubA') { // tap / rub the i-th dinosaur (uses window.game)
    const [x, y] = await page.evaluate((i) => { const a = window.game.actors[i]; const p = a.centre().project(window.game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; }, +a[0]);
    await page.mouse.move(x, y); await page.mouse.down();
    if (cmd === 'rubA') for (let k = 0; k < 24; k++) { await page.mouse.move(x + Math.sin(k) * 14, y + Math.cos(k * 1.3) * 8); await page.waitForTimeout(90); }
    else await page.waitForTimeout(60);
    await page.mouse.up();
  }
  else if (cmd === 'shot') { await page.screenshot({ path: `${outDir}/${arg}.png` }); console.log('shot', `${outDir}/${arg}.png`); }
  else if (cmd === 'eval') { const r = await page.evaluate(arg); if (r !== undefined) console.log('eval →', JSON.stringify(r)); }
  else console.log('unknown step', s);
}
await browser.close();

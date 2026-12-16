// How much of the screen the park uses (issue #41). Server must be running (npm start).
//   node tools/park.mjs <out-dir> <save.js> [save.js …]
// Each save.js is a page init script that puts a park into the browser once, e.g.
//   (() => { if (!sessionStorage.getItem('inj')) { sessionStorage.setItem('inj', '1');
//     localStorage.setItem('my-dino-save-v1', JSON.stringify({ v: 3, dinos: [{ id: 1, sp: 'trex', seed: 7, xp: 30, in: true }] })); } })();
// (sanitize() fills in everything left out.) For a laptop, a tablet, a phone sideways and upright it
// prints the park's size, its share of the screen above the buttons, where its front and back
// edges land, and how tall the first dinosaur is; and saves a screenshot with the park drawn in.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, ...saves] = process.argv.slice(2);
const VIEWS = { mac: [1728, 1000], tablet: [1180, 820], phone: [844, 390], upright: [390, 844] };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const rows = [];
for (const save of saves) for (const [vn, [w, h]] of Object.entries(VIEWS)) {
  const page = await b.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  if (save !== 'new') await page.addInitScript({ path: save });
  await page.goto('http://localhost:8123/?autostart=1&nosw=1&open=1');
  await page.waitForFunction('window.game && window.game.started && window.game.actors.length', null, { timeout: 120000 });
  await page.evaluate(() => { game.wishes.off = true; game.wishes.list.forEach((x) => game.wishes._end(x, false, true)); });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(async () => {
    const THREE = await import('/vendor/three.min.js');
    const W = game.world, cam = game.camera; W.resetZoom();
    cam.position.copy(W.camBase); cam.lookAt(W.camLook); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const { rx, rz } = W.bounds, pts = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; v.set(Math.cos(a) * rx, 0, Math.sin(a) * rz).project(cam); pts.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]); }
    let area = 0; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; area += x0 * y1 - x1 * y0; }
    area = Math.abs(area) / 2;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const bar = { top: innerHeight - (game.world.view.inset ?? 0) }; // (the buttons along the bottom: the door and the moon in the corners, #92)
    const usable = innerWidth * bar.top;
    // how tall the first dinosaur is on screen
    const box = new THREE.Box3().setFromObject(game.actors[0].model.group);
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam));
    const dy = (Math.max(...c.map((p) => p.y)) - Math.min(...c.map((p) => p.y))) / 2 * innerHeight;
    // draw the walking area for the screenshot
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99');
    svg.innerHTML = `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="black" stroke-width="3"/>`;
    document.body.appendChild(svg);
    return { rx: +rx.toFixed(2), rz: +rz.toFixed(2), cam: cam.position.toArray().map((x) => +x.toFixed(2)), share: +(area / usable * 100).toFixed(0), wide: +((Math.max(...xs) - Math.min(...xs)) / innerWidth * 100).toFixed(0), front: +(Math.max(...ys) / bar.top * 100).toFixed(0), back: +(Math.min(...ys) / innerHeight * 100).toFixed(0), dino: +(dy / innerHeight * 100).toFixed(1) };
  });
  const name = `${(save.split('/').pop() || 'new').replace('.js', '')}-${vn}`;
  await page.screenshot({ path: `${out}/${name}.png` });
  rows.push(`${name.padEnd(22)} rx ${r.rx} rz ${r.rz} | area ${r.share}% of screen above bar | width ${r.wide}% | front at ${r.front}% of bar top | back at ${r.back}% | first dino ${r.dino}% of height`);
  await page.close();
}
console.log(rows.join('\n'));
await b.close();

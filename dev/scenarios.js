// Test scenarios (owner, December 2026: "example scenarios for testing … scannable with a QR code").
// The parks are in dev/scenarios.json; ?try=<id> on the game loads one into a save slot of its own
// (src/engine/slot.js, src/main.js), so the child's park is never touched.
import { qrcode } from '../vendor/qrcode.mjs';

const base = new URL('../', location.href);
const list = await fetch('scenarios.json', { cache: 'no-cache' }).then((r) => r.json());
const grid = document.getElementById('grid');

/** A QR code drawn on a canvas, with a quiet zone of 4 modules. */
function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), cell = 6, cv = document.createElement('canvas');
  cv.width = cv.height = (n + 8) * cell;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
  return cv;
}

for (const sc of list) {
  const url = new URL(`?try=${encodeURIComponent(sc.id)}`, base).href;
  const a = document.createElement('article');
  const h = document.createElement('h2'); h.textContent = sc.title;
  const id = document.createElement('div'); id.className = 'id'; id.textContent = sc.id;
  const p = document.createElement('p'); p.textContent = sc.test;
  const go = document.createElement('a'); go.className = 'go'; go.href = url; go.textContent = 'Open';
  a.append(h, id, qr(url), p, go);
  grid.append(a);
}

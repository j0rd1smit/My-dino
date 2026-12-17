// Photos (#19): the camera in the close-up takes one of the dinosaur there. One photo per
// dinosaur (a new one replaces the old), shown on its album card; grown-ups save or share
// them from the grown-ups' panel.
//
// They live in their own localStorage slot, not in the save: the save is written every few
// seconds and travels in a link / QR code (a QR code holds about 3 KB, one photo is 20–50 KB).
// The save FILE carries them (`photos` next to the save's own fields). Shape:
//   { v: 1, p: { <dino id>: { sp, seed, t, src: 'data:image/jpeg;base64,…' } } }
// `sp` and `seed` guard against a park that is not the one the photo was taken in (ids start at
// 1 again in a new game): a photo only shows on a dinosaur with that id, species AND seed.
//
// THE SAVE ALWAYS WINS. The storage quota is shared with the save (and with the rest of the
// website on the same origin). A photo is only written while it leaves room for the save to grow
// (`headroom`), and when the save cannot be written, save.js asks `dropOldestPhoto()` to make
// room. A photo that cannot be kept on the device is still shown for this visit.

import { slotKey } from './slot.js';

const KEY = slotKey('my-dino-photos'); // (a test scenario has its own: engine/slot.js)
const PROBE = 'my-dino-photo-probe';
/** Side of a photo in pixels (square, JPEG). 512 at quality 0.8 is about 20–50 KB as text. */
export const PHOTO_SIZE = 512;
const MAX_CHARS = 250000; // (one photo; anything bigger is not ours)
/** Free room (characters) a photo must leave besides the save's own: at least this much. */
const MIN_ROOM = 64000;
/** Several photos in a row (a child mashing the camera) are written once, a moment after the last. */
const WRITE_AFTER = 2500;

let cache = null; // what is on the device
const visit = {}; // photos kept for this visit only (not written yet, or the device had no room)
let timer = null;
let room = MIN_ROOM;

const ok = (p) => p && typeof p === 'object' && typeof p.src === 'string' && p.src.startsWith('data:image/jpeg;base64,') && p.src.length <= MAX_CHARS;

/** Keep only what looks like our photos (a save file or a slot can hold anything). */
export function cleanPhotos(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, p] of Object.entries(raw).slice(0, 40)) {
    if (!/^\d{1,6}$/.test(id) || !ok(p)) continue;
    if (typeof p.sp !== 'string' || !/^[a-z]{1,24}$/.test(p.sp) || !Number.isFinite(+p.seed)) continue;
    out[id] = { sp: p.sp, seed: +p.seed >>> 0, t: Math.max(0, Number(p.t) || 0), src: p.src };
  }
  return out;
}

/** All photos on the device, by dinosaur id (read once, then kept in memory). */
export function loadPhotos() {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    cache = cleanPhotos(raw?.p);
  } catch { cache = {}; }
  return cache;
}

/** Every photo, the ones of this visit included (for the save file). */
export function allPhotos() { return { ...loadPhotos(), ...visit }; }

function write() {
  try {
    if (Object.keys(cache).length) localStorage.setItem(KEY, JSON.stringify({ v: 1, p: cache }));
    else localStorage.removeItem(KEY);
    return true;
  } catch (e) { console.warn('photos could not be stored', e); return false; }
}

/** Is there still `n` characters of room left? (Written and taken away again: the only honest way to ask.) */
function roomFor(n) {
  try { localStorage.setItem(PROBE, 'x'.repeat(n)); localStorage.removeItem(PROBE); return true; } catch { try { localStorage.removeItem(PROBE); } catch { /* ignore */ } return false; }
}

/** The photo of this dinosaur (a data URL), or null. */
export function photoOf(d) {
  const p = d ? visit[d.id] ?? loadPhotos()[d.id] : null;
  return p && p.sp === d.sp && p.seed === d.seed >>> 0 ? p.src : null;
}

/**
 * A new photo of this dinosaur (the old one goes). It shows at once; it is written to the device
 * a moment later (a child mashing the camera writes once), and only if the save keeps room to
 * grow: `saveChars` is the size of the save, twice that (at least 64 K characters) must stay free.
 * False when the photo is not one of ours.
 */
export function storePhoto(d, src, saveChars = 0) {
  if (!d || typeof src !== 'string' || !ok({ src })) return false;
  visit[d.id] = { sp: d.sp, seed: d.seed >>> 0, t: Date.now(), src };
  room = Math.max(MIN_ROOM, 2 * saveChars);
  clearTimeout(timer);
  timer = setTimeout(flushPhotos, WRITE_AFTER);
  return true;
}

/** Write the photos of this visit to the device (when there is room; else they stay for this visit only). */
export function flushPhotos() {
  clearTimeout(timer); timer = null;
  loadPhotos();
  for (const [id, p] of Object.entries(visit).sort((a, b) => a[1].t - b[1].t)) {
    const old = cache[id];
    cache[id] = p;
    if (write() && roomFor(room)) { delete visit[id]; continue; }
    if (old) cache[id] = old; else delete cache[id]; // (no room: the save comes first)
    write();
  }
}

/** The save could not be written: the oldest photo on the device makes way. False when there is none left. */
export function dropOldestPhoto() {
  loadPhotos();
  const oldest = Object.entries(cache).sort((a, b) => a[1].t - b[1].t)[0];
  if (!oldest) return false;
  delete cache[oldest[0]];
  visit[oldest[0]] ??= oldest[1]; // (still shown for this visit)
  write();
  return true;
}

/** A save file brought its own photos (or none): they replace the ones here. */
export function setPhotos(raw) {
  clearPhotos(); // (first the old ones go, so that a write that fails cannot leave them behind)
  cache = cleanPhotos(raw);
  write();
}

/** Start over, or a park from a link replaced this one: its photos go with it. */
export function clearPhotos() {
  cache = {};
  for (const k of Object.keys(visit)) delete visit[k];
  clearTimeout(timer); timer = null;
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

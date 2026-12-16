// Photos (#19): the camera in the close-up takes one of the dinosaur there. One photo per
// dinosaur (a new one replaces the old), shown on its album card; grown-ups save or share
// them from the grown-ups' panel.
//
// They live in their own localStorage slot, not in the save: the save is written every few
// seconds and travels in a link / QR code (a QR code holds about 3 KB, one photo is 30–50 KB).
// The save FILE carries them (`photos` next to the save's own fields). Shape:
//   { v: 1, p: { <dino id>: { sp, t, src: 'data:image/jpeg;base64,…' } } }
// `sp` guards against a park that came from somewhere else: a photo only shows on a dinosaur
// with that id AND that species.

const KEY = 'my-dino-photos';
/** Side of a photo in pixels (square, JPEG). 512 at quality 0.8 is about 30–50 KB as text. */
export const PHOTO_SIZE = 512;
const MAX_CHARS = 250000; // (one photo; anything bigger is not ours)

let cache = null;

/** Keep only what looks like our photos (a save file or a slot can hold anything). */
export function cleanPhotos(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, p] of Object.entries(raw).slice(0, 40)) {
    if (!/^\d{1,6}$/.test(id) || !p || typeof p !== 'object') continue;
    if (typeof p.sp !== 'string' || !/^[a-z]{1,24}$/.test(p.sp)) continue;
    if (typeof p.src !== 'string' || !p.src.startsWith('data:image/jpeg;base64,') || p.src.length > MAX_CHARS) continue;
    out[id] = { sp: p.sp, t: Math.max(0, Number(p.t) || 0), src: p.src };
  }
  return out;
}

/** All photos, by dinosaur id (read once, then kept in memory). */
export function loadPhotos() {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    cache = cleanPhotos(raw?.p);
  } catch { cache = {}; }
  return cache;
}

function write() {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, p: cache })); return true; } catch (e) { console.warn('photos could not be stored', e); return false; }
}

/** The photo of this dinosaur (a data URL), or null. */
export function photoOf(d) {
  const p = d ? loadPhotos()[d.id] : null;
  return p && p.sp === d.sp ? p.src : null;
}

/**
 * Keep a new photo of this dinosaur (the old one goes). False when the device's storage is full:
 * the photo is then only kept for this visit (no other photo is thrown away for it).
 */
export function storePhoto(d, src) {
  loadPhotos();
  cache[d.id] = { sp: d.sp, t: Date.now(), src };
  return write();
}

/** A save file brought its own photos (or none): they replace the ones here. */
export function setPhotos(raw) { cache = cleanPhotos(raw); if (Object.keys(cache).length) write(); else clearPhotos(); }

/** Start over, or a park from a link replaced this one: its photos go with it. */
export function clearPhotos() { cache = {}; try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

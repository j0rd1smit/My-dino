// Save game: one small JSON blob in localStorage, written after every change.
// The same blob travels between devices as a link (#s=…), QR code or file.
//
// Shape (version 1) — see notes/architecture.md:
// { v, dinos:[{id, sp, seed, xp, in, outfit:{hat,eyes,neck}, needs:{food,fun,love}}],
//   nextId, stars, rewards, unlocked:[ids], decor:[ids], tips:{}, theme, night, settings:{lang,sound,music,voice,mic}, t }
import { SPECIES } from '../dino/species.js';

const KEY = 'my-dino-save-v1';
export const SAVE_VERSION = 1;

export function freshSave() {
  return {
    v: SAVE_VERSION,
    dinos: [],
    nextId: 1,
    stars: 0,
    rewards: 0,
    unlocked: [],
    decor: ['nest'], // decorations standing in the park (the nest is there from the start)
    tips: {}, // how often each hint was followed (the pointing hand stops after a few)
    theme: 'valley',
    night: false,
    settings: { lang: null, sound: true, music: true, voice: true, mic: false },
    t: Date.now(),
  };
}

/** Make any object safe to use as a save: drop unknown species, fill defaults. */
export function sanitize(raw) {
  const s = freshSave();
  if (!raw || typeof raw !== 'object') return s;
  s.stars = Math.max(0, Number(raw.stars) || 0);
  s.rewards = Math.max(0, Number(raw.rewards) || 0);
  s.unlocked = Array.isArray(raw.unlocked) ? raw.unlocked.filter((x) => typeof x === 'string').slice(0, 200) : [];
  s.decor = Array.isArray(raw.decor) ? raw.decor.filter((x) => typeof x === 'string').slice(0, 40) : [];
  if (raw.tips && typeof raw.tips === 'object') for (const [k, v] of Object.entries(raw.tips).slice(0, 20)) s.tips[k] = Number(v) || 0;
  s.theme = typeof raw.theme === 'string' ? raw.theme : 'valley';
  s.night = !!raw.night;
  s.t = Number(raw.t) || Date.now();
  Object.assign(s.settings, raw.settings && typeof raw.settings === 'object' ? raw.settings : {});
  let maxId = 0;
  for (const d of Array.isArray(raw.dinos) ? raw.dinos.slice(0, 40) : []) {
    if (!d || !SPECIES[d.sp]) continue;
    const n = d.needs ?? {};
    const o = d.outfit ?? {};
    const clamp01 = (x, def) => (Number.isFinite(+x) ? Math.min(1, Math.max(0, +x)) : def);
    const id = Number(d.id) || maxId + 1;
    maxId = Math.max(maxId, id);
    s.dinos.push({
      id, sp: d.sp, seed: (Number(d.seed) >>> 0) || 1, xp: Math.max(0, Number(d.xp) || 0), in: d.in !== false,
      outfit: { hat: o.hat ?? null, eyes: o.eyes ?? null, neck: o.neck ?? null },
      needs: { food: clamp01(n.food, 0.6), fun: clamp01(n.fun, 0.6), love: clamp01(n.love, 0.7) },
    });
  }
  s.nextId = Math.max(maxId + 1, Number(raw.nextId) || 1);
  return s;
}

export function loadSave() {
  try {
    const txt = localStorage.getItem(KEY);
    if (!txt) return null;
    return sanitize(JSON.parse(txt));
  } catch (e) {
    console.warn('save could not be read', e);
    return null;
  }
}

export function storeSave(save) {
  try {
    save.t = Date.now();
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch (e) {
    console.warn('save could not be written', e);
    return false;
  }
}

export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

// ---------------------------------------------------------------- transfer
const b64u = {
  enc(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; },
};

async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

/** Compact, URL-safe text for a save. "z…" = deflate-compressed JSON, "j…" = plain JSON. */
export async function encodeSave(save) {
  const slim = {
    v: save.v, n: save.nextId, s: save.stars, r: save.rewards, u: save.unlocked, th: save.theme, g: save.settings, tp: save.tips, dc: save.decor,
    d: save.dinos.map((d) => [d.id, d.sp, d.seed, Math.round(d.xp), d.in ? 1 : 0, d.outfit.hat ?? 0, d.outfit.eyes ?? 0, d.outfit.neck ?? 0]),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(slim));
  if (typeof CompressionStream !== 'undefined') {
    try { return 'z' + b64u.enc(await pipe(bytes, new CompressionStream('deflate-raw'))); } catch { /* fall through */ }
  }
  return 'j' + b64u.enc(bytes);
}

export async function decodeSave(code) {
  const kind = code[0];
  let bytes = b64u.dec(code.slice(1));
  if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (kind !== 'j') throw new Error('unknown save code');
  const slim = JSON.parse(new TextDecoder().decode(bytes));
  return sanitize({
    v: slim.v, nextId: slim.n, stars: slim.s, rewards: slim.r, unlocked: slim.u, theme: slim.th, settings: slim.g, tips: slim.tp, decor: slim.dc,
    dinos: (slim.d ?? []).map((a) => ({ id: a[0], sp: a[1], seed: a[2], xp: a[3], in: !!a[4], outfit: { hat: a[5] || null, eyes: a[6] || null, neck: a[7] || null } })),
  });
}

/** Link that opens the game with this save on another device. */
export async function transferLink(save) {
  const base = location.origin + location.pathname;
  return `${base}#s=${await encodeSave(save)}`;
}

/** If the page was opened through a transfer link, return the save it carries. */
export async function saveFromUrl() {
  const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return null;
  try { return await decodeSave(m[1]); } catch (e) { console.warn('bad transfer link', e); return null; }
}

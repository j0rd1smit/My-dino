// Save game: one small JSON blob in localStorage, written after every change.
// The same blob travels between devices as a link (#s=…), QR code or file.
//
// Shape (see notes/architecture.md):
// { v, dinos:[{id, sp, seed, xp, in, since, outfit:{hat,eyes,neck}, needs:{food,fun,love}, ouch, plaster, shown?}],
//   nextId, stars, rewards, pending:{kind, sp, id?}, unlocked:[ids], open:{button: true}, decor:[{id, u, v}], found:[sight ids], tips:{}, theme, night,
//   settings:{lang,sound,music,voice,mic,ouch,poop,sideways}, t, w }   (w: id of the write, see storeSave)
//
// OLD SAVES MUST KEEP WORKING. A child's park may be months old when a new
// version of the game first opens it. The rules:
//   1. Any change to the meaning of a stored value gets a new SAVE_VERSION and a
//      step in MIGRATIONS. Steps are never edited or removed afterwards.
//   2. New optional fields need no version: sanitize() fills in their default.
//   3. Before migrating, the untouched old save is copied to a backup slot.
//   4. tools/save-compat.mjs loads a saved example of every past version
//      (tools/fixtures/) and fails the build if anything gets lost.
import { SPECIES } from '../dino/species.js';
import { dropOldestPhoto } from './photos.js';

/** Storage slot. The "v1" is part of the name, not the format version: never change it. */
const KEY = 'my-dino-save-v1';
const BACKUP = 'my-dino-save-backup';
/** The park that was here before an import, a file or "start over" replaced it (save review, December 2026). */
const REPLACED = 'my-dino-save-replaced';
/** Stored text that could not be read: kept aside, never thrown away. */
const UNREADABLE = 'my-dino-save-unreadable';
/**
 * Two copies of the game on one device (two tabs; the installed app and a browser tab) share the
 * slot. Every write carries a fresh id `w`; a page only writes over the save it read or wrote
 * itself. Was it written by another copy since, `storeSave` refuses ('stale') and the game
 * reloads to pick the newer park up (the review: an old tab wrote 20 s later and the newer park was gone).
 */
let lastW = null;
/** Writing is off for this page: the save could not be read at all, or a newer game wrote it (it would be made older). */
let blocked = false;
const wOf = (txt) => { try { return JSON.parse(txt)?.w ?? null; } catch { return undefined; } };
const keepAside = (key, txt) => { try { if (txt && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ at: Date.now(), save: txt })); } catch { /* full: carry on */ } };
export const SAVE_VERSION = 4;
/**
 * Buttons that arrive one at a time in a new game (notes/game-loop.md, "When things arrive").
 * `wash`: the sponge, which stays in the close-up's care pocket once a dinosaur has been muddy (#72).
 */
export const OPEN_KEYS = ['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'];

/** MIGRATIONS[n] turns a version-n save (plain parsed JSON, not yet sanitized) into version n + 1. */
export const MIGRATIONS = {
  // v1 → v2 (December 2026): growing up takes longer – kid at 20 xp and grown-up at 80
  // (was 10 and 50). Rescale so nobody shrinks and everybody keeps their share of the way.
  1(s) {
    for (const d of Array.isArray(s.dinos) ? s.dinos : []) {
      const x = Math.max(0, Number(d?.xp) || 0);
      if (d) d.xp = x >= 50 ? 80 + (x - 50) : x >= 10 ? 20 + (x - 10) * 1.5 : x * 2;
    }
    return s;
  },
  // v2 → v3 (December 2026): decorations can be moved and there can be several of each.
  // Was a list of ids, each with a fixed spot on the rim; now { id, u, v } with the position
  // as a fraction of the paddock. Everything stays (about) where it stood.
  2(s) {
    const order = ['balloons', 'nest', 'flowerbed', 'mushrooms', 'pond', 'pinwheel', 'snowman', 'sandcastle'];
    const slot = [3, 4, 2, 5, 1, 6, 0, 7];
    s.decor = (Array.isArray(s.decor) ? s.decor : []).filter((x) => typeof x === 'string').map((id) => {
      if (id === 'rainbow') return { id, u: 0, v: -2 };
      const i = order.indexOf(id);
      const th = ((18 + (slot[Math.max(0, i) % 8] / 7) * 144) * Math.PI) / 180;
      return { id, u: +(Math.cos(th) * 1.19).toFixed(3), v: +(-Math.sin(th) * 1.26).toFixed(3) };
    });
    return s;
  },
  // v3 → v4 (December 2026): in a new game the buttons arrive one at a time (`open`), and the
  // binoculars are the first gift (`look` in `unlocked`). A park from before had every button
  // from the first second: it keeps them all.
  3(s) {
    s.open = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
    s.unlocked = Array.isArray(s.unlocked) ? s.unlocked : [];
    if (!s.unlocked.includes('look')) s.unlocked.push('look');
    return s;
  },
};

/** Bring parsed save data of any older version up to SAVE_VERSION. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  let v = Math.max(1, Math.floor(Number(raw.v) || 1));
  while (v < SAVE_VERSION) {
    raw = MIGRATIONS[v]?.(raw) ?? raw;
    raw.v = ++v;
  }
  return raw;
}

export function freshSave() {
  return {
    v: SAVE_VERSION,
    dinos: [],
    nextId: 1,
    stars: 0,
    rewards: 0,
    unlocked: [],
    open: {}, // which buttons have arrived (OPEN_KEYS); a new game starts with none
    intro: 0, playT: 0, dayT: 0, wishes: 0, flowers: 0,
    decor: [{ id: 'balloons', u: 0.21, v: -1.24 }], // decorations in the park: what and where (u, v = fractions of the paddock)
    found: [], // what he has found with the binoculars so far (ids from world/sights.js), in the order he found them
    tips: {}, // how often each hint was followed (the pointing hand stops after a few)
    theme: 'valley',
    night: false,
    sleepy: null, // the dinosaur (id) whose sleepy wish the moon answered: its star comes in the morning (#62)
    pending: null, // a present that waits in the park: { kind, sp:[species] }; with id = the favourite thing in it (a dinosaur grew up: dino/favourites.js)
    settings: { lang: null, sound: true, music: true, voice: true, mic: false, ouch: true, poop: true, sideways: true }, // ouch: squabbles and small ouches happen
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
  if (raw.open && typeof raw.open === 'object') for (const k of OPEN_KEYS) if (raw.open[k]) s.open[k] = true;
  const num = (x, lo, hi) => (Number.isFinite(+x) ? Math.min(hi, Math.max(lo, +x)) : 0);
  s.decor = (Array.isArray(raw.decor) ? raw.decor : []).filter((d) => d && typeof d === 'object' && typeof d.id === 'string').slice(0, 40)
    .map((d) => ({ id: d.id, u: num(d.u, -3, 3), v: num(d.v, -3, 3) }));
  s.found = [...new Set((Array.isArray(raw.found) ? raw.found : []).filter((x) => typeof x === 'string' && /^[a-z]{1,24}$/.test(x)))].slice(0, 60);
  if (raw.tips && typeof raw.tips === 'object') for (const [k, v] of Object.entries(raw.tips).slice(0, 64)) s.tips[k] = Number(v) || 0;
  s.theme = typeof raw.theme === 'string' ? raw.theme : 'valley';
  s.night = !!raw.night;
  // whose sleepy wish was answered with the moon: its star is paid when it wakes up (#62; optional, no version)
  if (s.night && typeof raw.sleepy === 'number' && Number.isFinite(raw.sleepy)) s.sleepy = raw.sleepy;
  s.t = Number(raw.t) || Date.now();
  s.playT = Math.max(0, Number(raw.playT) || 0); // seconds played (buttons also arrive by the clock)
  // how many of the first wishes have been asked; a park that already has its first buttons is past them
  s.intro = Number.isFinite(+raw.intro) ? Math.max(0, Math.min(9, +raw.intro)) : (s.open.food && s.open.toys && s.open.visit ? 9 : 0);
  s.dayT = Math.max(0, Math.min(1e5, Number(raw.dayT) || 0)); // how long the day has lasted (it goes on across visits)
  s.wishes = Math.max(0, Number(raw.wishes) || 0);
  s.flowers = Math.max(0, Math.min(14, Math.floor(Number(raw.flowers) || 0))); // the flower row: one for every pile he cleaned up
  // (raw.know, right meals per species for the empty-bowl wish, is no longer kept: the bowl is gone, owner #81)
  const pd = raw.pending;
  if (pd && ['egg', 'gift', 'party'].includes(pd.kind)) s.pending = { kind: pd.kind, sp: (Array.isArray(pd.sp) ? pd.sp : []).filter((x) => SPECIES[x]).slice(0, 3) };
  // (a present for growing up holds that species' favourite thing; anything else in `id` is dropped and the box is an ordinary one)
  if (s.pending?.kind === 'gift' && typeof pd.id === 'string' && Object.values(SPECIES).some((sp) => sp.favourite === pd.id)) s.pending.id = pd.id;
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
      id, sp: d.sp, seed: (Number(d.seed) >>> 0) || 1, xp: Math.max(0, Number(d.xp) || 0),
      // in: in the park (false: out in the far meadow); since: when it last came in or went out (ms, 0 = long ago). Optional, no version: #5
      in: d.in !== false, since: Math.max(0, Number(d.since) || 0),
      outfit: { hat: o.hat ?? null, eyes: o.eyes ?? null, neck: o.neck ?? null },
      needs: { food: clamp01(n.food, 0.6), fun: clamp01(n.fun, 0.6), love: clamp01(n.love, 0.7) },
      // a small ouch that waits for the child's help, and the seconds a plaster still stays on (both optional)
      ouch: d.ouch === 'bump' || d.ouch === 'cold' ? d.ouch : null, plaster: num(d.plaster, 0, 600),
      // the stage he has seen it at: lower than its xp says when a growing-up show was cut off by a reload (optional, #40)
      ...(d.shown != null && Number.isFinite(+d.shown) ? { shown: Math.min(2, Math.max(0, Math.round(+d.shown))) } : {}),
    });
  }
  s.nextId = Math.max(maxId + 1, Number(raw.nextId) || 1);
  return s;
}

export function loadSave() {
  let txt;
  try { txt = localStorage.getItem(KEY); } catch (e) {
    console.warn('save could not be read', e);
    blocked = true; // (the storage did not answer: there may be a park in it, so this page plays on without writing over it)
    return null;
  }
  if (!txt) return null;
  try {
    const raw = JSON.parse(txt);
    lastW = raw?.w ?? null;
    const from = Math.max(1, Math.floor(Number(raw?.v) || 1));
    if (from !== SAVE_VERSION) {
      // keep the untouched original in case a migration (or an older game opening a newer save) goes wrong
      try { localStorage.setItem(BACKUP, JSON.stringify({ at: Date.now(), from, to: SAVE_VERSION, save: txt })); } catch { /* storage full: carry on */ }
    }
    // a newer game wrote it (an old copy still cached offline): play it, but never write it back as an older one
    if (from > SAVE_VERSION) blocked = true;
    return sanitize(migrate(raw));
  } catch (e) {
    console.warn('save could not be read', e);
    keepAside(UNREADABLE, txt); // (a new park may be saved now: this text stays where a grown-up can find it)
    lastW = wOf(txt) ?? null;
    return null;
  }
}

/** Has another copy of the game written the save since this page read or wrote it? */
export function saveChanged() {
  try { const txt = localStorage.getItem(KEY); return !!txt && (wOf(txt) ?? null) !== lastW; } catch { return false; }
}

/**
 * Write the save. `replace`: a different park takes this one's place (a link, a file, start over):
 * the one here is kept in REPLACED first, and whoever wrote it last does not matter.
 * Returns true, false (not written) or 'stale' (another copy of the game wrote a newer one: reload).
 */
export function storeSave(save, { replace = false } = {}) {
  if (blocked) return false;
  let cur = null;
  try { cur = localStorage.getItem(KEY); } catch { return false; }
  if (cur && replace) { try { localStorage.setItem(REPLACED, JSON.stringify({ at: Date.now(), save: cur })); } catch { /* full: carry on */ } }
  else if (cur && (wOf(cur) ?? null) !== lastW) return 'stale';
  save.t = Date.now();
  save.w = Math.random().toString(36).slice(2, 10);
  const txt = JSON.stringify(save);
  for (;;) {
    try {
      localStorage.setItem(KEY, txt);
      lastW = save.w;
      return true;
    } catch (e) {
      // the storage is full: the save always wins, photos make way (oldest first; still shown this visit, #19)
      if (dropOldestPhoto()) continue;
      console.warn('save could not be written', e);
      return false;
    }
  }
}

/** The park an import, a file or "start over" replaced, if there is one (for the grown-ups' "bring it back"). */
export function replacedSave() {
  try { const r = JSON.parse(localStorage.getItem(REPLACED) || 'null'); return r?.save ? { at: r.at, save: sanitize(migrate(JSON.parse(r.save))), txt: r.save } : null; } catch { return null; }
}

/** Bring the replaced park back (the one here goes into its place, so this can be undone too). */
export function restoreReplaced() {
  const r = replacedSave();
  if (!r) return false;
  return storeSave(r.save, { replace: true }) === true;
}

export function clearSave() {
  try {
    const cur = localStorage.getItem(KEY);
    if (cur) localStorage.setItem(REPLACED, JSON.stringify({ at: Date.now(), save: cur })); // ("start over" can be undone by a grown-up)
    localStorage.removeItem(KEY);
    lastW = null;
  } catch { /* ignore */ }
}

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
    v: save.v, n: save.nextId, s: save.stars, r: save.rewards, u: save.unlocked, op: OPEN_KEYS.filter((k) => save.open?.[k]), th: save.theme, g: save.settings, tp: save.tips, f: save.found, dc: save.decor.map((d) => [d.id, d.u, d.v]),
    x: [save.intro ?? 0, Math.round(save.playT ?? 0), save.wishes ?? 0, save.flowers ?? 0], p: save.pending ?? null,
    d: save.dinos.map((d) => [d.id, d.sp, d.seed, Math.round(d.xp), d.in ? 1 : 0, d.outfit.hat ?? 0, d.outfit.eyes ?? 0, d.outfit.neck ?? 0, Math.round(d.since ?? 0)]),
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
  if (Number(slim.v) > SAVE_VERSION) throw new Error('made by a newer game'); // (it would be made older: this page updates first)
  return sanitize(migrate({
    v: slim.v, nextId: slim.n, stars: slim.s, rewards: slim.r, unlocked: slim.u, open: Object.fromEntries((slim.op ?? []).map((k) => [k, true])), theme: slim.th, settings: slim.g, tips: slim.tp, found: slim.f,
    ...(Array.isArray(slim.x) ? { intro: slim.x[0], playT: slim.x[1], wishes: slim.x[2], flowers: slim.x[3] } : {}), pending: slim.p ?? null,
    decor: (slim.dc ?? []).map((d) => (Array.isArray(d) ? { id: d[0], u: d[1], v: d[2] } : d)), // links made before v3 carry plain ids
    dinos: (slim.d ?? []).map((a) => ({ id: a[0], sp: a[1], seed: a[2], xp: a[3], in: !!a[4], since: a[8], outfit: { hat: a[5] || null, eyes: a[6] || null, neck: a[7] || null } })),
  }));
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

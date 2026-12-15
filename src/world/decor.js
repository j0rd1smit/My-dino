// Decorations: things the child can put in the park from the "place" tray.
// Tap a picture and one more of it appears at a free spot on the rim (nothing to
// aim); drag the picture, or a decoration that already stands in the park, and
// it goes exactly where the finger lets go. Dragged onto the toy box at the
// bottom of the screen it is tidied away. A tap on a decoration in the park
// makes it do its little trick.
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const mats = new Map();
const M = (hex, o = {}) => {
  const k = hex + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0, ...o }));
  return mats.get(k);
};
const add = (g, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  m.castShadow = true;
  g.add(m);
  return m;
};
const sphere = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

/**
 * Builders return a Group standing on y = 0, roughly 1–2 m big.
 * userData.tick(group, time, dt) animates it; userData.poke = what a tap does.
 */
const BUILD = {
  balloons() {
    const g = new THREE.Group();
    add(g, sphere(0.14, 8, 6), M(0x8a8f99), [0, 0.08, 0], [0, 0, 0], [1, 0.6, 1]);
    const cols = [0xff4f5e, 0xffd23f, 0x3f8fff];
    const list = [];
    cols.forEach((c, i) => {
      const b = new THREE.Group();
      const a = (i / 3) * Math.PI * 2;
      const top = new V3(Math.cos(a) * 0.3, 1.5 + i * 0.22, Math.sin(a) * 0.2);
      add(b, sphere(0.27), M(c, { roughness: 0.3 }), top.toArray(), [0, 0, 0], [1, 1.18, 1]);
      add(b, new THREE.ConeGeometry(0.05, 0.08, 6), M(c), [top.x, top.y - 0.34, top.z]);
      const len = top.length();
      const s = add(b, new THREE.CylinderGeometry(0.006, 0.006, len, 4), M(0xffffff), [top.x / 2, top.y / 2, top.z / 2]);
      s.quaternion.setFromUnitVectors(new V3(0, 1, 0), top.clone().normalize());
      s.castShadow = false;
      b.userData.phase = i * 2.1;
      g.add(b); list.push(b);
    });
    g.userData.tick = (_, t) => { for (const b of list) { b.rotation.z = Math.sin(t * 1.3 + b.userData.phase) * 0.09; b.rotation.x = Math.cos(t * 1.1 + b.userData.phase) * 0.07; } };
    g.userData.poke = 'pop';
    return g;
  },

  nest() {
    const g = new THREE.Group();
    const twig = M(0x8a6238), dark = M(0x6b4a2a);
    add(g, new THREE.TorusGeometry(0.5, 0.17, 7, 16), twig, [0, 0.16, 0], [Math.PI / 2, 0, 0]);
    add(g, new THREE.TorusGeometry(0.44, 0.12, 6, 12), dark, [0, 0.27, 0], [Math.PI / 2, 0, 0.4]);
    add(g, new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), M(0xc9ad7a), [0, 0.1, 0]);
    const egg = (x, z, c, r) => add(g, sphere(0.15), M(c, { roughness: 0.4 }), [x, 0.27, z], [0.3, r, 0.5], [0.8, 1.05, 0.8]);
    egg(-0.14, 0.05, 0xfff4d6, 0); egg(0.14, -0.04, 0xd6f0ff, 1); egg(0.02, 0.17, 0xffe0e8, 2);
    g.userData.poke = 'wobble';
    return g;
  },

  flowerbed() {
    const g = new THREE.Group();
    const cols = [0xff6f91, 0xffd23f, 0xffffff, 0xc58bff, 0xff9f43, 0x6fd3ff, 0xff6f91];
    cols.forEach((c, i) => {
      const a = i * 2.4, r = i === 0 ? 0 : 0.28 + (i % 3) * 0.14, h = 0.4 + (i % 3) * 0.16;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
      add(g, new THREE.CylinderGeometry(0.02, 0.025, h, 5), M(0x3f9a45), [x, h / 2, z]);
      add(g, sphere(0.055, 8, 6), M(0xffc93f), [x, h + 0.02, z]);
      for (let k = 0; k < 6; k++) { const p = (k / 6) * Math.PI * 2; add(g, sphere(0.07, 8, 6), M(c), [x + Math.cos(p) * 0.09, h, z + Math.sin(p) * 0.09], [0, 0, 0], [1, 0.45, 1]); }
      add(g, sphere(0.09, 6, 5), M(0x4fae4f), [x + 0.07, h * 0.35, z], [0, 0, 0.6], [1, 0.3, 0.6]);
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 1.2) * 0.03; };
    g.userData.poke = 'petals';
    return g;
  },

  mushrooms() {
    const g = new THREE.Group();
    const one = (x, z, s) => {
      add(g, new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.42 * s, 10), M(0xfff3dc), [x, 0.21 * s, z]);
      add(g, new THREE.SphereGeometry(0.34 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xe8423f, { roughness: 0.45 }), [x, 0.38 * s, z], [0, 0, 0], [1, 0.75, 1]);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + s, r = 0.2 * s; add(g, sphere(0.05 * s, 6, 5), M(0xffffff), [x + Math.cos(a) * r, 0.38 * s + 0.17 * s, z + Math.sin(a) * r], [0, 0, 0], [1, 0.5, 1]).castShadow = false; }
      add(g, sphere(0.06 * s, 6, 5), M(0xffffff), [x, 0.38 * s + 0.25 * s, z], [0, 0, 0], [1, 0.5, 1]).castShadow = false;
    };
    one(0, 0, 1.5); one(0.48, 0.2, 0.95); one(-0.4, 0.26, 0.7);
    g.userData.poke = 'boing';
    return g;
  },

  pond() {
    const g = new THREE.Group();
    const rim = add(g, new THREE.CylinderGeometry(0.98, 1.05, 0.07, 22), M(0xb99a6b), [0, 0.035, 0], [0, 0, 0], [1, 1, 0.72]);
    rim.castShadow = false; rim.receiveShadow = true;
    const water = add(g, new THREE.CylinderGeometry(0.86, 0.86, 0.02, 22), M(0x49b9e6, { roughness: 0.15, metalness: 0.1 }), [0, 0.075, 0], [0, 0, 0], [1, 1, 0.72]);
    water.castShadow = false;
    const pad = (x, z, r) => { const p = add(g, new THREE.CylinderGeometry(r, r, 0.015, 10, 1, false, 0.4, Math.PI * 1.8), M(0x49a84a), [x, 0.09, z]); p.castShadow = false; return p; };
    pad(-0.3, 0.12, 0.2); pad(0.35, -0.15, 0.16);
    add(g, sphere(0.06, 8, 6), M(0xffb3d6), [-0.3, 0.13, 0.12]);
    add(g, sphere(0.2, 7, 5), M(0x8a8f99), [0.78, 0.1, 0.42], [0, 0.5, 0], [1, 0.6, 0.8]);
    g.userData.poke = 'splash';
    g.userData.low = true;
    return g;
  },

  pinwheel() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.03, 0.035, 1.5, 6), M(0xf2e6d0), [0, 0.75, 0]);
    const wheel = new THREE.Group();
    wheel.position.set(0, 1.45, 0.06);
    const cols = [0xff4f5e, 0xffd23f, 0x3f8fff, 0x4fd06a, 0xff9f43, 0xb57bff];
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 3), M(cols[i], { side: THREE.DoubleSide }));
      const a = (i / 6) * Math.PI * 2;
      blade.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0);
      blade.rotation.z = a - Math.PI / 2;
      blade.scale.set(1, 1, 0.25);
      blade.castShadow = true;
      wheel.add(blade);
    }
    add(wheel, sphere(0.06, 8, 6), M(0xffffff), [0, 0, 0.04]);
    g.add(wheel);
    g.userData.spin = 1.5;
    g.userData.tick = (o, t, dt) => { o.userData.spin += (1.5 - o.userData.spin) * Math.min(1, dt * 0.6); wheel.rotation.z -= dt * o.userData.spin; };
    g.userData.poke = 'spin';
    return g;
  },

  snowman() {
    const g = new THREE.Group();
    const snow = M(0xffffff, { roughness: 0.9 });
    add(g, sphere(0.42), snow, [0, 0.38, 0]);
    add(g, sphere(0.31), snow, [0, 0.95, 0]);
    add(g, sphere(0.23), snow, [0, 1.4, 0]);
    add(g, new THREE.ConeGeometry(0.045, 0.24, 8), M(0xff8a3c), [0, 1.4, 0.3], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) add(g, sphere(0.03, 6, 5), M(0x22262e), [s * 0.085, 1.47, 0.2]);
    for (let i = 0; i < 3; i++) add(g, sphere(0.032, 6, 5), M(0x22262e), [0, 0.8 + i * 0.14, 0.29 - Math.abs(i - 1) * 0.03]);
    add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14), M(0x22262e), [0, 1.59, 0]);
    add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.2, 14), M(0x22262e), [0, 1.7, 0]);
    add(g, new THREE.TorusGeometry(0.2, 0.05, 6, 14), M(0xe8425a), [0, 1.2, 0], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) add(g, new THREE.CylinderGeometry(0.015, 0.02, 0.5, 5), M(0x6b4a2a), [s * 0.45, 1.05, 0], [0, 0, -s * 1.0]);
    g.userData.poke = 'boing';
    return g;
  },

  sandcastle() {
    const g = new THREE.Group();
    const sand = M(0xe9c98a), dark = M(0xd7b372);
    add(g, new THREE.CylinderGeometry(0.62, 0.7, 0.3, 16), sand, [0, 0.15, 0]);
    add(g, new THREE.CylinderGeometry(0.3, 0.34, 0.5, 12), sand, [0, 0.55, 0]);
    add(g, new THREE.ConeGeometry(0.34, 0.3, 12), dark, [0, 0.95, 0]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78, x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52;
      add(g, new THREE.CylinderGeometry(0.14, 0.16, 0.5, 10), sand, [x, 0.25, z]);
      add(g, new THREE.ConeGeometry(0.17, 0.2, 10), dark, [x, 0.6, z]);
    }
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), M(0xffffff), [0, 1.25, 0]);
    const flag = add(g, new THREE.ConeGeometry(0.09, 0.22, 3), M(0xff4f5e, { side: THREE.DoubleSide }), [0.11, 1.36, 0], [0, 0, -Math.PI / 2], [1, 1, 0.1]);
    g.userData.tick = (_, t) => { flag.rotation.y = Math.sin(t * 3) * 0.4; };
    g.userData.poke = 'boing';
    return g;
  },

  rainbow() {
    const g = new THREE.Group();
    const cols = [0xff4f5e, 0xff9f43, 0xffe14f, 0x4fd06a, 0x3f9bff, 0xa56bff];
    cols.forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(3.3 - i * 0.26, 0.135, 6, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, fog: false }));
      g.add(m);
    });
    const cloud = M(0xffffff, { roughness: 1 });
    for (const s of [1, -1]) for (const [dx, dy, r] of [[0, 0.1, 0.55], [0.5, 0, 0.42], [-0.5, 0, 0.42], [0.15, 0.4, 0.4]]) add(g, sphere(r, 10, 8), cloud, [s * 2.65 + dx, dy + 0.15, 0.1]).castShadow = false;
    g.userData.poke = 'sparkle';
    g.userData.far = true; // stands well behind the park instead of on a rim spot
    return g;
  },
};

/** Catalogue in tray order; the first two are available from the start. */
export const DECOR_IDS = Object.keys(BUILD);
export const STARTER_DECOR = ['balloons', 'nest'];
/** How many copies of one decoration, and how many decorations in all, the park holds. */
export const MAX_COPIES = 3, MAX_DECOR = 16;
/** How much room a decoration takes on the ground (dinosaurs walk around it). */
const SOLID = { balloons: 0.3, nest: 0.6, flowerbed: 0.5, mushrooms: 0.6, pinwheel: 0.25, snowman: 0.5, sandcastle: 0.75 };
/** Positions are stored as fractions of the paddock (u = x / rx, v = z / rz), so they keep their place when it grows. */
const REACH = 1.3; // … and may stand this far out: on the rim just outside the fence
const FRONT = 0.9; // but not in front of it, where presents are opened
/**
 * A thing a dinosaur goes to and uses (some species' favourite: dino/favourites.js) stands
 * inside the paddock, where the dinosaurs can walk: never out on the rim.
 */
const INSIDE = 0.76;
const INSIDE_IDS = new Set(['pond', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log']);

export function makeDecor(id) {
  const g = BUILD[id]?.() ?? new THREE.Group();
  g.userData.id = id;
  return g;
}


/** The decorations standing in the park. */
export class Decor {
  constructor(game) {
    this.game = game;
    this.group = game.world.decor;
    this.list = []; // { id, obj, pos, u, v, far, low, solid, pop, wob, wobT, held, lift }
  }

  count(id) { let n = 0; for (const it of this.list) if (it.id === id) n++; return n; }
  has(id) { return this.count(id) > 0; }

  /** What goes into the save. */
  toSave() { return this.list.map((it) => ({ id: it.id, u: +it.u.toFixed(3), v: +it.v.toFixed(3) })); }

  /** Rebuild from the save (no fanfare). */
  load(arr) {
    for (const it of [...this.list]) this._drop(it);
    for (const d of arr) {
      if (!BUILD[d.id] || this.list.length >= MAX_DECOR || this.count(d.id) >= MAX_COPIES) continue;
      this._make(d.id, d.u, d.v, false);
    }
    this.layout(true);
  }

  _make(id, u, v, animate) {
    const obj = makeDecor(id);
    const far = !!obj.userData.far, low = !!obj.userData.low;
    const it = { id, obj, pos: new V3(), u: 0, v: 0, far, low, inside: INSIDE_IDS.has(id), user: null, solid: SOLID[id] ?? 0, pop: animate ? 0.01 : 1, wob: animate ? 1 : 0, wobT: 0, held: false, lift: 0 };
    this._setUV(it, u, v);
    this.list.push(it);
    this.group.add(obj);
    this._place(it);
    obj.position.copy(it.pos);
    this._turn(it);
    return it;
  }

  _drop(it) {
    this.group.remove(it.obj);
    it.obj.traverse((c) => c.geometry?.dispose());
    this.list.splice(this.list.indexOf(it), 1);
  }

  /** Keep a wanted spot inside the area where decorations may stand. */
  _setUV(it, u, v) {
    if (it.far) { it.u = 0; it.v = -2; return; }
    if (!Number.isFinite(u) || !Number.isFinite(v)) { u = 0; v = -1.2; }
    const k = Math.hypot(u, v), max = it.inside ? INSIDE : REACH;
    if (k > max) { u *= max / k; v *= max / k; }
    it.u = u; it.v = Math.min(FRONT, v);
  }

  _place(it) {
    const b = this.game.world.bounds;
    if (it.far) it.pos.set(0, 0, -(b.rz + 3.2));
    else it.pos.set(it.u * b.rx, 0, it.v * b.rz);
  }

  _turn(it) { it.obj.rotation.y = it.far ? 0 : Math.atan2(-it.pos.x, -it.pos.z + 0.01) * 0.5; } // a little towards the middle

  /**
   * A free place on the rim at the back or the sides: where a decoration goes when nobody says where.
   * inside: for a thing the dinosaurs use – the same arc, but within the paddock.
   */
  _freeSpot(inside = false) {
    const b = this.game.world.bounds;
    let best = [0, -1.2], bd = -1;
    for (let i = 0; i < 13; i++) {
      const th = ((12 + i * 13) * Math.PI) / 180;
      const u = Math.cos(th) * (inside ? INSIDE : 1 + 0.95 / b.rx), v = -Math.sin(th) * (inside ? INSIDE : 1 + 0.95 / b.rz);
      let d = 1e9;
      for (const o of this.list) if (!o.far) d = Math.min(d, Math.hypot((u - o.u) * b.rx, (v - o.v) * b.rz));
      d -= Math.abs(i - 6) * 0.05; // all else equal: nearer the middle
      if (d > bd) { bd = d; best = [u, v]; }
    }
    return best;
  }

  /**
   * Put one (more) of `id` in the park. ground = where on the ground (null: a free rim spot).
   * When the park is full, the oldest copy of this kind moves there instead: never a "no".
   */
  add(id, ground = null) {
    const G = this.game, b = G.world.bounds;
    if (!BUILD[id]) return null;
    const [u, v] = ground ? [ground.x / b.rx, ground.z / b.rz] : this._freeSpot(INSIDE_IDS.has(id));
    const far = id === 'rainbow';
    let it = null;
    if ((far && this.has(id)) || this.count(id) >= MAX_COPIES || this.list.length >= MAX_DECOR) {
      it = this.list.find((o) => o.id === id) ?? null;
      if (!it) { this._drop(this.list.find((o) => !o.far) ?? this.list[0]); }
      else if (far) { this.poke(it); return it; }
      else { // the oldest one hops over (and becomes the newest)
        G.fx.puff(it.pos.clone().setY(0.6), 5);
        this.list.splice(this.list.indexOf(it), 1); this.list.push(it);
        this._setUV(it, u, v); this._place(it);
        it.obj.position.copy(it.pos); it.pop = 0.01; it.wob = 1;
      }
    }
    if (!it) it = this._make(id, u, v, true);
    this._turn(it);
    const p = it.pos.clone().setY(0.8);
    G.fx.puff(p, 6); G.fx.stars(p, 6);
    G.audio.sfx('plop'); G.audio.sfx('star', { delay: 0.15 });
    for (const a of G.actors) if (!a.busy && !a.asleep) { a.lookTarget = it.pos; a.lookTime = 3; }
    G.favourites?.placed(it); // somebody's favourite thing? It comes to use it (and a wish for it is done)
    return it;
  }

  /** Tidy one away. */
  remove(it) {
    const G = this.game;
    if (!this.list.includes(it)) return;
    G.fx.puff(it.obj.position.clone().setY(0.6), 8);
    G.audio.sfx('poof');
    this._drop(it);
  }

  // ------------------------------------------------------------ dragging
  /** A finger picked this one up. */
  grab(it) { if (it.far) return false; it.held = true; it.wob = 0.6; this.game.audio.sfx('pop', { gain: 0.5 }); return true; }

  /** …and carries it over the ground. away = it hovers over the toy box (it will be tidied away). */
  carry(it, ground, away = false) {
    const b = this.game.world.bounds;
    this._setUV(it, ground.x / b.rx, ground.z / b.rz);
    this._place(it);
    it.away = away;
  }

  /** The finger let go. */
  release(it) {
    const G = this.game;
    it.held = false;
    if (it.away) { this.remove(it); return false; }
    this._turn(it);
    it.wob = 0.8;
    G.audio.sfx('plop');
    G.fx.puff(it.pos.clone().setY(0.15), 5);
    return true;
  }

  /** Paddock changed size: decorations slide to their new spots. */
  layout(instant = false) {
    for (const it of this.list) { this._place(it); if (instant) it.obj.position.copy(it.pos); }
  }

  /** Ray pick for touches. Returns the decoration or null. */
  pick(ray) {
    let best = null, bt = 1e9;
    for (const it of this.list) {
      if (it.far) continue;
      const c = _v.copy(it.pos).setY(it.low ? 0.1 : 0.7);
      const r = it.low ? 0.9 : 0.75;
      _w.subVectors(c, ray.origin);
      const t = _w.dot(ray.direction);
      if (t < 0) continue;
      if (_w.lengthSq() - t * t < r * r && t < bt) { bt = t; best = it; }
    }
    return best;
  }

  /** One to go and look at (for a curious dinosaur). */
  random() {
    const c = this.list.filter((it) => !it.far && !it.held && !it.user);
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }

  /** A finger (or a curious nose) touched a decoration. */
  poke(it) {
    if (!it || !this.list.includes(it)) return;
    const G = this.game, kind = it.obj.userData.poke;
    const top = it.pos.clone().setY(1.2);
    it.wob = 1;
    if (kind === 'pop') { G.audio.sfx('boing'); G.fx.confetti(top.setY(1.7), 10); }
    else if (kind === 'splash') { G.audio.sfx('plop'); G.fx.burst('crumb', it.pos.clone().setY(0.2), 10, { speed: 1.4, up: 2.6, gravity: -8, life: 0.7, size: 0.12, color: 0x9fdcff }); G.fx.ripple(it.pos, 0xffffff, 2.2); }
    else if (kind === 'petals') { G.audio.sfx('pop', { gain: 0.6 }); G.fx.burst('crumb', top.setY(0.6), 10, { speed: 1, up: 1.8, gravity: -3, life: 1.2, size: 0.12, colors: [0xff6f91, 0xffd23f, 0xffffff, 0xc58bff] }); }
    else if (kind === 'spin') { it.obj.userData.spin = 16; G.audio.sfx('whoosh'); }
    else if (kind === 'sparkle') { G.audio.sfx('star'); G.fx.sparkle(top.setY(2.5), 12, 0.7); }
    else { G.audio.sfx(kind === 'wobble' ? 'wobble' : 'boing'); G.fx.stars(top, 3); }
  }

  update(dt, time) {
    for (const it of this.list) {
      const o = it.obj;
      it.pop += ((it.away ? 0.5 : 1) - it.pop) * Math.min(1, dt * 9);
      it.wob *= Math.exp(-dt * 3);
      it.wobT += dt;
      it.lift += ((it.held ? 0.45 : 0) - it.lift) * Math.min(1, dt * 10);
      const k = Math.min(1, dt * (it.held ? 18 : 3));
      o.position.x += (it.pos.x - o.position.x) * k; o.position.z += (it.pos.z - o.position.z) * k;
      o.position.y = it.lift;
      const sq = 1 + Math.sin(it.wobT * 16) * (it.wob + (it.held ? 0.25 : 0)) * 0.12;
      o.scale.set(it.pop / Math.sqrt(sq), it.pop * sq, it.pop / Math.sqrt(sq));
      o.userData.tick?.(o, time, dt);
    }
  }
}

const _v = new V3();
const _w = new V3();

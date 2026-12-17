// Decorations: things the child can put in the park from the "place" tray.
// Tap a picture and one more of it appears at a free spot on the rim (nothing to
// aim); drag the picture, or a decoration that already stands in the park, and
// it goes exactly where the finger lets go. Dragged onto the toy box at the
// bottom of the screen it is tidied away. A tap on a decoration in the park
// makes it do its little trick.
import * as THREE from '../three.js';
import { GeoBuf, frond, fern, trunk, col, makeRng } from './props.js';
import { fxTexture } from './fx.js';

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

// The dinosaurs' favourite things are "triangle soup" like the scenery (props.js): one mesh
// with vertex colours each, so a thing costs a single draw call.
const soupMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
const wetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, side: THREE.DoubleSide });
const soup = (g, fn, mat = soupMat) => {
  const b = new GeoBuf();
  fn(b);
  const m = new THREE.Mesh(b.build(), mat);
  m.castShadow = true; m.receiveShadow = mat === wetMat;
  g.add(m);
  return m;
};
const ICO = new THREE.IcosahedronGeometry(1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0); // (20 triangles: knobs, pebbles, little bones)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); // a unit stick for `stick()`
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const mixc = (a, b, t) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
const _up = new V3(0, 1, 0);
/** A round stick from a to c (posts, ropes, bones). pre = a matrix applied after (a tilted slab). */
function stick(b, a, c, r, ca, cc = ca, pre = null) {
  const d = new V3().subVectors(c, a), len = d.length();
  const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()), new V3(r, len, r));
  if (pre) m.premultiply(pre);
  b.add(CYL, m, (v) => (v.y > 0 ? cc : ca));
}
/** A lumpy ball: an icosahedron pushed in and out by a hash of the corner (the same corner moves the same way, so there are no cracks). The clipped hedge. */
const LEAFY = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(Math.round(v.x * 50) * 12.9898 + Math.round(v.y * 50) * 78.233 + Math.round(v.z * 50) * 37.719) * 43758.5453;
    v.multiplyScalar(0.9 + 0.2 * (h - Math.floor(h)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
})();
/**
 * A soup material whose glow takes the colour of each vertex (the lanterns: a red one glows red).
 * `emissiveIntensity` is the glow; every lantern string has its own copy (they share one shader).
 */
const glowShader = (s) => { s.fragmentShader = s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb;'); };
const glowMat = () => { // (a new one each time: `clone()` would leave the shader change behind)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = glowShader;
  return m;
};
/** The soft round spot of the fx (a radial fade), made on first use: the lanterns' light on the ground and their halos. */
let softTex = null;
const soft = () => (softTex ??= fxTexture('puff'));
const SPH = new THREE.SphereGeometry(1, 10, 8); // a paper lantern
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** Falling water: light blue with white and darker streaks, repeating both ways (every waterfall scrolls its own copy). */
let waterTexture = null;
function waterTex() {
  if (waterTexture) return waterTexture;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const c = cv.getContext('2d'), rnd = makeRng(7);
  c.fillStyle = '#7fd0f4'; c.fillRect(0, 0, 64, 128);
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 64, y = rnd() * 128, len = 14 + rnd() * 34, white = i % 3 !== 0;
    c.strokeStyle = white ? 'rgba(255,255,255,0.9)' : 'rgba(47,151,207,0.8)'; c.lineWidth = white ? 3 + rnd() * 4 : 2 + rnd() * 2;
    for (const dy of [0, -128, 128]) for (const dx of [0, -64, 64]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx, y + dy + len); c.stroke(); } // (drawn wrapped, so the picture repeats without a seam)
  }
  waterTexture = new THREE.CanvasTexture(cv);
  waterTexture.colorSpace = THREE.SRGBColorSpace;
  waterTexture.wrapS = waterTexture.wrapT = THREE.RepeatWrapping;
  return waterTexture;
}
/**
 * A faceted mound / slab / boulder: rings [radius, y] from the ground up, closed with a flat
 * top. wob(angle, ring) pushes the outline in and out; sz squashes it front to back.
 */
function mound(b, rings, seg, colAt, wob = () => 0, sz = 1, at = [0, 0, 0]) {
  const pt = (i, j) => { const a = (j / seg) * Math.PI * 2, r = rings[i][0] * (1 + wob(a, i)); return new V3(at[0] + Math.cos(a) * r, at[1] + rings[i][1], at[2] + Math.sin(a) * r * sz); };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) b.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), colAt(i, j), colAt(i + 1, j), colAt(i + 1, j + 1), colAt(i, j + 1));
  const top = rings.length - 1, c = new V3(at[0], at[1] + rings[top][1], at[2]);
  for (let j = 0; j < seg; j++) b.tri(c, pt(top, j + 1), pt(top, j), colAt(top + 1, j), colAt(top, j + 1), colAt(top, j));
}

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
    // seven flowers, each a stem (with its leaf) and a head on the upper half of the stem: one mesh each, so
    // a thirsty bed (world/garden.js, userData.droop) can lean its stems and hang its heads, and bloom when watered
    const g = new THREE.Group();
    const cols = [0xff6f91, 0xffd23f, 0xffffff, 0xc58bff, 0xff9f43, 0x6fd3ff, 0xff6f91];
    const stem = col(0x3f9a45), leaf = col(0x4fae4f), mid = col(0xffc93f);
    const headMat = soupMat.clone(); // (its own: the colours fade while it is thirsty)
    const cyl = new THREE.CylinderGeometry(0.0225, 0.0225, 1, 5);
    const flowers = [];
    cols.forEach((c, i) => {
      const a = i * 2.4, r = i === 0 ? 0 : 0.28 + (i % 3) * 0.14, h = 0.4 + (i % 3) * 0.16;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
      const F = new THREE.Group(), top = new THREE.Group();
      F.position.set(x, 0, z);
      soup(F, (b) => {
        b.add(cyl, M4([0, h / 4, 0], [1, h / 2, 1]), () => stem);
        b.add(ICO, M4([0.07, h * 0.35, 0], [0.09, 0.027, 0.054], [0, 0, 0.6]), () => leaf);
      });
      top.position.y = h / 2;
      soup(top, (b) => {
        b.add(cyl, M4([0, h / 4, 0], [1, h / 2, 1]), () => stem);
        b.add(ICO, M4([0, h / 2 + 0.02, 0], [0.055, 0.055, 0.055]), () => mid);
        for (let k = 0; k < 6; k++) { const p = (k / 6) * Math.PI * 2; b.add(ICO, M4([Math.cos(p) * 0.09, h / 2, Math.sin(p) * 0.09], [0.07, 0.032, 0.07]), () => col(c)); }
      }, headMat);
      F.add(top); g.add(F);
      // a thirsty flower leans away from the middle (the one in the middle: towards the front)
      const out = r ? new V3(x, 0, z).normalize() : new V3(0.3, 0, 1).normalize();
      flowers.push({ F, top, axis: new V3(out.z, 0, -out.x), k: 0.85 + 0.3 * ((i * 0.37) % 1) });
    });
    cyl.dispose();
    const dry = new THREE.Color(0xa08a66);
    g.userData.droop = 0; g.userData.bloom = 0;
    let cur = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      cur += (o.userData.droop - cur) * Math.min(1, dt * 2.5);
      o.userData.bloom = Math.max(0, o.userData.bloom - dt * 0.8);
      const bl = 1 + 0.35 * Math.sin(Math.PI * Math.min(1, o.userData.bloom));
      o.rotation.z = Math.sin(t * 1.2) * 0.03 * (1 - cur);
      for (const f of flowers) {
        f.F.quaternion.setFromAxisAngle(f.axis, 0.42 * cur * f.k);
        f.top.quaternion.setFromAxisAngle(f.axis, 1.6 * cur * f.k); // the head hangs down
        f.top.scale.setScalar(bl * (1 - 0.25 * cur)); // and the petals close a little
      }
      headMat.color.setRGB(1, 1, 1).lerp(dry, cur * 0.85);
    };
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

  // ---- the long gift ladder (#106): more to unwrap, nothing more on the ground. Each has its own
  // silhouette from across the room, and a tap sets it off (`userData.kick` is set by `poke`). ----

  /** Round paper lanterns on a string between two posts. At night they glow in their own colours and light the ground. */
  lanterns() {
    const g = new THREE.Group();
    const wood = col(0x8a5a34), woodL = col(0xb98a55), stone = col(0x8b8f96), rope = col(0x4a3a30), cap = col(0x3c3430);
    const H = 1.95, X = 0.95, SAG = 0.3;
    soup(g, (b) => {
      for (const s of [-1, 1]) {
        stick(b, new V3(s * X, 0, 0), new V3(s * X, H + 0.03, 0), 0.055, wood, woodL);
        b.add(ICO, M4([s * X, H + 0.06, 0], [0.085, 0.085, 0.085]), () => woodL);
        b.add(ICO0, M4([s * X, 0.03, 0], [0.18, 0.08, 0.16], [0, s, 0]), () => stone);
      }
    });
    const line = new THREE.Group(); // the string and its lanterns sway about the tops of the posts
    line.position.y = H; g.add(line);
    const y = (x) => -SAG * (1 - (x / X) ** 2);
    const cols = [0xff5a4e, 0xffa53a, 0xff7fb0, 0xffd03a], xs = [-0.62, -0.21, 0.21, 0.62];
    const mat = glowMat(), halo = [];
    soup(line, (b) => {
      const N = 10;
      for (let i = 0; i < N; i++) { const x0 = -X + (2 * X * i) / N, x1 = x0 + (2 * X) / N; stick(b, new V3(x0, y(x0), 0), new V3(x1, y(x1), 0), 0.013, rope); }
      xs.forEach((x, k) => {
        const r = k % 2 ? 0.18 : 0.2, top = y(x) - (k % 2 ? 0.14 : 0.05), c = col(cols[k]), rib = c.clone().multiplyScalar(0.78), cy = top - 0.04 - r * 0.86;
        stick(b, new V3(x, y(x), 0), new V3(x, top, 0), 0.009, rope);
        b.add(SPH, M4([x, cy, 0], [r, r * 0.86, r]), (v) => (Math.abs(v.y) > 0.9 ? cap : Math.abs(v.y) > 0.6 && Math.abs(v.y) < 0.8 ? rib : c));
        for (const d of [1, -1]) b.add(CYL, M4([x, cy + d * r * 0.86, 0], [r * 0.5, 0.06, r * 0.5]), () => cap); // the little rims top and bottom
        stick(b, new V3(x, cy - r * 0.86 - 0.03, 0), new V3(x, cy - r * 0.86 - 0.13, 0), 0.012, c); // a tassel
        const h = c.clone().lerp(col(0xfff2c0), 0.45);
        halo.push([x, cy, r + 0.05, h]); // (in front of it, so the lantern itself does not hide its glow)
      });
    }, mat);
    let lit = null; // the light: a warm patch on the ground and a soft halo round every lantern (made the first night)
    const light = () => {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.6), new THREE.MeshBasicMaterial({ map: soft(), color: 0xff9640, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.04, 0.15); pool.renderOrder = 1;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(halo.flatMap((h) => h.slice(0, 3)), 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(halo.flatMap((h) => [h[3].r, h[3].g, h[3].b]), 3));
      const glow = new THREE.Points(geo, new THREE.PointsMaterial({ map: soft(), size: 1.8, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(pool); line.add(glow);
      return { pool, glow };
    };
    let ang = 0, vel = 0, flash = 0;
    g.userData.tick = (o, t, dt = 0.016, night = 0) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; vel += 1.1; flash = 1; }
      vel += (-14 * ang - 2.2 * vel) * dt; ang += vel * dt; // a nudge rocks the string, and it settles
      line.rotation.x = ang + Math.sin(t * 1.1) * 0.04;
      flash = Math.max(0, flash - dt * 0.7);
      mat.emissiveIntensity = night * 0.6 + flash * 0.45;
      mat.color.setScalar(1 - 0.45 * night); // (lit from inside, not from the moon: they keep their colours instead of going white)
      if (night > 0.01 || flash > 0) {
        lit ??= light();
        lit.pool.material.opacity = night;
        lit.glow.material.opacity = Math.min(1, night * 0.6 + flash * 0.5);
        lit.pool.visible = lit.glow.visible = true;
      } else if (lit) lit.pool.visible = lit.glow.visible = false;
    };
    g.userData.dispose = () => { mat.dispose(); if (lit) { lit.pool.material.dispose(); lit.glow.material.dispose(); } };
    g.userData.poke = 'glow';
    g.userData.pickY = 1.1; // (they hang high: a finger on a lantern picks them)
    return g;
  },

  /** A long-neck's skeleton in a slab of sandstone, like in a museum: round bones, a round head, no teeth. And a bone in the sand. */
  fossil() {
    const g = new THREE.Group();
    const lo = col(0x9c7350), hi = col(0xcf9f6c), bone = col(0xfdf3dc), boneD = col(0xe9d5ab), eye = col(0x8a6444), sand = col(0xe6cc98), sandD = col(0xcfae76), peb = col(0x968b7e);
    const W = 1.05, HS = 0.78, HT = 0.74, D = 0.24, FZ = D / 2 + 0.06; // half width, straight sides, the round top, thickness; FZ = the front face
    const shape = new THREE.Shape();
    shape.moveTo(-W, 0); shape.lineTo(W, 0); shape.lineTo(W, HS); shape.absellipse(0, HS, W, HT, 0, Math.PI, false); shape.lineTo(-W, 0);
    const slab = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 9 });
    const T = M4([0, -0.02, -0.12], [1, 1, 1], [-0.1, 0, 0]); // (leaning back a little)
    const S = T.clone().multiply(M4([-0.05, -0.03, 0], [1.06, 1.08, 1])); // the skeleton on its face
    soup(g, (b) => {
      b.add(slab, M4([0, 0, -D / 2], [1, 1, 1]).premultiply(T), (v) => mixc(lo, hi, v.y / (HS + HT) + ((Math.round(v.x * 4) + Math.round(v.y * 4)) % 2) * 0.08));
      const at = (x, y) => new V3(x, y, FZ + 0.01);
      const blob = (geo, x, y, s, rot = [0, 0, 0], c = bone) => b.add(geo, M4([x, y, FZ + s[2] * 0.4], s, rot).premultiply(S), (v) => (v.z > 0.3 ? c : boneD));
      // the spine, tail tip → hips → shoulders → neck: a row of chunky round vertebrae
      const path = [[-0.88, 0.4, 0.038], [-0.63, 0.56, 0.055], [-0.37, 0.71, 0.068], [-0.23, 0.77, 0.074], [0.05, 0.81, 0.076], [0.18, 0.79, 0.07], [0.28, 0.88, 0.064], [0.43, 1.06, 0.056]];
      for (let k = 0; k < path.length - 1; k++) {
        const [x0, y0, r0] = path[k], [x1, y1, r1] = path[k + 1], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 0.1)), a = Math.atan2(y1 - y0, x1 - x0);
        for (let i = 0; i < n; i++) { const t = i / n, r = r0 + (r1 - r0) * t; blob(ICO0, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, [r * 0.72, r, 0.05], [0, 0, a]); }
      }
      blob(ICO, -0.24, 0.73, [0.12, 0.08, 0.05]); // hip
      blob(ICO, 0.16, 0.74, [0.1, 0.075, 0.05]); // shoulder
      for (const x of [-0.15, -0.05, 0.05]) { // ribs
        stick(b, at(x, 0.76), at(x + 0.045, 0.62), 0.03, bone, bone, S);
        stick(b, at(x + 0.045, 0.62), at(x + 0.01, 0.49), 0.027, bone, bone, S);
      }
      for (const [x0, x1, x2] of [[-0.24, -0.2, -0.25], [0.16, 0.2, 0.17]]) { // legs: thigh, knee, shin, foot
        stick(b, at(x0, 0.72), at(x1, 0.5), 0.04, bone, bone, S);
        stick(b, at(x1, 0.5), at(x2, 0.27), 0.035, bone, bone, S);
        blob(ICO0, x1, 0.5, [0.05, 0.05, 0.045]);
        blob(ICO0, x2 + 0.04, 0.245, [0.09, 0.036, 0.045]);
      }
      // the head: round, nose a little down, a round eye (no teeth)
      blob(ICO, 0.53, 1.12, [0.15, 0.1, 0.06], [0, 0, -0.2]);
      blob(ICO, 0.645, 1.075, [0.085, 0.066, 0.055], [0, 0, -0.3]);
      b.add(ICO0, M4([0.52, 1.14, FZ + 0.07], [0.034, 0.034, 0.02]).premultiply(S), () => eye);
      // sand heaped at its foot, a few pebbles and a bone lying in front
      mound(b, [[1.18, 0], [1.08, 0.1], [0.9, 0.16]], 12, (i) => (i ? sand : sandD), (a) => 0.06 * Math.sin(a * 4 + 1), 0.42, [0, 0, -0.08]);
      b.add(ICO0, M4([-0.95, 0.06, 0.38], [0.12, 0.08, 0.1], [0, 0.7, 0]), () => peb);
      b.add(ICO0, M4([1.05, 0.05, 0.25], [0.09, 0.06, 0.08], [0, 0.2, 0]), () => peb);
      const B = M4([0.5, 0.05, 0.55], [1, 1, 1], [0, 0.45, 0]);
      stick(b, new V3(-0.2, 0, 0), new V3(0.2, 0, 0), 0.04, bone, bone, B);
      for (const x of [-0.21, 0.21]) for (const z of [-0.045, 0.045]) b.add(ICO0, B.clone().multiply(M4([x, 0.01, z], [0.06, 0.055, 0.06])), (v) => (v.y > 0 ? bone : boneD));
    });
    slab.dispose();
    g.userData.poke = 'dust';
    return g;
  },

  /** A little waterfall: a rock with a spring on top, the water tumbling down into a round basin with foam and splashes. */
  waterfall() {
    const g = new THREE.Group();
    const lo = col(0x6f7680), hi = col(0xa9b0b8), top = col(0xc4cad0), moss = col(0x6fae4f), water = col(0x5cc4ec), deep = col(0x2f97cf), rimL = col(0xb4bac1), rimD = col(0x858c95);
    const BZ = 0.48, BR = 0.5; // the basin: where, how big
    soup(g, (b) => {
      const w = (a, i) => 0.08 * Math.sin(a * 3 + i) + 0.05 * Math.sin(a * 5 + 1 + i);
      mound(b, [[0.68, 0], [0.63, 0.45], [0.5, 0.9], [0.34, 1.18], [0.22, 1.26]], 9, (i, j) => (i > 4 ? top : mixc(lo, hi, i / 4 + ((j * 7) % 3) * 0.07)), w, 0.8, [0, 0, -0.36]);
      mound(b, [[0.32, 0], [0.28, 0.3], [0.16, 0.42]], 7, (i) => mixc(lo, hi, i / 2), (a) => 0.1 * Math.sin(a * 3), 0.9, [0.58, 0, -0.22]); // a smaller rock beside it
      b.add(ICO, M4([-0.12, 1.255, -0.44], [0.15, 0.035, 0.12], [0, 0.4, 0]), () => moss);
      b.add(ICO, M4([0.56, 0.42, -0.22], [0.13, 0.03, 0.1]), () => moss);
      const disc = (cx, cy, cz, r, n, sz = 1) => { for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2; b.tri(new V3(cx, cy, cz), new V3(cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r * sz), new V3(cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r * sz), deep, water, water); } };
      disc(0, 1.265, -0.3, 0.15, 8); // the spring on top
      disc(0, 0.1, BZ, BR, 18, 0.85); // the basin
      for (let k = 0; k < 13; k++) { // its ring of round stones
        const a = (k / 13) * Math.PI * 2 + 0.2, r = BR + 0.04;
        b.add(ICO0, M4([Math.cos(a) * r, 0.07, BZ + Math.sin(a) * r * 0.85], [0.12 + 0.03 * Math.sin(k * 2.3), 0.1, 0.1], [0, -a, 0]), (v) => (v.y > 0.3 ? rimL : rimD));
      }
    });
    // the falling water: a curved sheet with a streaky picture that runs down it
    const geo = new THREE.PlaneGeometry(1, 1, 1, 10), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const s = 1 - uv.getY(i), wd = 0.34 + 0.18 * s;
      p.setXYZ(i, (uv.getX(i) - 0.5) * wd, 1.25 - 1.15 * s, -0.13 + 0.56 * Math.sqrt(s));
    }
    geo.computeVertexNormals();
    const tex = waterTex().clone(); tex.needsUpdate = true; tex.repeat.set(1, 1.6);
    const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0x3a4a55, roughness: 0.25, metalness: 0, side: THREE.DoubleSide }));
    g.add(sheet);
    const foam = soup(g, (b) => { // where it lands: a ring of foam, and drops that jump
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; b.add(ICO0, M4([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.12], [0.1, 0.07, 0.09], [0, a, 0]), () => col(0xffffff)); }
      b.add(ICO0, M4([0, 0.02, 0], [0.16, 0.08, 0.12]), () => col(0xf2fbff));
    });
    foam.position.set(0, 0.11, 0.43); foam.castShadow = false;
    const drops = soup(g, (b) => { for (let k = 0; k < 5; k++) { const a = k * 1.26; b.add(ICO0, M4([Math.cos(a) * 0.3, (k % 2) * 0.08, Math.sin(a) * 0.2], [0.04, 0.05, 0.04]), () => col(0xe4f6ff)); } });
    drops.position.set(0, 0.16, 0.43); drops.castShadow = false;
    let off = 0, gush = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      if (o.userData.kick) { o.userData.kick = 0; gush = 1; }
      gush = Math.max(0, gush - dt * 0.4);
      off = (off + dt * (1.1 + gush * 2.2)) % 1;
      tex.offset.y = off;
      const f = 1 + gush * 0.5;
      foam.scale.set(f * (1 + 0.08 * Math.sin(t * 11)), f * (1 + 0.3 * Math.sin(t * 13 + 1)), f * (1 + 0.08 * Math.cos(t * 9)));
      drops.position.y = 0.14 + Math.abs(Math.sin(t * 5.5)) * (0.12 + gush * 0.2);
      drops.rotation.y = t * 1.7;
      drops.scale.setScalar(f);
    };
    g.userData.dispose = () => { sheet.material.dispose(); tex.dispose(); };
    g.userData.poke = 'splash';
    return g;
  },

  /** A hedge clipped into a long-neck dinosaur, standing on four stumpy legs in a bed of earth with a few flowers. */
  hedge() {
    const g = new THREE.Group();
    const dark = col(0x2b7333), light = col(0x7cc44e), earth = col(0x6b4a2c), earthL = col(0x86603a), eyeC = col(0x262220);
    const leaf = (v) => { const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453; return mixc(dark, light, 0.25 + 0.45 * (h - Math.floor(h)) + 0.3 * v.y); };
    soup(g, (b) => {
      mound(b, [[0.98, 0], [0.9, 0.06]], 12, (i) => (i ? earthL : earth), (a) => 0.06 * Math.sin(a * 3), 0.55);
      const ball = (x, y, z, s, rot = [0, 0, 0]) => b.add(LEAFY, M4([x, y, z], s, rot), leaf);
      ball(-0.05, 0.9, 0, [0.6, 0.4, 0.36]); // body
      for (const [x, z] of [[0.3, 0.19], [0.3, -0.19], [-0.38, 0.19], [-0.38, -0.19]]) ball(x, 0.32, z, [0.15, 0.36, 0.15]); // legs
      const limb = (pts) => { // a neck or a tail: long lumpy pieces from one point to the next, overlapping, thinner towards the end
        for (let k = 0; k < pts.length - 1; k++) {
          const [x0, y0, r0] = pts[k], [x1, y1, r1] = pts[k + 1], len = Math.hypot(x1 - x0, y1 - y0);
          ball((x0 + x1) / 2, (y0 + y1) / 2, 0, [len * 0.68, (r0 + r1) / 2, (r0 + r1) / 2], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
        }
      };
      limb([[0.3, 1.0, 0.24], [0.5, 1.3, 0.19], [0.62, 1.55, 0.165], [0.7, 1.74, 0.15]]); // neck
      ball(0.84, 1.8, 0, [0.24, 0.155, 0.155], [0, 0, -0.12]); // head
      limb([[-0.45, 0.92, 0.25], [-0.78, 0.76, 0.2], [-1.04, 0.58, 0.14], [-1.24, 0.44, 0.08]]); // tail
      for (const s of [1, -1]) b.add(ICO0, M4([0.95, 1.85, s * 0.125], [0.035, 0.035, 0.025]), () => eyeC); // two dark berry eyes
      [[0.75, 0.3, 0xff6f91], [-0.8, 0.28, 0xffd23f], [0.05, 0.44, 0xffffff], [-0.5, -0.4, 0xff6f91], [0.6, -0.36, 0xffd23f]].forEach(([x, z, c]) => {
        b.add(ICO0, M4([x, 0.1, z], [0.06, 0.04, 0.06]), () => col(c));
        b.add(ICO0, M4([x - 0.06, 0.05, z + 0.03], [0.06, 0.02, 0.035], [0, 0.6, 0]), () => dark);
      });
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 1.1) * 0.008; };
    g.userData.poke = 'leaves';
    return g;
  },

  /** A wooden swing: two A-frames and a beam, a red seat on two ropes that sways in the wind. A tap gives it a big push. */
  swing() {
    const g = new THREE.Group(), s = new THREE.Group();
    s.rotation.y = -0.5; // (turned a little: from the front both the A-frames and the swinging show, in the tray picture too)
    g.add(s);
    const wood = col(0xb5793f), woodL = col(0xd9a05e), woodD = col(0x86562e), rope = col(0xf3d891), seat = col(0xe8423f), seatL = col(0xff7a62);
    const H = 1.95, X = 0.8, SP = 0.62, L = 1.45;
    soup(s, (b) => {
      for (const x of [-X, X]) {
        const fx = x * 1.07;
        for (const z of [-SP, SP]) { stick(b, new V3(fx, 0, z), new V3(x, H, 0), 0.065, woodD, woodL); b.add(ICO0, M4([fx, 0.03, z], [0.09, 0.05, 0.09]), () => woodD); }
        const cz = SP * (1 - 0.7 / H);
        stick(b, new V3(x * 1.045, 0.7, -cz), new V3(x * 1.045, 0.7, cz), 0.04, wood); // a cross bar
      }
      stick(b, new V3(-X - 0.14, H, 0), new V3(X + 0.14, H, 0), 0.08, wood, woodL); // the beam
      for (const x of [-X - 0.14, X + 0.14]) b.add(ICO, M4([x, H, 0], [0.085, 0.085, 0.085]), () => woodL);
    });
    const hang = new THREE.Group(); // the ropes and the seat swing about the beam
    hang.position.y = H; s.add(hang);
    soup(hang, (b) => {
      for (const x of [-0.28, 0.28]) {
        stick(b, new V3(x, 0, 0), new V3(x, -L, 0), 0.026, rope);
        b.add(ICO0, M4([x, 0, 0], [0.09, 0.09, 0.09]), () => rope); // the knot round the beam
      }
      b.add(BOX, M4([0, -L - 0.035, 0], [0.74, 0.09, 0.34]), (v) => (v.y > 0 ? seatL : seat));
    });
    let ang = 0, vel = 0;
    g.userData.tick = (o, t, dt = 0.016) => {
      dt = Math.min(dt, 0.05);
      if (o.userData.kick) { o.userData.kick = 0; vel = (vel < 0 ? -1 : 1) * Math.min(2.4, Math.abs(vel) + 2.1); } // a push, with the swing
      vel += (-6.8 * ang - 0.45 * vel + 0.09 * Math.sin(t * 2.6)) * dt; // a pendulum, damped, with a breath of wind
      ang += vel * dt;
      hang.rotation.x = ang;
    };
    g.userData.poke = 'swing';
    return g;
  },

  // ---- the favourite things (dino/favourites.js): each is what one species loves and uses ----

  /** Brachiosaurus: a tall tree with leaves at three heights, so the baby, the kid and the grown-up each reach a helping. */
  tree() {
    const g = new THREE.Group();
    const dark = col(0x2f8a3c), light = col(0x9be05a), bark = col(0x7a5636), barkL = col(0xa98560), fruit = col(0xff8a3c);
    soup(g, (b) => {
      const top = trunk(b, new V3(0, 0, 0), TREE_TOP, 0.21, 0.07, new V3(0.06, 0, 0), bark, barkL, 6, 7);
      TREE_TIERS.forEach((y, k) => { // a whorl of fronds at each height
        const n = 7, len = 0.92 - k * 0.06;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + k * 0.5;
          frond(b, new V3(0.06 * (y / TREE_TOP) ** 2 * TREE_TOP, y, 0), new V3(Math.cos(a), 0.42, Math.sin(a)).normalize(), new V3(0, 1, 0), len, 0.2, 0.95, dark, light, 5);
        }
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + k; b.add(ICO, M4([Math.cos(a) * 0.2, y + 0.02, Math.sin(a) * 0.2], [0.085, 0.085, 0.085]), () => fruit); }
      });
      for (let i = 0; i < 8; i++) { // the crown
        const a = (i / 8) * Math.PI * 2;
        frond(b, top, new V3(Math.cos(a), 0.9 + (i % 2) * 0.5, Math.sin(a)).normalize(), new V3(0, 1, 0), 0.95, 0.2, 0.9, dark, light, 5);
      }
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 0.9) * 0.012; };
    g.userData.poke = 'leaves';
    return g;
  },

  /** Triceratops: a patch of juicy ferns to rummage in and munch. */
  ferns() {
    const g = new THREE.Group();
    const pal = { leafDark: col(0x2c8a3a), leaf: col(0xa6e85c) }, earth = col(0x5d6b34), earthL = col(0x7a5a3a);
    soup(g, (b) => {
      const rnd = makeRng(11);
      mound(b, [[0.84, 0], [0.74, 0.035]], 11, (i) => (i > 1 ? earthL : earth), (a) => 0.07 * Math.sin(a * 3), 0.8);
      fern(b, new V3(0, 0.03, 0), 0.82, rnd, pal);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; fern(b, new V3(Math.cos(a) * 0.48, 0.03, Math.sin(a) * 0.38), 0.56, rnd, pal); }
    });
    g.userData.poke = 'leaves';
    return g;
  },

  /** Stegosaurus: a flat, sun-warmed stone to lie on. */
  sunrock() {
    const g = new THREE.Group();
    const lo = col(0xc98f4e), hi = col(0xedbf73), top = col(0xffdf94), peb = col(0xb7b2a6), stem = col(0x3f9a45), sun = col(0xffd23f);
    soup(g, (b) => {
      mound(b, [[1.08, 0], [1.02, SUNROCK_TOP * 0.6], [0.9, SUNROCK_TOP]], 10, (i, j) => (i > 2 ? top : mixc(lo, hi, i / 2 + (j % 2) * 0.12)), (a, i) => 0.06 * Math.sin(a * 3 + 1) + (i ? 0 : 0.03 * Math.sin(a * 7)), 0.74);
      b.add(ICO, M4([1.0, 0.07, 0.5], [0.17, 0.1, 0.14], [0, 0.6, 0]), () => peb);
      b.add(ICO, M4([-1.06, 0.06, 0.34], [0.12, 0.08, 0.1], [0, 1.3, 0]), () => peb);
      for (const [x, z] of [[-0.86, 0.62], [-0.68, 0.72], [0.74, 0.7]]) { // dandelions: it is sunny here
        b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 4), M4([x, 0.12, z], [1, 1, 1]), () => stem);
        b.add(ICO, M4([x, 0.26, z], [0.075, 0.045, 0.075]), () => sun);
      }
    });
    g.userData.poke = 'warm';
    g.userData.flat = true; // (its picture is taken from above, like the pond's)
    return g;
  },

  /** Ankylosaurus: a mud puddle to roll in. */
  mud() {
    const g = new THREE.Group();
    const rim = col(0x6b4a2c), mud = col(0x8a6238), wet = col(0xa87c4a), shine = col(0xc79a62);
    soup(g, (b) => {
      const w = (a) => 0.1 * Math.sin(a * 3 + 0.5) + 0.06 * Math.sin(a * 5 + 2);
      mound(b, [[1.25, 0], [1.16, 0.035], [0.72, 0.05], [0.34, 0.055]], 24, (i) => [rim, mud, wet, shine, shine][i], w, 0.72);
      for (const [x, z, r] of [[1.3, 0.56, 0.13], [-1.38, 0.3, 0.1], [-1.0, -0.74, 0.09], [0.98, -0.72, 0.08]]) b.add(ICO, M4([x, 0.012, z], [r, 0.025, r * 0.8]), () => mud); // splashes round it
      for (const [x, z, r] of [[0.3, 0.2, 0.09], [-0.36, -0.12, 0.07], [0.02, -0.3, 0.055]]) b.add(ICO, M4([x, 0.05, z], [r, r * 0.7, r]), (v) => (v.y > 0.4 ? shine : wet)); // bubbles
    }, wetMat).castShadow = false;
    g.userData.poke = 'mud';
    g.userData.low = true;
    return g;
  },

  /** T. rex: a rock to climb on and roar from. */
  roarrock() {
    const g = new THREE.Group();
    const lo = col(0x6f7078), hi = col(0xa3a6ad), top = col(0xc3c6cc), moss = col(0x6fae4f);
    soup(g, (b) => {
      const w = (a, i) => 0.07 * Math.sin(a * 3 + i) + 0.05 * Math.sin(a * 5 + 2 * i);
      mound(b, [[1.0, 0], [0.96, ROARROCK_TOP * 0.45], [0.8, ROARROCK_TOP * 0.85], [0.7, ROARROCK_TOP]], 9, (i, j) => (i > 3 ? top : mixc(lo, hi, i / 3 + ((j * 7) % 3) * 0.08)), w, 0.9);
      mound(b, [[0.46, 0], [0.42, 0.2], [0.3, 0.26]], 7, (i, j) => (i > 2 ? hi : mixc(lo, hi, i / 2 + (j % 2) * 0.1)), (a) => 0.08 * Math.sin(a * 3), 0.9, [0.95, 0, 0.5]); // a step up
      b.add(ICO, M4([-0.3, ROARROCK_TOP + 0.005, 0.34], [0.3, 0.035, 0.2], [0, 0.4, 0]), () => moss);
      b.add(ICO, M4([-0.96, 0.08, -0.2], [0.2, 0.12, 0.17], [0, 0.5, 0]), () => lo);
    });
    g.userData.poke = 'knock';
    return g;
  },

  /** Velociraptor: tall grass to hide in – and pounce out of. */
  grass() {
    const g = new THREE.Group();
    const dark = col(0x3f8f3a), light = col(0xd2ea7c), seed = col(0xe9cf8a);
    soup(g, (b) => {
      const rnd = makeRng(5);
      for (let i = 0; i < 70; i++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.82, len = 1.1 + rnd() * 0.55 - r * 0.35;
        const at = new V3(Math.cos(a) * r, 0, Math.sin(a) * r * 0.8);
        const dir = new V3(Math.cos(a) * (0.1 + r * 0.28), 1, Math.sin(a) * (0.1 + r * 0.28)).normalize();
        frond(b, at, dir, new V3(Math.cos(a + 1.3), 0, Math.sin(a + 1.3)), len, 0.09, 0.28, dark, light, 4);
        if (i % 6 === 0) b.add(ICO, M4([at.x + dir.x * len * 0.93, len * 0.9, at.z + dir.z * len * 0.93], [0.05, 0.12, 0.05]), () => seed); // seed heads
      }
    });
    g.userData.tick = (o, t) => { o.rotation.z = Math.sin(t * 1.4) * 0.025; };
    g.userData.poke = 'leaves';
    return g;
  },

  /** Parasaurolophus: a hollow log to toot through. It lies along x; both ends are open. */
  log() {
    const g = new THREE.Group();
    const bark = col(0x7a5636), barkD = col(0x5e4028), wood = col(0xe2c391), ring = col(0xc49a62), inside = col(0x2e2016), moss = col(0x6fae4f), cap = col(0xe8423f), stalk = col(0xfff3dc);
    soup(g, (b) => {
      const R = LOG_R, L = LOG_LEN / 2, seg = 10;
      const pt = (x, r, j) => { const a = (j / seg) * Math.PI * 2; return new V3(x, R + Math.cos(a) * r, Math.sin(a) * r); };
      for (let j = 0; j < seg; j++) {
        const c = j % 3 ? bark : barkD;
        b.quad(pt(-L, R, j), pt(-L, R, j + 1), pt(L, R, j + 1), pt(L, R, j), c); // bark
        b.quad(pt(-L, R * 0.74, j), pt(L, R * 0.74, j), pt(L, R * 0.74, j + 1), pt(-L, R * 0.74, j + 1), inside); // the dark inside
        for (const x of [-L, L]) b.quad(pt(x, R, j), pt(x, R, j + 1), pt(x, R * 0.74, j + 1), pt(x, R * 0.74, j), wood, wood, ring, ring); // the cut ends
      }
      b.add(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 6), M4([0.34, R * 1.9, -0.12], [1, 1, 1], [-0.5, 0, 0.2]), () => bark); // a branch stub
      b.add(ICO, M4([-0.3, R * 1.96, 0.05], [0.34, 0.05, 0.2]), () => moss);
      b.add(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6), M4([-0.62, R * 2 + 0.05, 0.02], [1, 1, 1]), () => stalk); // and a little toadstool
      b.add(ICO, M4([-0.62, R * 2 + 0.13, 0.02], [0.1, 0.055, 0.1]), () => cap);
    });
    g.userData.poke = 'knock';
    return g;
  },
};

/** Sizes of the favourite things that the acts in dino/favourites.js need to know. */
export const TREE_TOP = 4.25, TREE_TIERS = [1.55, 2.55, 3.72]; // heights of the leaf whorls: baby, kid, grown-up Brachiosaurus
export const SUNROCK_TOP = 0.18, ROARROCK_TOP = 0.52; // how high one stands on them
export const LOG_R = 0.36, LOG_LEN = 1.7;

/** Catalogue in tray order; the first two are available from the start. */
export const DECOR_IDS = Object.keys(BUILD);
export const STARTER_DECOR = ['balloons', 'nest'];
/** How many copies of one decoration, and how many decorations in all, the park holds. */
export const MAX_COPIES = 3, MAX_DECOR = 16;
/** How much room a decoration takes on the ground (dinosaurs walk around it). */
const SOLID = { balloons: 0.3, nest: 0.6, flowerbed: 0.5, mushrooms: 0.6, pinwheel: 0.25, snowman: 0.5, sandcastle: 0.75, tree: 0.3, ferns: 0.5, sunrock: 0.85, roarrock: 0.95, log: 0.55, lanterns: 0.85, fossil: 0.9, waterfall: 0.85, hedge: 0.85, swing: 0.85 };
/** Positions are stored as fractions of the paddock (u = x / rx, v = z / rz), so they keep their place when it grows. */
const REACH = 1.3; // … and may stand this far out: on the rim just outside the fence
const FRONT = 0.9; // but not in front of it, where presents are opened
/**
 * A thing a dinosaur goes to and uses (some species' favourite: dino/favourites.js) stands
 * inside the paddock, where the dinosaurs can walk: never out on the rim.
 */
const INSIDE = 0.76;
const INSIDE_IDS = new Set(['pond', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log']);

/**
 * A rain puddle (world/weather.js, #74): the mud puddle's shape (a low wet mound with splashes
 * and bubbles, so it is always the same "puddle" to him), in the colours of the place: brown mud
 * in the valley, dark wet sand on the beach, slush in a ring of snow, red clay in the desert.
 * The middle stays darker than the ground so the dinosaurs' brown mud splotches make sense.
 */
const PUDDLE = {
  valley: { rim: 0x6b4a2c, mud: 0x8a6238, wet: 0xa87c4a, shine: 0xc79a62, splash: 0x8a6238 },
  beach: { rim: 0xc9a86a, mud: 0x8f7448, wet: 0x7d8f8a, shine: 0xb9d6d8, splash: 0xb08f58, bank: 0xe3cc92 },
  snow: { rim: 0xc6d4df, mud: 0x6a5a4c, wet: 0x7d8796, shine: 0xc4dcef, splash: 0xffffff, bank: 0xf4f8fb },
  desert: { rim: 0x9a5a34, mud: 0xa4603a, wet: 0xbf7a4c, shine: 0xe0a874, splash: 0xa4603a },
};
export function makePuddle(theme = 'valley') {
  const P = PUDDLE[theme] ?? PUDDLE.valley, g = new THREE.Group();
  const rim = col(P.rim), mud = col(P.mud), wet = col(P.wet), shine = col(P.shine), splash = col(P.splash);
  soup(g, (b) => {
    const w = (a) => 0.1 * Math.sin(a * 3 + 0.5) + 0.06 * Math.sin(a * 5 + 2);
    mound(b, [[1.25, 0], [1.16, 0.035], [0.72, 0.05], [0.34, 0.055]], 24, (i) => [rim, mud, wet, shine, shine][i], w, 0.72);
    for (const [x, z, r] of [[1.3, 0.56, 0.13], [-1.38, 0.3, 0.1], [-1.0, -0.74, 0.09], [0.98, -0.72, 0.08]]) b.add(ICO, M4([x, 0.012, z], [r, 0.025, r * 0.8]), () => splash); // splashes round it
    if (P.bank) { // a soft bank round it: heaped snow, dry sand
      const bank = col(P.bank);
      for (let k = 0; k < 9; k++) { const a = k * 0.72 + 0.3, r = 1.22 + 0.06 * Math.sin(k * 2.1); b.add(ICO, M4([Math.cos(a) * r, 0.02, Math.sin(a) * r * 0.72], [0.2 + 0.05 * Math.sin(k * 1.7), 0.07, 0.15], [0, -a, 0]), () => bank); }
    }
    for (const [x, z, r] of [[0.3, 0.2, 0.09], [-0.36, -0.12, 0.07], [0.02, -0.3, 0.055]]) b.add(ICO, M4([x, 0.05, z], [r, r * 0.7, r]), (v) => (v.y > 0.4 ? shine : wet)); // bubbles
  }, wetMat).castShadow = false;
  g.userData.low = true;
  g.userData.id = 'puddle';
  g.userData.theme = theme;
  return g;
}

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
    this.list.length = 0; // (switching areas loads another park's decorations)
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
    it.obj.userData.dispose?.(); // (its own materials, if it has any: the lanterns, the waterfall)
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
      if (!it) this._goHome(this._roomFor()); // the park is full: one of the others goes home to the pocket (#115)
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

  /**
   * The park holds MAX_DECOR and a new kind comes in: which one makes room? A copy of the kind with the most
   * copies, the oldest of those; never one in a hand or in use, never the last one of somebody's favourite thing.
   */
  _roomFor() {
    const F = this.game.favourites;
    const ok = (o) => !o.far && !o.held && !o.user && !(this.count(o.id) === 1 && F?.wanted(o.id));
    let best = null, bn = 0;
    for (const o of this.list) if (ok(o) && this.count(o.id) > bn) { best = o; bn = this.count(o.id); } // (the list is oldest first)
    return best ?? this.list.find((o) => !o.far && !o.held) ?? this.list.find((o) => !o.far) ?? this.list[0];
  }

  /**
   * One goes home: it hops up and its picture flies into the decorations tile (it is still there, in the
   * pocket: nothing is lost). Never a puff, which in this game means "gone" (UX review, #115).
   */
  _goHome(it) {
    if (!it) return;
    const G = this.game, p = it.obj.position.clone().setY(0.6).project(G.camera);
    G.audio.sfx('pop', { gain: 0.6 });
    if (p.z < 1) G.hud.flyHome?.(it.id, (p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight);
    this.homed = (this.homed ?? 0) + 1; // (tests)
    this._drop(it);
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
    this._place(it);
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
      const c = _v.copy(it.pos).setY(it.low ? 0.1 : it.obj.userData.pickY ?? 0.7);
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
    it.obj.userData.kick = 1; // (for a thing whose tick plays its own trick: the swing's push, the lanterns' flash)
    if (kind === 'pop') { G.audio.sfx('boing'); G.fx.confetti(top.setY(1.7), 10); }
    else if (kind === 'splash') { G.audio.sfx('plop'); G.fx.burst('crumb', it.pos.clone().setY(0.2), 10, { speed: 1.4, up: 2.6, gravity: -8, life: 0.7, size: 0.12, color: 0x9fdcff }); G.fx.ripple(it.pos, 0xffffff, 2.2); }
    else if (kind === 'petals') { G.audio.sfx('pop', { gain: 0.6 }); G.fx.burst('crumb', top.setY(0.6), 10, { speed: 1, up: 1.8, gravity: -3, life: 1.2, size: 0.12, colors: [0xff6f91, 0xffd23f, 0xffffff, 0xc58bff] }); }
    else if (kind === 'spin') { it.obj.userData.spin = 16; G.audio.sfx('whoosh'); }
    else if (kind === 'sparkle') { G.audio.sfx('star'); G.fx.sparkle(top.setY(2.5), 12, 0.7); }
    else if (kind === 'leaves') { G.audio.sfx('pop', { gain: 0.5 }); G.fx.burst('crumb', top.setY(it.id === 'tree' ? 2.4 : it.id === 'hedge' ? 1.4 : 0.6), 10, { speed: 1, up: 1.4, gravity: -3, life: 1.2, size: 0.13, spread: 0.6, colors: [0x58a646, 0x9be05a, 0x2f8a3c] }); }
    else if (kind === 'mud') { G.audio.sfx('plop'); G.fx.burst('crumb', it.pos.clone().setY(0.15), 10, { speed: 1.4, up: 2.4, gravity: -8, life: 0.7, size: 0.13, colors: [0x8a6238, 0x6b4a2c] }); }
    else if (kind === 'warm') { G.audio.sfx('heart'); G.fx.burst('spark', top.setY(0.4), 9, { speed: 0.5, up: 1.1, life: 1, size: 0.3, additive: true, spread: 1, color: 0xffe27a }); }
    else if (kind === 'knock') { G.audio.sfx('tap'); G.audio.sfx('bounce', { delay: 0.12 }); G.fx.stars(top.setY(0.9), 3); }
    else if (kind === 'glow') { G.audio.sfx('star'); G.fx.sparkle(top.setY(1.55), 10, 0.45); }
    else if (kind === 'dust') { G.audio.sfx('tap'); G.audio.sfx('star', { delay: 0.15 }); G.fx.puff(it.pos.clone().setY(0.3), 6, 0xead6ac, 0.7); G.fx.sparkle(top.setY(1.1), 8, 0.4); }
    else if (kind === 'swing') { G.audio.sfx('whoosh'); G.audio.sfx('whoosh', { delay: 0.6, gain: 0.5 }); }
    else { G.audio.sfx(kind === 'wobble' ? 'wobble' : 'boing'); G.fx.stars(top, 3); }
  }

  update(dt, time) {
    const night = this.game.world.night; // (0 day … 1 night, smoothed: the lanterns glow)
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
      o.userData.tick?.(o, time, dt, night);
    }
  }
}

const _v = new V3();
const _w = new V3();

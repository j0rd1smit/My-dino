// Sights: things worth finding with the binoculars. Some are far away (the
// long-necks on the far hill, the Pteranodon and its nest on the rock, the
// volcano, the moon), some are small and live on the ground just behind the park
// (a turtle, a lizard on its stone, a snail, a little mammal in its burrow …):
// those also make the park a little livelier without binoculars.
// Every sight has a level: 1 easy (big or moving, in the open), 2 medium
// (smaller, further, in a tree, or it comes and goes), 3 hard (tiny and still,
// or only there now and then). See scenes/lookout.js for the looking and
// notes/architecture.md ("Binoculars") for how to add one.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';
import { THEMES } from './world.js';

const V3 = THREE.Vector3;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const ico = new THREE.IcosahedronGeometry(1, 2), ico1 = new THREE.IcosahedronGeometry(1, 1), ico0 = new THREE.IcosahedronGeometry(1, 0); // 320, 80, 20 triangles
const P = (x, y, z) => new V3(x, y, z);
const Y = new V3(0, 1, 0), X = new V3(1, 0, 0);

/**
 * What there is to find. level: 1 easy, 2 medium, 3 hard. when: only by 'day' or at 'night'
 * (nothing = always). needs: a theme flag the place must have; not: a theme flag it must not have.
 * The texts are `sight_<id>` and `sightfact_<id>` in engine/i18n.js.
 */
export const SIGHTS = {
  pteranodon: { level: 1, when: 'day' },
  dragonfly: { level: 1, when: 'day' },
  volcano: { level: 1, needs: 'volcano' },
  moon: { level: 1, when: 'night' },
  turtle: { level: 1, not: 'snowfall' },
  longnecks: { level: 2, when: 'day' },
  nest: { level: 2 },
  archaeopteryx: { level: 2 },
  lizard: { level: 2, when: 'day', not: 'snowfall' },
  plesiosaur: { level: 2, when: 'day', needs: 'water' },
  snail: { level: 3, not: 'snowfall' },
  ammonite: { level: 3 },
  mammal: { level: 3 },
  shootingstar: { level: 3, when: 'night' },
};

// ------------------------------------------------------------------ building blocks
/** A squashed ball. c = one colour, or a function of the point on the unit ball. */
const blob = (b, pos, scl, c, rot = [0, 0, 0], geo = ico1) => b.add(geo, M4(pos, scl, rot), typeof c === 'function' ? c : () => c);

const _e1 = new V3(), _e2 = new V3();
/** A triangle with smooth normals; the winding is put right by itself (the material is two-sided, a wrong one would be lit from inside). */
function triN(b, A, B, C, ca, cb, cc) {
  _e1.subVectors(B.p, A.p); _e2.subVectors(C.p, A.p); _e1.cross(_e2);
  if (_e1.dot(A.n) + _e1.dot(B.n) + _e1.dot(C.n) < 0) b.tri(A.p, C.p, B.p, ca, cc, cb, A.n, C.n, B.n);
  else b.tri(A.p, B.p, C.p, ca, cb, cc, A.n, B.n, C.n);
}

/**
 * A round, tapering tube along a line of points: necks, tails, legs, branches, a snail-shell coil.
 * colAt(i) = colour of ring i. ref = a direction the tube never runs along (keeps the rings from twisting).
 */
function tube(b, pts, radii, colAt, radial = 6, ref = null) {
  const rings = [], t = new V3(), side = new V3(), up = new V3(), n = pts.length;
  for (let i = 0; i < n; i++) {
    t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(t, ref ?? (Math.abs(t.y) > 0.9 ? X : Y)).normalize();
    up.crossVectors(side, t);
    const ring = [];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const nn = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      ring.push({ p: pts[i].clone().addScaledVector(nn, radii[i]), n: nn });
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) {
    const c0 = colAt(i), c1 = colAt(i + 1), r0 = rings[i], r1 = rings[i + 1];
    for (let j = 0; j < radial; j++) { triN(b, r0[j], r0[j + 1], r1[j + 1], c0, c0, c1); triN(b, r0[j], r1[j + 1], r1[j], c0, c1, c1); }
  }
  for (const [i, dir] of [[0, -1], [n - 1, 1]]) { // closed ends
    if (radii[i] < 0.004) continue;
    t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize().multiplyScalar(dir);
    const mid = { p: pts[i].clone().addScaledVector(t, radii[i] * 0.5), n: t.clone() }, c = colAt(i);
    for (let j = 0; j < radial; j++) triN(b, rings[i][j], rings[i][j + 1], mid, c, c, c);
  }
}

/** A lumpy, flat-faced stone standing on y = 0 around `at` (half sunk). flat < 1 cuts the top off: a slab to sit on. */
function stone(b, at, sx, sy, sz, cA, cB, seed = 1, flat = 1) {
  const p = ico1.attributes.position, v = [new V3(), new V3(), new V3()];
  for (let i = 0; i < p.count; i += 3) {
    let h = 0;
    for (let k = 0; k < 3; k++) {
      const q = v[k].fromBufferAttribute(p, i + k);
      q.multiplyScalar(1 + 0.2 * Math.sin(q.x * 12.9 + seed) * Math.cos(q.y * 7.3 + seed * 1.7) * Math.sin(q.z * 9.1 + seed * 0.3));
      q.set(at.x + q.x * sx, at.y + sy * 0.25 + Math.min(q.y, flat) * sy * 0.75, at.z + q.z * sz);
      h += q.y / 3;
    }
    const shade = clamp((h - at.y) / sy * 0.8 + 0.15 * Math.sin(i * 1.7 + seed), 0, 1);
    b.tri(v[0].clone(), v[1].clone(), v[2].clone(), cA.clone().lerp(cB, shade));
  }
}

/** Copy everything in `src` into `dst`, moved by a matrix (many small things, one draw call). */
function put(dst, src, m) {
  const nm = new THREE.Matrix3().getNormalMatrix(m), v = new V3();
  for (let i = 0; i < src.pos.length; i += 3) {
    v.set(src.pos[i], src.pos[i + 1], src.pos[i + 2]).applyMatrix4(m); dst.pos.push(v.x, v.y, v.z);
    v.set(src.nor[i], src.nor[i + 1], src.nor[i + 2]).applyMatrix3(nm).normalize(); dst.nor.push(v.x, v.y, v.z);
  }
  for (const c of src.col) dst.col.push(c);
}

// ------------------------------------------------------------------ the old sights
/** A Pteranodon seen from afar: body, long beak and crest, two-part wings that flap. Nose at +Z, wing span ≈ 6. */
function makePteranodon() {
  const skin = col(0xc98a4b), pale = col(0xf2dfb8), dark = col(0x8a5a2e), beak = col(0xf0c75a), red = col(0xe0603f);
  // unlit: it is always seen from below against the sky, where a lit wing would be a black shape
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  const g = new THREE.Group();
  const b = new GeoBuf();
  b.add(ico, M4([0, 0, 0], [0.24, 0.2, 0.62]), (v) => (v.y < -0.3 ? pale : skin));
  b.add(ico, M4([0, 0.12, 0.74], [0.11, 0.11, 0.3], [-0.5, 0, 0]), () => skin); // neck
  b.add(ico, M4([0, 0.3, 1.0], [0.13, 0.13, 0.24]), (v) => (v.y < -0.2 ? pale : skin)); // head
  const tip = new V3(0, 0.2, 1.95);
  for (const s of [1, -1]) { // beak: a long wedge
    b.tri(new V3(0.09 * s, 0.34, 1.15), new V3(0, 0.22, 1.15), tip, beak);
    b.tri(new V3(0.09 * s, 0.34, 1.15), tip, new V3(0, 0.4, 1.15), beak);
  }
  b.tri(new V3(0, 0.4, 1.1), new V3(0, 0.36, 0.86), new V3(0, 0.86, 0.36), red); // the crest, sweeping back
  b.tri(new V3(0, 0.36, 0.86), new V3(0, 0.3, 0.8), new V3(0, 0.86, 0.36), red);
  for (const s of [1, -1]) b.tri(new V3(0.1 * s, -0.05, -0.5), new V3(0.16 * s, -0.12, -1.0), new V3(0.02 * s, -0.05, -0.6), dark); // feet trailing
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const inner = new THREE.Group(); inner.position.set(0.18 * s, 0.06, 0.2);
    const ib = new GeoBuf();
    ib.tri(new V3(0, 0, 0.18), new V3(1.5 * s, 0, 0.3), new V3(0, 0, -0.62), skin, skin, pale);
    ib.tri(new V3(1.5 * s, 0, 0.3), new V3(1.35 * s, 0, -0.4), new V3(0, 0, -0.62), skin, pale, pale);
    inner.add(new THREE.Mesh(ib.build(), mat));
    const outer = new THREE.Group(); outer.position.set(1.5 * s, 0, 0.3);
    const ob = new GeoBuf();
    ob.tri(new V3(0, 0, 0), new V3(1.5 * s, 0, -0.5), new V3(-0.15 * s, 0, -0.7), skin, dark, pale);
    outer.add(new THREE.Mesh(ob.build(), mat));
    inner.add(outer);
    g.add(inner);
    g.userData.wings.push({ inner, outer, s });
  }
  return g;
}

/** A giant dragonfly (Meganeura lived long before the dinosaurs – close enough for a park). Nose at +Z, ≈ 1 long. */
function makeDragonfly() {
  const teal = col(0x1fb5a8), blue = col(0x2f6fd0), eye = col(0x2a2a33);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, fog: false });
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const g = new THREE.Group();
  const b = new GeoBuf();
  b.add(ico, M4([0, 0, 0.22], [0.09, 0.09, 0.16]), () => teal);
  for (let i = 0; i < 6; i++) b.add(ico, M4([0, 0, 0.02 - i * 0.12], [0.045, 0.045, 0.075]), () => (i % 2 ? blue : teal));
  for (const s of [1, -1]) b.add(ico, M4([0.06 * s, 0.03, 0.38], [0.065, 0.065, 0.065]), () => eye);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  const wg = new THREE.PlaneGeometry(0.62, 0.16);
  for (const s of [1, -1]) for (const z of [0.24, 0.1]) {
    const w = new THREE.Group(); w.position.set(0.05 * s, 0.06, z);
    const m = new THREE.Mesh(wg, wingMat); m.rotation.x = -Math.PI / 2; m.position.x = 0.31 * s;
    w.add(m); g.add(w);
    g.userData.wings.push({ w, s, z });
  }
  return g;
}

// ------------------------------------------------------------------ the animals
// All of them are vertex-coloured and share the scenery's material (no new shader, no textures).
const dot = (b, x, y, z, r, c) => { for (const s of [1, -1]) blob(b, [x * s, y, z], [r, r, r], c, [0, 0, 0], ico0); }; // a pair of eyes

/** A long-neck (a sauropod), 8 m to the top of its head, nose at +Z. Three meshes: the body and two pairs of legs that swing. */
function makeLongneck(mat) {
  const skin = col(0x66793f), dark = col(0x46582e), belly = col(0xb0a670), eye = col(0x22262b); // (a little dark: the haze of the distance lightens them)
  const g = new THREE.Group();
  const b = new GeoBuf();
  blob(b, [0, 3.5, 0], [1.25, 1.3, 2.5], (v) => (v.y < -0.4 ? belly : v.y > 0.5 ? dark : skin), [0, 0, 0], ico);
  tube(b, [P(0, 3.8, 1.6), P(0, 4.9, 2.8), P(0, 6.2, 3.7), P(0, 7.3, 4.2), P(0, 7.85, 4.5)], [0.9, 0.62, 0.47, 0.38, 0.33], (i) => (i < 1 ? skin : i % 2 ? skin : dark), 7);
  blob(b, [0, 7.95, 4.85], [0.3, 0.27, 0.52], (v) => (v.y < -0.3 ? belly : skin), [0.2, 0, 0]);
  dot(b, 0.22, 8.06, 4.95, 0.07, eye);
  tube(b, [P(0, 3.7, -1.9), P(0, 3.3, -3.4), P(0, 2.6, -5.0), P(0, 2.0, -6.4), P(0, 1.7, -7.6)], [1.0, 0.62, 0.36, 0.18, 0.03], (i) => (i % 2 ? skin : dark), 7);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.legs = [];
  for (const set of [1, -1]) { // diagonal pairs step together
    const lb = new GeoBuf();
    for (const [x, z] of [[0.82 * set, 1.45], [-0.82 * set, -1.45]]) {
      tube(lb, [P(x, 3.3, z), P(x, 1.7, z + 0.06), P(x, 0.25, z), P(x, 0, z + 0.05)], [0.56, 0.42, 0.4, 0.5], (i) => (i > 1 ? dark : skin), 6);
    }
    const m = new THREE.Mesh(lb.build(), mat);
    m.matrixAutoUpdate = false;
    g.add(m);
    g.userData.legs.push(m);
  }
  return g;
}
const HIP = 3.3;
/** Swing a pair of legs: the feet go `off` metres forward and `lift` up, the hips stay where they are (a shear, so one mesh does two legs). */
function swingLegs(mesh, off, lift) {
  const sy = 1 - lift / HIP;
  mesh.matrix.set(1, 0, 0, 0, 0, sy, 0, HIP * (1 - sy), 0, -off / HIP, 1, off, 0, 0, 0, 1);
}

/** What shows of a plesiosaur: the long neck, the small head, the back. Nose at +Z, the water line at y = 0. */
function makePlesiosaur(mat) {
  const back = col(0x3d6f8c), mid = col(0x5f93ab), pale = col(0xe4ede2), eye = col(0x1c2126);
  const b = new GeoBuf();
  blob(b, [0, -0.25, -1.5], [1.05, 0.62, 2.3], (v) => (v.y > 0.55 ? back : mid), [0, 0, 0], ico);
  tube(b, [P(0, -0.5, 0.3), P(0, 0.7, 1.0), P(0, 1.9, 1.3), P(0, 2.8, 1.65), P(0, 3.1, 2.1)], [0.6, 0.42, 0.31, 0.25, 0.21], (i) => (i % 2 ? mid : back), 7);
  blob(b, [0, 3.12, 2.5], [0.23, 0.17, 0.44], (v) => (v.y < -0.25 ? pale : back), [0.12, 0, 0]);
  dot(b, 0.17, 3.2, 2.6, 0.05, eye);
  for (const s of [1, -1]) b.tri(P(0.9 * s, -0.2, -0.5), P(2.0 * s, 0.22, -1.3), P(1.0 * s, -0.2, -1.7), mid, back, mid); // the tip of a flipper
  return new THREE.Mesh(b.build(), mat);
}

/** Archaeopteryx: a small feathered dinosaur with a long tail fan. Faces +Z, feet at y = 0. Body + two wings that can fold. */
function makeArchaeopteryx(mat) {
  const rust = col(0xd0622c), navy = col(0x22355c), blue = col(0x3f62a8), cream = col(0xf4e6c4), eye = col(0xffd23f), snout = col(0xe2bd77), leg = col(0x6b5a45);
  const g = new THREE.Group();
  const b = new GeoBuf();
  const y0 = 0.2;
  blob(b, [0, y0, 0], [0.085, 0.09, 0.165], (v) => (v.y < -0.25 ? cream : rust), [-0.35, 0, 0], ico);
  blob(b, [0, y0 + 0.105, 0.14], [0.048, 0.07, 0.055], rust, [0.5, 0, 0]);
  blob(b, [0, y0 + 0.18, 0.2], [0.052, 0.05, 0.068], (v) => (v.y > 0.45 ? navy : rust));
  const tip = P(0, y0 + 0.16, 0.37); // a snout with teeth, not a beak (too small to see them)
  for (const s of [1, -1]) { b.tri(P(0.035 * s, y0 + 0.19, 0.25), P(0, y0 + 0.14, 0.25), tip, snout); b.tri(P(0.035 * s, y0 + 0.19, 0.25), tip, P(0, y0 + 0.205, 0.25), snout); }
  dot(b, 0.043, y0 + 0.2, 0.225, 0.016, eye);
  // the long bony tail with a row of feathers on each side
  const t0 = P(0, y0 - 0.04, -0.12), t1 = P(0, y0 - 0.02, -0.62);
  // (the feathers stand up a little, like a V: flat ones would be a line when seen from the side)
  for (const s of [1, -1]) { b.tri(t0, P(0.1 * s, y0 + 0.05, -0.44), t1, navy, navy, cream); b.tri(t0, P(0.055 * s, y0 + 0.0, -0.2), P(0.1 * s, y0 + 0.05, -0.44), rust, navy, navy); }
  b.tri(t0, P(0, y0 - 0.1, -0.4), t1, navy, navy, cream);
  for (const s of [1, -1]) tube(b, [P(0.035 * s, y0 - 0.05, 0.0), P(0.045 * s, 0.07, 0.04), P(0.045 * s, 0, 0.02)], [0.022, 0.012, 0.014], () => leg, 4);
  g.add(new THREE.Mesh(b.build(), mat));
  g.userData.wings = [];
  for (const s of [1, -1]) {
    const w = new THREE.Group(); w.position.set(0.07 * s, y0 + 0.05, 0.07);
    const wb = new GeoBuf();
    const a = P(0, 0, 0.05), c = P(0.3 * s, 0, 0.07), d = P(0.27 * s, 0, -0.17), e = P(0, 0, -0.15);
    wb.tri(a, c, d, rust, navy, navy); wb.tri(a, d, e, rust, navy, navy);
    wb.tri(c, P(0.5 * s, 0, 0.0), d, navy, blue, navy); wb.tri(d, P(0.5 * s, 0, 0.0), P(0.44 * s, 0, -0.2), navy, blue, cream); wb.tri(d, P(0.44 * s, 0, -0.2), P(0.2 * s, 0, -0.26), navy, cream, navy);
    wb.tri(c, P(0.33 * s, 0.01, 0.13), P(0.27 * s, 0, 0.07), cream); // the claws on its wing
    w.add(new THREE.Mesh(wb.build(), mat));
    g.add(w);
    g.userData.wings.push({ w, s });
  }
  return g;
}

/** A Pteranodon chick in its nest: all fluff, beak and a first bit of crest. Faces +Z, sits on y = 0, ≈ 1.1 tall. */
function makeChick(mat) {
  const fluff = col(0xe9dcc0), tan = col(0xc9955a), beak = col(0xf2c24e), red = col(0xe0603f), eye = col(0x22262b);
  const b = new GeoBuf();
  blob(b, [0, 0.36, -0.05], [0.36, 0.38, 0.36], (v) => (v.y > 0.3 ? tan : fluff), [0, 0, 0], ico);
  blob(b, [0, 0.86, 0.1], [0.2, 0.2, 0.23], (v) => (v.y > 0.2 ? tan : fluff));
  const tip = P(0, 0.78, 0.86);
  for (const s of [1, -1]) { b.tri(P(0.1 * s, 0.9, 0.26), P(0, 0.76, 0.26), tip, beak); b.tri(P(0.1 * s, 0.9, 0.26), tip, P(0, 0.96, 0.26), beak); }
  b.tri(P(0, 1.02, 0.12), P(0, 0.95, -0.06), P(0, 1.2, -0.2), red);
  dot(b, 0.15, 0.93, 0.2, 0.04, eye);
  for (const s of [1, -1]) b.tri(P(0.3 * s, 0.5, 0.0), P(0.62 * s, 0.34, -0.12), P(0.3 * s, 0.24, -0.1), tan, fluff, tan); // wing stubs
  return new THREE.Mesh(b.build(), mat);
}

/** A turtle, nose at +Z, ≈ 0.8 long, walking on y = 0. */
function makeTurtle(mat) {
  const shell = col(0x5b7a3c), scute = col(0x8fae52), rim = col(0x3f5a2c), skin = col(0xb9c46a), under = col(0xe2d59a), eye = col(0x1c2126);
  const b = new GeoBuf();
  blob(b, [0, 0.2, 0], [0.29, 0.19, 0.35], (v) => {
    if (v.y < -0.15) return under;
    if (v.y < 0.12) return rim;
    return Math.sin(v.x * 6.5) * Math.sin(v.z * 6.5 + 1.2) > 0.12 ? scute : shell;
  }, [0, 0, 0], ico);
  blob(b, [0, 0.19, 0.36], [0.06, 0.055, 0.1], skin);
  blob(b, [0, 0.22, 0.46], [0.08, 0.07, 0.1], skin);
  dot(b, 0.058, 0.255, 0.5, 0.02, eye);
  for (const sx of [1, -1]) for (const sz of [1, -1]) blob(b, [0.27 * sx, 0.06, 0.22 * sz], [0.12, 0.055, 0.075], skin, [0, -0.6 * sx * sz, 0]);
  b.tri(P(0.04, 0.1, -0.33), P(-0.04, 0.1, -0.33), P(0, 0.06, -0.46), skin);
  return new THREE.Mesh(b.build(), mat);
}

/** A lizard basking: the hind legs are at the origin (it does push-ups around them), nose at +Z, ≈ 0.6 long. */
function makeLizard(mat) {
  const green = col(0x35b06a), lime = col(0xd7e04a), throat = col(0xff8a3d), eye = col(0x1c2126);
  const b = new GeoBuf();
  const band = (i) => (i % 2 ? lime : green);
  tube(b, [P(0, 0.075, 0.36), P(0, 0.085, 0.27), P(0, 0.08, 0.12), P(0, 0.06, 0), P(0.03, 0.045, -0.14), P(0.1, 0.035, -0.26), P(0.2, 0.03, -0.34), P(0.31, 0.03, -0.36)],
    [0.028, 0.045, 0.048, 0.04, 0.026, 0.017, 0.01, 0.002], band, 6);
  blob(b, [0, 0.095, 0.42], [0.04, 0.032, 0.06], (v) => (v.y < -0.2 ? throat : green));
  dot(b, 0.03, 0.115, 0.44, 0.012, eye);
  for (const s of [1, -1]) {
    tube(b, [P(0.035 * s, 0.07, 0.27), P(0.11 * s, 0.065, 0.3), P(0.135 * s, 0.005, 0.34)], [0.016, 0.012, 0.014], () => green, 4);
    tube(b, [P(0.035 * s, 0.055, 0.0), P(0.12 * s, 0.06, -0.03), P(0.15 * s, 0.005, 0.03)], [0.018, 0.013, 0.015], () => green, 4);
  }
  return new THREE.Mesh(b.build(), mat);
}

/** A snail, creeping towards +Z on y = 0, ≈ 0.34 long. */
function makeSnail(mat) {
  const body = col(0xf0dfa6), shellA = col(0xd9792b), shellB = col(0xffe3a8), eye = col(0x22262b);
  const b = new GeoBuf();
  blob(b, [0, 0.035, 0.02], [0.05, 0.036, 0.17], body);
  blob(b, [0, 0.07, 0.15], [0.04, 0.045, 0.05], body);
  for (const s of [1, -1]) { // the eyes on their stalks
    tube(b, [P(0.02 * s, 0.09, 0.17), P(0.035 * s, 0.17, 0.21)], [0.009, 0.007], () => body, 4);
    blob(b, [0.035 * s, 0.18, 0.212], [0.015, 0.015, 0.015], eye, [0, 0, 0], ico0);
  }
  blob(b, [0, 0.135, -0.04], [0.062, 0.105, 0.11], (v) => (Math.sin(Math.atan2(v.y, v.z) * 2 + Math.hypot(v.y, v.z) * 9) > 0 ? shellA : shellB), [0, 0, 0], ico);
  return new THREE.Mesh(b.build(), mat);
}

/** A little furry mammal looking out of its hole: head, ears, whiskers, shoulders. Faces +Z; y = 0 is the edge of the hole. */
function makeMammal(mat) {
  const fur = col(0x9a7a5c), pale = col(0xefe0c8), pink = col(0xf3a79c), eye = col(0x15171a), white = col(0xffffff);
  const b = new GeoBuf();
  blob(b, [0, -0.13, -0.01], [0.085, 0.17, 0.08], fur);
  blob(b, [0, 0.07, 0.03], [0.078, 0.07, 0.086], (v) => (v.z > 0.45 && v.y < 0.25 ? pale : fur), [0, 0, 0], ico);
  blob(b, [0, 0.05, 0.115], [0.03, 0.027, 0.042], pale);
  blob(b, [0, 0.056, 0.158], [0.014, 0.012, 0.012], pink, [0, 0, 0], ico0);
  for (const s of [1, -1]) {
    blob(b, [0.066 * s, 0.135, 0.0], [0.042, 0.046, 0.012], fur);
    blob(b, [0.066 * s, 0.135, 0.009], [0.027, 0.03, 0.008], pink, [0, 0, 0], ico0);
    blob(b, [0.036 * s, 0.092, 0.093], [0.015, 0.016, 0.012], eye, [0, 0, 0], ico0);
    b.tri(P(0.025 * s, 0.05, 0.13), P(0.14 * s, 0.075, 0.1), P(0.14 * s, 0.065, 0.1), white);
    b.tri(P(0.025 * s, 0.045, 0.13), P(0.14 * s, 0.03, 0.1), P(0.14 * s, 0.02, 0.1), white);
    blob(b, [0.05 * s, -0.03, 0.075], [0.02, 0.016, 0.026], pink, [0, 0, 0], ico0); // paws on the edge
  }
  return new THREE.Mesh(b.build(), mat);
}

/** A streak of light with its head at the origin and the tail along −X (additive: black is see-through). */
function makeStreak(mat) {
  const hot = col(0xffffff), warm = col(0xffe9a8), off = col(0x000000);
  const b = new GeoBuf();
  b.tri(P(0, 0.22, 0), P(0, -0.22, 0), P(-9, 0, 0), warm, warm, off);
  b.tri(P(0.5, 0, 0), P(0, 0.22, 0), P(0, -0.22, 0), hot, warm, warm);
  for (const [dx, dy] of [[0.9, 0.06], [0.06, 0.9]]) { b.tri(P(-dx, -dy, 0), P(dx, dy, 0), P(dy * 0.2, -dx * 0.2, 0), off, off, hot); b.tri(P(-dx, -dy, 0), P(dx, dy, 0), P(-dy * 0.2, dx * 0.2, 0), off, off, hot); }
  return new THREE.Mesh(b.build(), mat);
}

/** A four-pointed glint (additive). */
function makeGlint(mat) {
  const hot = col(0xffffff), off = col(0x000000);
  const b = new GeoBuf();
  for (const [dx, dy] of [[1, 0], [0, 1]]) for (const s of [1, -1]) {
    b.tri(P(0, 0, 0), P(dy * 0.09 * s, dx * 0.09 * s, 0), P(dx, dy, 0), hot, hot, off);
    b.tri(P(0, 0, 0), P(dy * 0.09 * s, dx * 0.09 * s, 0), P(-dx, -dy, 0), hot, hot, off);
  }
  return new THREE.Mesh(b.build(), mat);
}

// ------------------------------------------------------------------ what they sit on (rebuilt for every place: its rock and bark colours)
/** Each returns a GeoBuf around the origin, the camera side at +Z, plus where its animal goes. */
const PERCH = {
  lizard(T) { // a flat stone in the sun
    const b = new GeoBuf();
    stone(b, P(0, 0, 0), 0.85, 0.5, 0.66, col(T.rock[0]), col(T.rock[1]), 3.1, 0.5);
    return { b, seat: P(-0.2, 0.315, -0.12), h: 0.6 };
  },
  mammal(T) { // a mound of earth with a hole in it
    const b = new GeoBuf();
    const dirt = col(T.dirt).multiplyScalar(0.8), dark = col(T.dirt).multiplyScalar(0.5), hole = col(0x1d1410);
    blob(b, [0, 0.02, 0], [0.62, 0.24, 0.56], (v) => (v.y > 0.6 ? dirt : dark), [0, 0, 0], ico);
    const c = P(0, 0.262, 0.06);
    for (let j = 0; j < 10; j++) { const a0 = (j / 10) * Math.PI * 2, a1 = ((j + 1) / 10) * Math.PI * 2; b.tri(c, P(Math.sin(a0) * 0.21, 0.262, 0.06 + Math.cos(a0) * 0.19), P(Math.sin(a1) * 0.21, 0.262, 0.06 + Math.cos(a1) * 0.19), hole); }
    for (const [x, z, r] of [[0.5, 0.3, 0.1], [-0.55, 0.15, 0.13], [0.3, -0.5, 0.09]]) blob(b, [x, r * 0.5, z], [r, r * 0.7, r], dirt); // crumbs it dug out
    return { b, seat: P(0, 0.27, 0.06), h: 0.6 };
  },
  snail(T) { // a fallen log
    const b = new GeoBuf();
    const bark = col(T.bark), light = col(T.barkLight), wood = col(0xd9b98a);
    tube(b, [P(-0.85, 0.2, -0.08), P(-0.3, 0.2, 0), P(0.3, 0.2, 0.02), P(0.85, 0.2, -0.05)], [0.2, 0.19, 0.2, 0.18], (i) => (i % 2 ? bark : light), 7);
    for (const s of [1, -1]) { const x = 0.86 * s, z = s > 0 ? -0.05 : -0.08; for (let j = 0; j < 7; j++) { const a0 = (j / 7) * Math.PI * 2, a1 = ((j + 1) / 7) * Math.PI * 2; b.tri(P(x + 0.09 * s, 0.2, z), P(x, 0.2 + Math.sin(a0) * 0.17, z + Math.cos(a0) * 0.17), P(x, 0.2 + Math.sin(a1) * 0.17, z + Math.cos(a1) * 0.17), wood); } }
    tube(b, [P(0.45, 0.3, -0.05), P(0.55, 0.5, -0.2), P(0.5, 0.62, -0.32)], [0.05, 0.035, 0.01], () => bark, 4);
    return { b, seat: P(-0.1, 0.39, 0.01), h: 0.6 };
  },
  archaeopteryx(T) { // a dead tree with one good branch
    const b = new GeoBuf();
    const bark = col(T.bark), light = col(T.barkLight);
    const c = (i) => (i % 2 ? bark : light);
    tube(b, [P(0, 0, 0), P(0.03, 0.9, 0), P(-0.05, 1.8, 0.02), P(-0.02, 2.6, 0), P(0.06, 3.1, -0.03)], [0.24, 0.19, 0.16, 0.12, 0.03], c, 7);
    tube(b, [P(-0.03, 1.75, 0.03), P(0.4, 1.98, 0.22), P(0.85, 2.02, 0.42), P(1.25, 2.12, 0.6)], [0.09, 0.07, 0.055, 0.015], c, 5); // its perch
    tube(b, [P(-0.03, 2.3, 0), P(-0.45, 2.75, -0.1), P(-0.7, 3.25, -0.12)], [0.075, 0.05, 0.012], c, 5);
    tube(b, [P(0.7, 2.0, 0.35), P(0.86, 2.3, 0.3)], [0.03, 0.006], c, 4);
    return { b, seat: P(0.72, 2.07, 0.36), h: 2.4 };
  },
  ammonite(T) { // a boulder with a coiled shell in it
    const b = new GeoBuf();
    stone(b, P(0, 0, 0), 0.78, 0.95, 0.6, col(T.rock[0]), col(T.rock[1]), 7.7);
    const shellA = col(0xf3e2b3), shellB = col(0xc99a55);
    const pts = [], rad = [], N = 44, m = M4([0.02, 0.6, 0.5], [1, 1, 1], [-0.42, 0.1, 0]);
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * Math.PI * 4.6, R = 0.05 * Math.exp(0.128 * th);
      pts.push(P(Math.cos(th) * R, Math.sin(th) * R, 0).applyMatrix4(m)); rad.push(R * 0.4);
    }
    tube(b, pts, rad, (i) => (i % 2 ? shellA : shellB), 5, P(0, 0, 1).transformDirection(m));
    return { b, seat: P(0.02, 0.6, 0.56), h: 0.95 };
  },
};

/** Where the things on the ground stand: deg 0 = right of the park, 90 = straight behind it, 180 = left; out = metres behind the fence. */
const RIM = [
  { id: 'lizard', deg: 36, out: 2.6 },
  { id: 'mammal', deg: 62, out: 2.9 },
  { id: 'snail', deg: 97, out: 2.8 },
  { id: 'archaeopteryx', deg: 127, out: 3.1 },
  { id: 'ammonite', deg: 147, out: 2.5 },
];
/** Where round the rim a perch may move to (degrees from its own place): to be seen, and off the gate's way (#89; the gate is on the left). */
const NEAR = [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30, -36, -42, -48, -54, -60];
/** How far (m) the middle of the way through the gate keeps from a perch: half the widest grown-up, its lane, a little room. */
const WAY = 1.9;
const TURTLE_OUT = 1.75; // the turtle walks in front of them (and behind the decorations, which reach about a metre out)

// the far hill of the long-necks: a long ridge behind the trees, high enough to show above them
// (the family's far meadow is on it too: world/meadow.js)
export const RIDGE = { x0: -58, x1: 8, z: -55, w: 13, h: 14 };
export const ridgeY = (x) => { const s = (x - RIDGE.x0) / (RIDGE.x1 - RIDGE.x0); return RIDGE.h * smooth(s / 0.22) * smooth((1 - s) / 0.22) * (1 + 0.07 * Math.sin(s * 9)); };
export const ridgeZ = (x) => RIDGE.z + Math.sin(x * 0.11) * 2; // the line along its back
/** The height of the hill, `d` metres in front of (+) or behind the line along its back. */
export const ridgeAt = (x, d = 0) => { const k = Math.cos(clamp(d / RIDGE.w, -1, 1) * Math.PI / 2); return ridgeY(x) * k * k - 0.6; };
const HERD = [{ k: 1, back: 0 }, { k: 0.52, back: 8.5 }, { k: 0.88, back: 17 }]; // size, metres behind the leader
// the rock of the Pteranodon nest: it stands among the trees and is taller than any of them
// (to the right, clear of the volcano and the moon; the Pteranodon's loop passes right over it)
const TOWER = { x: 23, z: -20, h: 15.2 };

export class Sights {
  constructor(game) {
    this.game = game;
    this.flyer = makePteranodon();
    this.flyer.scale.setScalar(1.25);
    this.bug = makeDragonfly();
    this.bug.scale.setScalar(0.55);
    game.scene.add(this.flyer, this.bug);
    this.bugHome = new V3(3, 1.2, -2);
    this.t = Math.random() * 100;
    this._v = new V3();

    const mat = game.world.sceneryMat; // lit, vertex-coloured, two-sided: shared with the plants
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const add = (o, s = 1) => { o.scale.setScalar(s); o.visible = false; game.scene.add(o); return o; };
    this.herd = HERD.map((h) => add(makeLongneck(mat), h.k));
    this.herdU = 0.3; // 0 … 1 along the ridge, then a rest out of sight
    this.herdPos = new V3();
    this.plesio = add(makePlesiosaur(mat), 0.8);
    this.sea = { up: 0, t: 4, phase: 'down', pos: new V3(0, 0, -34), yaw: 0 };
    this.bird = add(makeArchaeopteryx(mat), 1.3);
    this.chick = add(makeChick(mat), 1.45);
    this.turtle = add(makeTurtle(mat), 0.95);
    this.turtleYaw = 0; this.turtleT = 20; this.turtleTo = 132;
    this.lizard = add(makeLizard(mat), 1.35);
    this.snail = add(makeSnail(mat), 1.25);
    this.mammal = add(makeMammal(mat), 1.5);
    this.mam = { up: 0, t: 5, out: false };
    this.star = add(makeStreak(glow));
    this.starT = 6; this.starLife = -1; this.starYaw = 0; this.starPitch = 0;
    this.glint = add(makeGlint(glow), 0.3);
    this.rim = RIM.map((r) => ({ ...r, pos: new V3(), seat: new V3(), yaw: 0, on: false, h: 1 }));
    this.spot = Object.fromEntries(this.rim.map((r) => [r.id, r]));
    this.near = null; this.far = null; // the things they sit on: two meshes
    this.themeId = null; this.key = ''; this.keyT = 0;
    this.pos = {}; // id → where to aim at it
    for (const id of Object.keys(SIGHTS)) this.pos[id] = new V3();
    this.update(0);
  }

  /** Does this sight exist in this place at this time of day? */
  here(id) {
    const S = SIGHTS[id], T = this.game.world.theme, night = this.game.world.night;
    if (!S || !T) return false;
    if ((S.needs && !T[S.needs]) || (S.not && T[S.not])) return false;
    return S.when === 'day' ? night < 0.6 : S.when === 'night' ? night > 0.6 : true;
  }

  /**
   * Everything that can be found right now: { id, pos (world), r (how big it is, for aiming), level, sky }.
   * sky: nothing can stand in front of it (the binoculars skip the "is it hidden?" test).
   */
  all() {
    const out = [], at = this.pos, W = this.game.world;
    const add = (id, r, on = true, sky = false) => { if (on && this.here(id)) out.push({ id, pos: at[id], r, level: SIGHTS[id].level, sky }); };
    at.pteranodon = this.flyer.position; add('pteranodon', 3.4, true, true);
    at.dragonfly = this.bug.position; add('dragonfly', 0.45);
    if (W.volcanoTop) { at.volcano = W.volcanoTop; add('volcano', 9); }
    at.moon = W.moon.position; add('moon', 6, true, true);
    add('turtle', 0.5);
    add('longnecks', 6, this.herdPos.y > 7 && this.herd.some((g) => g.visible));
    add('nest', 1.5);
    add('archaeopteryx', 0.5, this.spot.archaeopteryx.on);
    add('lizard', 0.4, this.spot.lizard.on);
    add('plesiosaur', 1.6, this.sea.up > 0.75);
    add('snail', 0.28, this.spot.snail.on);
    add('ammonite', 0.42, this.spot.ammonite.on);
    add('mammal', 0.3, this.spot.mammal.on && this.mam.up > 0.7);
    add('shootingstar', 7, this.starLife > 0.08 && this.starLife < 0.92, true);
    return out;
  }

  // ---------------------------------------------------------------- where things stand
  /** A point behind the fence: `deg` round the park, `out` metres outside it (less where the trees begin). */
  _rimPoint(deg, out, v) {
    const b = this.game.world.bounds, th = (deg * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
    for (let o = out; ; o *= 0.8) {
      v.set(c * (b.rx + o), 0, -s * (b.rz + o));
      if (o < 0.3 || (v.x * v.x) / (9.5 * 9.5) + ((v.z + 0.5) * (v.z + 0.5)) / (6.2 * 6.2) < 1) return v;
    }
  }

  /** Would something r wide standing at p be in the way of a dinosaur walking through the gate (meadow.js Gate.path)? */
  _onWay(p, r) { return !!this.game.gate && this.game.gate.pathDist(p.x, p.z) < r + WAY; }

  /** How much of something `h` tall standing at p shows from where the child stands: 0 … 3 (trees, rocks and decorations can be in the way). */
  _shows(p, h) {
    const G = this.game, from = G.world.camBase, to = this._v;
    let n = 0;
    for (const k of [0.35, 0.7, 1]) if (clearLine(G, from, to.set(p.x, h * k, p.z), false)) n++;
    return n;
  }

  /** The place, the size of the park or the decorations changed: everybody finds a spot where it can be seen. */
  _settle() {
    const G = this.game, W = G.world, T = W.theme;
    const cam = W.camBase, taken = [], p = new V3();
    const b = new GeoBuf();
    // (the ones nearest the gate's way choose first: they have the fewest spots off it, #89)
    const way = (R) => { const q = this._rimPoint(R.deg, R.out, p); return G.gate ? G.gate.pathDist(q.x, q.z) : 0; };
    for (const R of [...this.rim].sort((a, b) => way(a) - way(b))) {
      R.on = !!T && !(SIGHTS[R.id].not && T[SIGHTS[R.id].not]);
      if (!R.on) continue;
      const perch = this.perch[R.id];
      // the nearest spot to its own place that can be seen (or the best seen) and is not on the way through the gate:
      // a dinosaur walking out went right through the stone and the dead tree (#89). Seen comes first (it must be
      // found with the binoculars), then off the way, then how much of it shows.
      let best = -1;
      for (let i = 0; i < NEAR.length; i++) {
        if (i === 7 && best >= 12) break; // (further than 18° only to get off the way: the others stay where they always were)
        this._rimPoint(R.deg + NEAR[i], R.out, p);
        if (taken.some((q) => q.distanceTo(p) < 1.5)) continue;
        const n = this._shows(p, perch.h), off = !this._onWay(p, perch.r), score = (n > 0) * 8 + off * 4 + n;
        if (score > best) { best = score; R.pos.copy(p); }
        if (off && n === 3) break;
      }
      taken.push(R.pos);
      R.yaw = Math.atan2(cam.x - R.pos.x, cam.z - R.pos.z) * 0.8; // turned (mostly) towards the child
      R.h = perch.h;
      const m = new THREE.Matrix4().makeRotationY(R.yaw).setPosition(R.pos);
      put(b, perch.b, m);
      R.seat.copy(perch.seat).applyMatrix4(m);
    }
    // the turtle's stretch of the rim: from 48° round to 132°, or to just short of the way through the gate (#89)
    this.turtleTo = 132;
    for (let d = 48; d <= 132; d += 2) if (this._onWay(this._rimPoint(d, TURTLE_OUT, p), 0.5)) { this.turtleTo = Math.max(60, d - 4); break; }
    if (this.near) { G.scene.remove(this.near); this.near.geometry.dispose(); }
    this.near = new THREE.Mesh(b.build(), W.sceneryMat);
    this.near.castShadow = true; this.near.receiveShadow = true;
    G.scene.add(this.near);
  }

  /** A new place: its colours for the rocks and the wood, and the far hill and the nest rock. */
  _theme() {
    const G = this.game, W = G.world, T = W.theme;
    this.themeId = W.themeId;
    this.perch = Object.fromEntries(Object.entries(PERCH).map(([id, f]) => [id, f(T)]));
    for (const P of Object.values(this.perch)) { let r = 0; for (let i = 0; i < P.b.pos.length; i += 3) r = Math.max(r, Math.hypot(P.b.pos[i], P.b.pos[i + 2])); P.r = r; } // (how far it reaches out on the ground)
    const b = new GeoBuf();
    // the far hill
    const lo = col(T.hills[0]), hi = col(T.hills[1]), NX = 26, NZ = 8;
    const at = (i, j) => { const x = lerp(RIDGE.x0, RIDGE.x1, i / NX), d = ((j / NZ) * 2 - 1) * RIDGE.w; return P(x, ridgeAt(x, d), ridgeZ(x) + d); };
    const cAt = (v) => lo.clone().lerp(hi, clamp(v.y / RIDGE.h, 0, 1));
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const p0 = at(i, j), p1 = at(i + 1, j), p2 = at(i + 1, j + 1), p3 = at(i, j + 1);
      b.quad(p0, p3, p2, p1, cAt(p0), cAt(p3), cAt(p2), cAt(p1));
    }
    // the nest rock
    const rA = col(T.rock[0]), rB = col(T.rock[1]), hs = [0, 3, 6, 9, 12, 14.3, TOWER.h], rs = [4.0, 3.2, 2.7, 2.35, 2.1, 1.95, 1.7], seg = 9;
    const tp = (i, j) => { const a = (j / seg) * Math.PI * 2, r = rs[i] * (1 + 0.13 * Math.sin(j * 2.3 + i * 1.7) + 0.06 * Math.sin(j * 5.1 + i)); return P(TOWER.x + Math.cos(a) * r, hs[i], TOWER.z + Math.sin(a) * r); };
    for (let i = 0; i < hs.length - 1; i++) for (let j = 0; j < seg; j++) {
      const c = rA.clone().lerp(rB, clamp(0.25 + 0.5 * ((i + j) % 2) + 0.2 * Math.sin(i * 3.3 + j), 0, 1));
      b.quad(tp(i, j), tp(i + 1, j), tp(i + 1, j + 1), tp(i, j + 1), c);
    }
    const top = P(TOWER.x, TOWER.h + 0.1, TOWER.z);
    for (let j = 0; j < seg; j++) b.tri(top, tp(hs.length - 1, j + 1), tp(hs.length - 1, j), rB);
    // the nest: a ring of sticks, two eggs
    const twig = col(0x8a6238), twigD = col(0x5f4226), egg = col(0xf3ecd8), speck = col(0xbfd4d0);
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2, a2 = a + 0.75, r = 1.2, y = TOWER.h + 0.18 + (j % 3) * 0.12;
      tube(b, [P(TOWER.x + Math.cos(a) * r, y, TOWER.z + Math.sin(a) * r), P(TOWER.x + Math.cos(a2) * (r + 0.12), y + 0.1, TOWER.z + Math.sin(a2) * (r + 0.12))], [0.11, 0.08], () => (j % 2 ? twig : twigD), 4);
    }
    // (seen from far below: the eggs lie on the front edge, or the sticks would hide them)
    for (const [x, z, y] of [[-0.8, 0.95, 0.56], [0.9, 0.85, 0.6]]) blob(b, [TOWER.x + x, TOWER.h + y, TOWER.z + z], [0.22, 0.28, 0.22], (v) => (Math.sin(v.x * 9) * Math.sin(v.y * 8) > 0.5 ? speck : egg), [0.3, 0, 0.3], ico);
    if (this.far) { G.scene.remove(this.far); this.far.geometry.dispose(); }
    this.far = new THREE.Mesh(b.build(), W.sceneryMat);
    G.scene.add(this.far);
    this.chick.position.set(TOWER.x, TOWER.h + 0.35, TOWER.z + 0.45);
    this.pos.nest.set(TOWER.x, TOWER.h + 1.0, TOWER.z + 0.4);
    this.sea.phase = 'down'; this.sea.up = 0; this.sea.t = 3;
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    const G = this.game, W = G.world, night = W.night; // 0 day … 1 night
    this.t += dt;
    const t = this.t, day = night < 0.6;
    // the Pteranodon glides a wide, lazy loop behind the park (it sleeps at night)
    const F = this.flyer;
    const a = t * 0.075; // slow enough to keep in a pair of binoculars
    F.visible = day;
    F.position.set(Math.sin(a) * 20, 22 + Math.sin(t * 0.37) * 2, -22 + Math.cos(a) * 8); // high: clear of the tree tops
    const vx = Math.cos(a) * 20, vz = -Math.sin(a) * 8;
    F.rotation.set(0, Math.atan2(vx, vz), 0, 'YXZ');
    F.rotation.z = -Math.cos(a) * 0.22; // banks into the turn
    const glide = Math.sin(t * 0.5) > 0.55 ? 0.15 : 1; // now and then it just sails
    const flap = Math.sin(t * 3.1) * glide;
    for (const w of F.userData.wings) { w.inner.rotation.z = w.s * (0.12 + flap * 0.42); w.outer.rotation.z = w.s * (Math.sin(t * 3.1 - 0.7) * glide * 0.5 - 0.1); }
    // the dragonfly hums about just outside the paddock, by the bushes on the right
    const b = W.bounds, B = this.bug;
    this.bugHome.set(b.rx + 1.3, 1.25, -b.rz * 0.35);
    const px = this.bugHome.x + Math.sin(t * 0.7) * 0.9 + Math.sin(t * 2.3) * 0.15;
    const py = this.bugHome.y + Math.sin(t * 1.1) * 0.35;
    const pz = this.bugHome.z + Math.sin(t * 0.45 + 1) * 1.2;
    this._v.set(px - B.position.x, 0, pz - B.position.z);
    if (this._v.lengthSq() > 1e-6) B.rotation.y = Math.atan2(this._v.x, this._v.z);
    B.position.set(px, py, pz);
    B.visible = day;
    for (const w of B.userData.wings) w.w.rotation.z = w.s * (0.1 + Math.sin(t * 60 + w.z * 20) * 0.5);

    if (!W.theme) return; // (the park is still being built)
    if (W.themeId !== this.themeId) { this._theme(); this.key = ''; }
    // has the park changed? (not while somebody is looking: nothing may hop away under the glass)
    this.keyT -= dt;
    if (!this.key || (this.keyT < 0 && G.mode !== 'look')) {
      this.keyT = 0.5;
      let sig = 0;
      for (const d of G.decor?.list ?? []) if (!d.far && !d.held) sig += d.pos.x * 13.7 + d.pos.z * 7.1 + 1;
      const key = `${W.themeId}|${b.rx.toFixed(2)}|${b.rz.toFixed(2)}|${W.camBase.z.toFixed(1)}|${sig.toFixed(1)}`;
      if (key !== this.key) { this.key = key; this._settle(); }
    }
    const S = this.spot, cam = W.camBase;

    // the long-necks: up the far hill, along its back, down the other side; then a rest out of sight
    {
      const len = RIDGE.x1 - RIDGE.x0, v = 0.85, walk = (len + 17) / v, rest = 22;
      this.herdU = (this.herdU + dt / (walk + rest)) % 1;
      const lead = RIDGE.x0 + this.herdU * (walk + rest) * v;
      const show = day && this.herdU < walk / (walk + rest);
      this.herd.forEach((g, i) => {
        const H = HERD[i], x = lead - H.back;
        g.visible = show && x > RIDGE.x0 && x < RIDGE.x1;
        if (!g.visible) return;
        const d = i === 1 ? 1.6 : 0, slope = ridgeY(x + 0.5) - ridgeY(x - 0.5); // (the little one walks beside its mother)
        g.position.set(x, ridgeAt(x, d) - 0.15 * H.k, ridgeZ(x) + d);
        g.rotation.set(-Math.atan(slope) * 0.8, Math.PI / 2, Math.sin(t * 1.9 / H.k + i) * 0.02, 'YXZ');
        const T = 3.4 * Math.sqrt(H.k), ph = (t / T + i * 0.37) % 1, reach = (0.3 * v * T) / H.k;
        g.userData.legs.forEach((m, s) => {
          const q = (ph + s * 0.5) % 1;
          if (q < 0.6) swingLegs(m, reach * (1 - (2 * q) / 0.6), 0);
          else { const u = (q - 0.6) / 0.4; swingLegs(m, reach * (2 * u - 1), Math.sin(Math.PI * u) * 0.35); }
        });
      });
      const mid = this.herd[2].visible ? lead - 8.5 : lead; // the middle of the family, at the height of their necks
      this.herdPos.set(mid, ridgeY(mid) + 4, ridgeZ(mid));
      this.pos.longnecks.copy(this.herdPos);
    }

    // the plesiosaur comes up for air where it can be seen, looks about, and dives again
    {
      const Sea = this.sea, on = this.here('plesiosaur');
      Sea.t -= dt;
      if (Sea.phase === 'down' && Sea.t < 0 && on && G.mode !== 'intro') {
        // the lagoon between the palms and the hills: a patch of open water that no tree hides (if there is one)
        const v = this._v, up = _up;
        for (let i = 0; i < 40; i++) {
          const x = -24 + Math.random() * 54, z = -13.5 - Math.random() * 8.5; // where its neck will be
          const dir = x > 0 ? -1 : 1; // it looks across the water, towards the middle
          Sea.yaw = (dir * Math.PI) / 2;
          Sea.pos.set(x - dir * 1.1, 0, z);
          if ([-2.6, -1.3, 0, 1.3].some((d) => W.blocked(up.set(x + d * dir, 30, z), v.set(x + d * dir, 0.3, z)))) continue; // a hill or a tree stands here
          if (!W.blocked(cam, v.set(x, 2.2, z)) && !W.blocked(cam, v.set(x, 1.0, z)) && !W.blocked(cam, v.set(x + dir * 0.9, 2.5, z))) break;
        }
        Sea.phase = 'up'; Sea.t = 15 + Math.random() * 8;
      } else if (Sea.phase === 'up' && (Sea.t < 0 || !on)) { Sea.phase = 'down'; Sea.t = 5 + Math.random() * 5; }
      Sea.up = clamp(Sea.up + (Sea.phase === 'up' ? dt * 0.55 : -dt * 0.7), 0, 1);
      const M = this.plesio;
      M.visible = Sea.up > 0.01;
      if (M.visible) {
        Sea.pos.x += Math.sin(Sea.yaw) * dt * 0.06; // (hardly: the next tree is never far)
        const k = smooth(Sea.up);
        M.position.set(Sea.pos.x, (W.water?.position.y ?? 0) - 3.6 * (1 - k) + Math.sin(t * 1.3) * 0.08, Sea.pos.z);
        M.rotation.set(Math.sin(t * 0.9) * 0.05 - (1 - k) * 0.5, Sea.yaw + Math.sin(t * 0.5) * 0.12, Math.sin(t * 0.7) * 0.05, 'YXZ');
        this.pos.plesiosaur.set(M.position.x + Math.sin(Sea.yaw) * 1.2, M.position.y + 1.6, M.position.z + Math.cos(Sea.yaw) * 1.2);
      }
    }

    // the chick in the nest stretches and looks about; when its parent glides near it gets excited
    {
      const C = this.chick, near = day && Math.hypot(F.position.x - TOWER.x, F.position.z - TOWER.z) < 11 ? 1 : 0;
      C.visible = true;
      const sleep = smooth((night - 0.5) * 4);
      const bob = Math.max(0, Math.sin(t * (near ? 7 : 1.7))) * (near ? 0.22 : 0.1) * (1 - sleep);
      C.scale.set(1.45, 1.45 * (1 + bob - sleep * 0.25), 1.45);
      C.rotation.set(-bob * 1.2 + sleep * 0.5, Math.atan2(cam.x - TOWER.x, cam.z - TOWER.z) + Math.sin(t * 0.6) * 0.9 * (1 - sleep), 0, 'YXZ');
    }

    // Archaeopteryx on its branch: looks about, flicks its tail, and now and then beats its wings
    {
      const R = S.archaeopteryx, A = this.bird;
      A.visible = R.on;
      if (R.on) {
        const cyc = t % 9, flap = day && cyc < 1.5 ? Math.sin((cyc / 1.5) * Math.PI) : 0; // a burst every nine seconds
        const sleep = smooth((night - 0.5) * 4);
        A.position.copy(R.seat); A.position.y += flap * 0.12 + Math.abs(Math.sin(t * 2.2)) * 0.008;
        A.rotation.set(Math.sin(t * 1.3) * 0.06 - flap * 0.25 + sleep * 0.35, R.yaw + Math.PI / 2 + Math.round(Math.sin(t * 0.43) * 1.4) * 0.22 * (1 - sleep), 0, 'YXZ');
        // folded: swung back along its side and turned on edge; open: out to the sides and beating
        for (const w of A.userData.wings) {
          w.w.rotation.set(-0.95 * (1 - flap), w.s * 1.32 * (1 - flap), w.s * flap * Math.sin(t * 17) * 0.75, 'YXZ');
          w.w.scale.set(lerp(0.6, 1, flap), 1, lerp(0.7, 1, flap));
        }
        this.pos.archaeopteryx.set(A.position.x, A.position.y + 0.3, A.position.z);
      }
    }

    // the turtle plods to and fro behind the fence (at night it stays where it is)
    {
      const Tu = this.turtle, on = !(W.theme.snowfall);
      Tu.visible = on;
      if (on) {
        this.turtleT += dt * (1 - smooth((night - 0.3) * 3));
        const w = 0.04, tt = this.turtleT, deg = (48 + this.turtleTo) / 2 + ((this.turtleTo - 48) / 2) * Math.sin(tt * w), moving = Math.abs(Math.cos(tt * w));
        this._rimPoint(deg, TURTLE_OUT, Tu.position);
        this._rimPoint(deg + (Math.cos(tt * w) > 0 ? 1 : -1), TURTLE_OUT, this._v);
        let dy = Math.atan2(this._v.x - Tu.position.x, this._v.z - Tu.position.z) - this.turtleYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.turtleYaw += clamp(dy, -dt * 1.1, dt * 1.1);
        const step = Math.sin(tt * 5.2) * Math.min(1, moving * 3) * (night < 0.5 ? 1 : 0);
        Tu.position.y = Math.abs(step) * 0.012;
        Tu.rotation.set(0, this.turtleYaw + step * 0.05, step * 0.07, 'YXZ');
        this.pos.turtle.set(Tu.position.x, 0.22, Tu.position.z);
      }
    }

    // the lizard does its push-ups on the warm stone
    {
      const R = S.lizard, L = this.lizard;
      L.visible = R.on && day;
      if (L.visible) {
        const cyc = t % 6.5, push = cyc < 2.4 ? Math.max(0, Math.sin((cyc / 0.6) * Math.PI)) : 0;
        L.position.copy(R.seat);
        L.rotation.set(-push * 0.22 - 0.03, R.yaw + 0.9 + (cyc > 4.2 && cyc < 5.4 ? 0.3 : 0), 0, 'YXZ');
        this.pos.lizard.set(R.seat.x, R.seat.y + 0.1, R.seat.z).addScaledVector(this._v.set(Math.sin(L.rotation.y), 0, Math.cos(L.rotation.y)), 0.25);
      }
    }

    // the snail creeps along its log
    {
      const R = S.snail, N = this.snail;
      N.visible = R.on;
      if (R.on) {
        const u = Math.sin(t * 0.045), dir = Math.cos(t * 0.045) > 0 ? 1 : -1, pulse = Math.sin(t * 2.4);
        const ax = Math.cos(R.yaw), az = -Math.sin(R.yaw); // the log lies along its own x
        N.position.set(R.seat.x + ax * u * 0.5, R.seat.y, R.seat.z + az * u * 0.5);
        N.rotation.y = R.yaw + (dir * Math.PI) / 2;
        N.scale.set(1.25, 1.25 * (1 + pulse * 0.03), 1.25 * (1 - pulse * 0.06));
        this.pos.snail.set(N.position.x, N.position.y + 0.14, N.position.z);
      }
    }

    // the little mammal looks out of its hole now and then (more often after dark: it is a night animal)
    {
      const R = S.mammal, M = this.mammal, Q = this.mam;
      Q.t -= dt;
      if (Q.t < 0) { Q.out = !Q.out; Q.t = Q.out ? 6 + Math.random() * 3 : lerp(9, 4, night) + Math.random() * lerp(7, 3, night); }
      Q.up = clamp(Q.up + (Q.out && R.on ? dt * 2.6 : -dt * 4), 0, 1);
      M.visible = R.on && Q.up > 0.01;
      if (M.visible) {
        const k = smooth(Q.up);
        M.position.set(R.seat.x, R.seat.y - 0.42 * (1 - k) + Math.sin(t * 9) * 0.004, R.seat.z);
        M.rotation.set(-0.15 + Math.sin(t * 11) * 0.03, R.yaw + Math.round(Math.sin(t * 0.9) * 1.3) * 0.5 * k, 0, 'YXZ');
        this.pos.mammal.set(R.seat.x, R.seat.y + 0.12, R.seat.z);
      }
    }

    // the ammonite does not move (it is stone), but the sun catches it now and then
    {
      const R = S.ammonite, Gl = this.glint, cyc = t % 7;
      this.pos.ammonite.copy(R.seat);
      Gl.visible = R.on && day && cyc < 0.9;
      if (Gl.visible) {
        Gl.position.copy(R.seat).addScaledVector(this._v.subVectors(G.camera.position, R.seat).normalize(), 0.12);
        Gl.position.x += 0.12; Gl.position.y += 0.1;
        Gl.quaternion.copy(G.camera.quaternion);
        Gl.rotateZ(cyc * 0.8);
        Gl.scale.setScalar(0.34 * Math.sin((cyc / 0.9) * Math.PI));
      }
    }

    // a shooting star: at night, every so often, always through the same patch of sky (so he can wait for it)
    {
      const St = this.star;
      if (this.starLife < 0) {
        this.starT -= dt;
        if (this.starT < 0 && night > 0.8) { this.starLife = 0; this.starYaw = -0.62 + Math.random() * 0.12; this.starPitch = 0.6 + Math.random() * 0.05; }
      } else {
        this.starLife += dt / 3.4;
        if (this.starLife >= 1 || night < 0.5) { this.starLife = -1; this.starT = 7 + Math.random() * 7; }
      }
      St.visible = this.starLife >= 0;
      if (St.visible) {
        const u = this.starLife, yaw = this.starYaw + u * 0.24, pitch = this.starPitch - u * 0.1, cp = Math.cos(pitch), R = 96;
        St.position.set(cam.x + Math.sin(yaw) * cp * R, cam.y + Math.sin(pitch) * R, cam.z - Math.cos(yaw) * cp * R);
        St.lookAt(cam);
        St.rotateZ(-0.4);
        St.scale.setScalar(1.5 * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.5);
        this.pos.shootingstar.copy(St.position);
      }
    }
  }
}

/** How close the line from a to b passes the point (x, y, z); a big number when the point is behind a or at / beyond b. */
function lineToPoint(a, b, x, y, z) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len2 = dx * dx + dy * dy + dz * dz;
  const u = ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / len2;
  if (u < 0 || u > 0.97) return 1e9;
  return Math.hypot(a.x + dx * u - x, a.y + dy * u - y, a.z + dz * u - z);
}

const _c = new V3(), _up = new V3();
/**
 * Can `to` be seen from `from`? In the way can be: the scenery (exact, World.blocked), a decoration
 * that is more than a flat thing on the ground, and – unless dinos is false – a dinosaur (a ball
 * around its chest; `skip` = the dinosaur that is being looked at).
 */
export function clearLine(game, from, to, dinos = true, skip = null) {
  if (game.world.blocked(from, to)) return false;
  for (const d of game.decor?.list ?? []) if (d.solid && !d.held && lineToPoint(from, to, d.pos.x, 0.55, d.pos.z) < Math.max(0.4, d.solid)) return false;
  if (dinos) for (const a of game.actors) if (a !== skip && !a.removed && lineToPoint(from, to, a.centre(_c).x, _c.y, _c.z) < a.radius * 0.8) return false;
  return true;
}

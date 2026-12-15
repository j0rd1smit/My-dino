// Sights: things far away (or very small) that are worth finding with the
// binoculars – a Pteranodon circling in the sky, a giant dragonfly humming by
// the bushes, the smoking volcano. They are always there; without binoculars
// they are just specks. See scenes/lookout.js for the looking.
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';
import { THEMES } from './world.js';

const V3 = THREE.Vector3;
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
const ico = new THREE.IcosahedronGeometry(1, 2);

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
    this.update(0);
  }

  /** Everything that can be found right now: { id, pos (world), r (how big it is, for aiming) }. */
  all() {
    const out = [{ id: 'pteranodon', pos: this.flyer.position, r: 3.4 }, { id: 'dragonfly', pos: this.bug.position, r: 0.45 }];
    const W = this.game.world;
    if (THEMES[W.themeId]?.volcano && W.volcanoTop) out.push({ id: 'volcano', pos: W.volcanoTop, r: 9 });
    return out;
  }

  update(dt) {
    const G = this.game, night = G.world.night; // 0 day … 1 night
    this.t += dt;
    const t = this.t;
    // the Pteranodon glides a wide, lazy loop behind the park (it sleeps at night)
    const F = this.flyer;
    const a = t * 0.075; // slow enough to keep in a pair of binoculars
    F.visible = night < 0.6;
    F.position.set(Math.sin(a) * 20, 22 + Math.sin(t * 0.37) * 2, -22 + Math.cos(a) * 8); // high: clear of the tree tops
    const vx = Math.cos(a) * 20, vz = -Math.sin(a) * 8;
    F.rotation.set(0, Math.atan2(vx, vz), 0, 'YXZ');
    F.rotation.z = -Math.cos(a) * 0.22; // banks into the turn
    const glide = Math.sin(t * 0.5) > 0.55 ? 0.15 : 1; // now and then it just sails
    const flap = Math.sin(t * 3.1) * glide;
    for (const w of F.userData.wings) { w.inner.rotation.z = w.s * (0.12 + flap * 0.42); w.outer.rotation.z = w.s * (Math.sin(t * 3.1 - 0.7) * glide * 0.5 - 0.1); }
    // the dragonfly hums about just outside the paddock, by the bushes on the right
    const b = G.world.bounds, B = this.bug;
    this.bugHome.set(b.rx + 1.3, 1.25, -b.rz * 0.35);
    const px = this.bugHome.x + Math.sin(t * 0.7) * 0.9 + Math.sin(t * 2.3) * 0.15;
    const py = this.bugHome.y + Math.sin(t * 1.1) * 0.35;
    const pz = this.bugHome.z + Math.sin(t * 0.45 + 1) * 1.2;
    this._v.set(px - B.position.x, 0, pz - B.position.z);
    if (this._v.lengthSq() > 1e-6) B.rotation.y = Math.atan2(this._v.x, this._v.z);
    B.position.set(px, py, pz);
    B.visible = night < 0.6;
    for (const w of B.userData.wings) w.w.rotation.z = w.s * (0.1 + Math.sin(t * 60 + w.z * 20) * 0.5);
  }
}

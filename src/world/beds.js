// Beds: every dinosaur has its own straw bed, as big as it is and trimmed in its
// own colour. The beds appear when night falls; each dinosaur walks to its own
// one, yawns and goes to sleep there. In the morning they are tidied away again.
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const straw = new THREE.MeshStandardMaterial({ color: 0xcfa253, roughness: 0.95 });
const strawDark = new THREE.MeshStandardMaterial({ color: 0xa87c3a, roughness: 0.95 });
const ringGeo = new THREE.TorusGeometry(1, 0.17, 7, 26);
const rimGeo = new THREE.TorusGeometry(0.93, 0.1, 6, 26);
const padGeo = new THREE.CylinderGeometry(0.9, 0.96, 0.09, 26);

function makeBed(r, colour) {
  const g = new THREE.Group();
  const add = (geo, mat, y, k = 1, flat = true) => {
    const m = new THREE.Mesh(geo, mat);
    if (flat) m.rotation.x = Math.PI / 2;
    m.position.y = y; m.scale.setScalar(k);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(ringGeo, straw, 0.1);
  add(rimGeo, strawDark, 0.19);
  // the cushion wears the sleeper's own colour: "the teal one is Stegosaurus's bed"
  const c = new THREE.Color(colour); const h = {}; c.getHSL(h); c.setHSL(h.h, Math.min(1, h.s * 1.25 + 0.1), Math.min(0.72, Math.max(0.5, h.l * 1.15)));
  const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
  add(padGeo, mat, 0.06, 1, false);
  g.scale.set(r, Math.min(1.5, 0.55 + r * 0.5), r);
  g.userData.mat = mat;
  return g;
}

export class Beds {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.items = new Map(); // actor id → { obj, pos, r, heading, pop, key }
    this.on = false;
    this.offT = 0;
  }

  /** The bed of this dinosaur ({ pos, heading }), or null while the beds are put away. */
  spot(actor) { return this.on ? this.items.get(actor.id) ?? null : null; }

  /**
   * Work out where everybody's bed goes: spread over the paddock, the same order every
   * night, big beds apart from each other. Called when the family or the paddock changes.
   */
  layout() {
    const G = this.game, b = G.world.bounds;
    const list = [...G.actors].filter((a) => !a.removed).sort((x, y) => x.id - y.id);
    const live = new Set(list.map((a) => a.id));
    for (const [id, it] of this.items) if (!live.has(id)) { this._drop(it); this.items.delete(id); }
    const n = list.length;
    const pts = list.map((a, i) => {
      const L = a.model.dims.length * a.model.scale;
      const r = Math.min(1.7, Math.max(0.5, L * 0.3));
      // start on a ring, first bed at the back in the middle
      const th = -Math.PI / 2 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) / Math.max(1, n)) * Math.PI * 2;
      const k = n === 1 ? 0 : 0.56;
      return { a, r, x: Math.cos(th) * b.rx * k, z: Math.sin(th) * b.rz * k - (n === 1 ? b.rz * 0.15 : 0) };
    });
    for (let it = 0; it < 60; it++) {
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        for (let j = i + 1; j < n; j++) {
          const q = pts[j];
          let dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
          const min = p.r + q.r + 0.3;
          if (d >= min) continue;
          if (d < 1e-3) { dx = Math.cos(i * 2.4); dz = Math.sin(i * 2.4); d = 1; }
          const push = (min - d) * 0.5;
          p.x += (dx / d) * push; p.z += (dz / d) * push; q.x -= (dx / d) * push; q.z -= (dz / d) * push;
        }
        // stay inside the fence
        const rx = Math.max(0.4, b.rx - p.r * 0.75), rz = Math.max(0.4, b.rz - p.r * 0.75);
        const k = (p.x * p.x) / (rx * rx) + (p.z * p.z) / (rz * rz);
        if (k > 1) { const s = 1 / Math.sqrt(k); p.x *= s; p.z *= s; }
      }
    }
    for (const p of pts) {
      const key = `${p.a.stage}:${p.r.toFixed(2)}`;
      let it = this.items.get(p.a.id);
      if (it && it.key !== key) { this._drop(it); it = null; }
      if (!it) {
        const obj = makeBed(p.r, p.a.model.palette?.base ?? 0x9fc46a);
        obj.visible = false;
        this.group.add(obj);
        it = { obj, pos: new V3(p.x, 0, p.z), r: p.r, heading: 0, pop: 0, key, fresh: true, target: this.on ? 1 : 0, delay: 0 }; // (on: somebody came home at night)
        this.items.set(p.a.id, it);
      }
      it.pos.set(p.x, 0, p.z);
      it.r = p.r;
      // lie side-on to the camera, nose towards the middle of the park
      it.heading = (p.x < 0 ? 1 : -1) * (1.05 + ((p.a.id * 37) % 10) * 0.03);
      if (it.fresh) { it.obj.position.copy(it.pos); it.fresh = false; }
    }
  }

  _drop(it) { this.group.remove(it.obj); it.obj.userData.mat.dispose(); }

  /** Night falls: the beds pop up one after the other. Morning: they are put away. */
  show(on, instant = false) {
    this.on = on;
    if (on) {
      this.layout();
      let i = 0;
      for (const it of this.items.values()) {
        it.target = 1; it.delay = instant ? 0 : 0.15 + 0.18 * i++;
        if (instant) { it.pop = 1; it.obj.position.copy(it.pos); }
        it.puffed = instant;
      }
    } else {
      for (const it of this.items.values()) { it.target = 0; it.delay = instant ? 0 : 3.2; it.puffed = instant; if (instant) it.pop = 0; }
    }
  }

  update(dt) {
    const G = this.game;
    for (const it of this.items.values()) {
      if (it.delay > 0) { it.delay -= dt; if (it.delay > 0) { it.obj.visible = it.pop > 0.02; continue; } }
      const tg = it.target ?? 0;
      if (!it.puffed && Math.abs(tg - it.pop) > 0.5) {
        it.puffed = true;
        G.fx.puff(it.pos.clone().setY(0.25), 5, 0xfff3d0, 0.5 + it.r * 0.4);
        if (tg) G.audio.sfx('plop', { gain: 0.5 });
      }
      it.pop += (tg - it.pop) * Math.min(1, dt * 7);
      it.obj.visible = it.pop > 0.02;
      it.obj.position.lerp(it.pos, Math.min(1, dt * 4));
      const s = it.obj.scale, r = it.r * it.pop;
      s.x = s.z = Math.max(1e-3, r);
    }
  }
}

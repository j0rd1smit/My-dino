// The far meadow (#5): a park that never gets crowded. The park holds three to five
// dinosaurs (Game.parkRoom); the rest of the family is out in the meadow on the far hill.
// Two things live here:
//  - Gate: a little wooden gate on the left side of the park. Whoever goes out walks
//    through it (its doors swing open), and whoever comes home comes in through it.
//  - Meadow: the dinosaurs that are out, grazing on the long-necks' far hill. Nobody sees
//    them from the park (the overview never shows the horizon), but the binoculars do:
//    a dinosaur found there looks up and waves (scenes/lookout.js).
// Who is in and who is out is decided by the game (Game._parkStep); notes/game-loop.md,
// "A park that never gets crowded".
import * as THREE from '../three.js';
import { GeoBuf, col } from './props.js';
import { Actor } from '../dino/actor.js';
import { ridgeAt, ridgeZ } from './sights.js';
import { MEADOW_AT, gateDeg, gatePath } from './world.js';

const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export { gateDeg }; // (lives in world.js: the scenery leaves the path out of the gate open, #89)
/** Half the width of the opening (m): the widest grown-up walks through without touching the posts. */
const HALF = 1.15;

// ---------------------------------------------------------------------------------- the gate
const wood = col(0xa8794a), woodDark = col(0x7a5530), woodLight = col(0xc99a62), leaf = col(0x5aa646), leafDark = col(0x37772f);
const blooms = [col(0xff7aa8), col(0xffe066), col(0xffffff)];
const ico = new THREE.IcosahedronGeometry(1, 1);
const M4 = (p, s) => new THREE.Matrix4().compose(p, new THREE.Quaternion(), s);

/** A round post from y0 to y1 at (x, z), with a knob on top. */
function post(b, x, z, h, r, knob = true) {
  const n = 7, ring = (y, rr) => Array.from({ length: n + 1 }, (_, j) => { const a = (j / n) * Math.PI * 2; return new V3(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr); });
  const lo = ring(0, r), hi = ring(h, r * 0.92);
  for (let j = 0; j < n; j++) b.quad(lo[j], lo[j + 1], hi[j + 1], hi[j], woodDark, woodDark, wood, wood);
  if (knob) b.add(ico, M4(new V3(x, h + r * 0.6, z), new V3(r * 1.35, r * 1.2, r * 1.35)), () => woodLight);
}

/** A flat board between two points (a rail or a picket), `t` thick, `w` wide (up for a rail, sideways for a picket). */
function board(b, a, c, w, t, up = true) {
  const d = new V3().subVectors(c, a), side = up ? new V3(0, 1, 0) : new V3().crossVectors(d, new V3(0, 1, 0)).normalize();
  const n = new V3().crossVectors(d, side).normalize().multiplyScalar(t / 2), s = side.clone().multiplyScalar(w / 2);
  const P = (p, i, j) => p.clone().addScaledVector(s, i).addScaledVector(n, j);
  for (const [i0, j0, i1, j1] of [[-1, 1, 1, 1], [1, -1, -1, -1], [1, 1, 1, -1], [-1, -1, -1, 1]]) b.quad(P(a, i0, j0), P(a, i1, j1), P(c, i1, j1), P(c, i0, j0), wood, wood, woodLight, woodLight);
}

/** One door: pickets and two rails, hinged at the origin, reaching `len` along +z. */
function makeDoor(len, mat) {
  const b = new GeoBuf();
  board(b, new V3(0, 0.22, 0.05), new V3(0, 0.22, len), 0.1, 0.05);
  board(b, new V3(0, 0.58, 0.05), new V3(0, 0.58, len), 0.1, 0.05);
  for (let i = 0; i < 4; i++) { const z = 0.14 + (i / 3) * (len - 0.24); board(b, new V3(0, 0.06, z), new V3(0, 0.78 + (i % 3 === 0 ? 0 : 0.06), z), 0.11, 0.05, false); }
  board(b, new V3(0, 0.2, 0.1), new V3(0, 0.62, len - 0.1), 0.08, 0.05); // the diagonal brace
  const m = new THREE.Mesh(b.build(), mat);
  m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  return g;
}

export class Gate {
  constructor(game) {
    this.game = game;
    const mat = game.world.sceneryMat; // lit, vertex-coloured, two-sided: shared with the plants
    this.group = new THREE.Group();
    // local frame: +x points out of the park (the way to the meadow), the opening spans z = -HALF … HALF
    const b = new GeoBuf();
    for (const s of [1, -1]) {
      post(b, 0, s * (HALF + 0.1), 1.25, 0.1);
      // a short stretch of fence either side, so the gate belongs to something
      for (const k of [1, 2]) post(b, 0.05 * k, s * (HALF + 0.1 + k * 0.85), 0.85, 0.065, false);
      for (const y of [0.35, 0.7]) board(b, new V3(0, y, s * (HALF + 0.1)), new V3(0.1, y, s * (HALF + 0.1 + 1.7)), 0.09, 0.05);
      // leaves and a few flowers round the top of each post
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, p = new V3(Math.cos(a) * 0.16, 1.05 + (i % 3) * 0.09, s * (HALF + 0.1) + Math.sin(a) * 0.16);
        b.add(ico, M4(p, new V3(0.11, 0.08, 0.11)), (v) => (v.y > 0 ? leaf : leafDark));
        if (i % 2 === 0) b.add(ico, M4(p.clone().add(new V3(0.06, 0.07, 0)), new V3(0.05, 0.05, 0.05)), () => blooms[i % 3]);
      }
    }
    this.frame = new THREE.Mesh(b.build(), mat);
    this.frame.castShadow = true; this.frame.receiveShadow = true;
    this.group.add(this.frame);
    this.doors = [1, -1].map((s) => {
      const d = makeDoor(HALF - 0.03, mat);
      d.position.set(0, 0, s * HALF);
      d.scale.z = -s; // each door reaches from its post towards the middle
      this.group.add(d);
      return d;
    });
    this.open = 0; this.openT = 0; // how far the doors are open (0 … 1), and how long they stay open
    // (always there, #88: it used to pop up the first time the family outgrew the park, and came "out of nowhere")
    game.scene.add(this.group);
    this.pos = new V3(); this.out = new V3(); this.side = new V3(); this.away = new V3(); this.bend = null; this.end = new V3(); this.path = [];
    this.deg = gateDeg(window.innerWidth, window.innerHeight); // (fixed for the session, like the park's size: a turned tablet does not move the gate)
    this.layout();
  }

  /** The paddock changed size: the gate stays on its rim. */
  layout() {
    const b = this.game.world.bounds, th = (this.deg * Math.PI) / 180;
    const c = Math.cos(th), s = Math.sin(th);
    this.pos.set(c * (b.rx + 0.25), 0, -s * (b.rz + 0.25));
    this.out.set(c / b.rx, 0, -s / b.rz).normalize(); // the outward normal of the ellipse there
    this.side.set(-this.out.z, 0, this.out.x);
    this.group.position.copy(this.pos);
    this.group.rotation.set(0, Math.atan2(-this.out.z, this.out.x), 0);
    // the walk beyond it, on the way the scenery leaves open (world.js gatePath, #89): out of the gate, onto the
    // way, round its turn if it has one, out of sight (not into the sea)
    const S = this.at(1.7), P = gatePath(this.deg, S);
    this.bend = P.bend ? new V3(P.bend.x, 0, P.bend.z) : null;
    this.end.set(P.end.x, 0, P.end.z);
    this.away.subVectors(this.end, this.bend ?? S).normalize(); // (the way it goes at the end; a walk home starts facing back along it)
    // the way a walker goes, for those that keep off it (sights.js, decor.js): inside the gate → outside → (bend) → end
    this.path = [this.at(-1.3), S, ...(this.bend ? [this.bend] : []), this.end.clone()];
  }

  /** A point on the path through the gate: k metres out of the park (negative: inside). */
  at(k, out = new V3()) { return out.copy(this.pos).addScaledVector(this.out, k); }

  /** Out of sight beyond the gate, where a walk out ends and a walk home starts. */
  far(out = new V3()) { return out.copy(this.end); }

  /** How far the point (x, z) is from the way a walker goes through the gate (m, on the ground); `near` gets the nearest point of it. */
  pathDist(x, z, near = null) {
    let best = Infinity;
    for (let i = 0; i + 1 < this.path.length; i++) {
      const a = this.path[i], b = this.path[i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / L2, 0, 1), d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
      if (d < best) { best = d; near?.set(a.x + dx * t, 0, a.z + dz * t); }
    }
    return best;
  }

  /** Somebody is walking through: the doors swing open (and stay open a moment). */
  knock() { this.openT = 2.2; }

  update(dt) {
    this.openT -= dt;
    this.open = clamp(this.open + (this.openT > 0 ? dt * 2.2 : -dt * 1.6), 0, 1);
    const sw = this.open * this.open * (3 - 2 * this.open) * 1.75; // (they swing out, towards the meadow)
    this.doors[0].rotation.y = -sw; this.doors[1].rotation.y = sw;
  }
}

// ---------------------------------------------------------------------------------- the meadow
/**
 * Where on the far hill they graze: along its back, a little in front of the line the long-necks
 * walk, round the end of the lane in the trees that World leaves open for it (MEADOW_AT).
 */
const X0 = MEADOW_AT.x - 13, X1 = MEADOW_AT.x + 11, FRONT = 1.8, ASIDE = 3.3;

export class Meadow {
  constructor(game) {
    this.game = game;
    this.list = []; // { data, actor, home, d, phase, t }
    this.key = '';
    this.buildT = 2; // models are made one at a time, a moment after the game has started
  }

  /** Everybody out there (whether or not its model has been made yet). */
  get members() { return this.list; }

  /** Who is out in the meadow now: not in the park, and not still on the way out. */
  _wanted() {
    const G = this.game;
    return G.save.dinos.filter((d) => d.in === false && !G.walkers.some((w) => w.data === d));
  }

  _drop(m) {
    if (m.actor) m.actor.dispose();
    this.list.splice(this.list.indexOf(m), 1);
    this.key = '';
  }

  /** The place or the park changed (the camera stands elsewhere): everybody finds a spot that can be seen from it. */
  _settle() {
    const W = this.game.world, from = W.camBase, p = new V3();
    const spots = [];
    for (let x = X0; x <= X1; x += 1) {
      let n = 0;
      for (const h of [0.45, 0.9, 1.5]) if (!W.blocked(from, p.set(x, ridgeAt(x, FRONT) + h, ridgeZ(x) + FRONT))) n++;
      spots.push({ x, n });
    }
    const taken = [];
    const len = (m) => (m.actor ? m.actor.model.dims.length * m.actor.model.scale : 2);
    // the biggest first (it needs the most room); the best spot that is free, the middle of the hill when it is a tie
    for (const m of [...this.list].sort((a, b) => len(b) - len(a))) {
      let best = null, bs = -Infinity;
      for (const s of spots) {
        const room = taken.reduce((r, q) => Math.min(r, Math.abs(q.x - s.x) - (q.L + len(m)) * 0.4), 9);
        const score = s.n * 2 + Math.min(room, 1.5) * 2 - Math.abs(s.x - MEADOW_AT.x) * 0.02;
        if (room > 0.2 && score > bs) { bs = score; best = s; }
      }
      best ??= pick(spots);
      taken.push({ x: best.x, L: len(m) });
      m.home = best.x;
      if (m.actor) this._put(m, m.home + rand(-0.4, 0.4), m.d);
    }
  }

  /** Stand it at x on the hill, d metres in front of the line along its back. */
  _put(m, x, d) {
    const a = m.actor;
    a.stop();
    a.pos.set(x, 0, ridgeZ(x) + d);
    a.heading = Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
    a._place();
    this._lift(m);
  }

  /** The hill under its feet (Actor keeps everybody at y = 0). */
  _lift(m) {
    const a = m.actor, d = a.pos.z - ridgeZ(a.pos.x);
    a.model.group.position.y += ridgeAt(a.pos.x, d) - 0.04;
  }

  _make(m) {
    const G = this.game;
    const a = m.actor = new Actor(G, m.data);
    a.frozen = true; // nothing in the park can reach it: no needs, no wishes, no paddock
    a.meadow = m;
    a.lookTime = 0;
    a.poseHook = (P) => this._pose(m, P);
    m.d = FRONT; m.phase = 'graze'; m.t = rand(2, 6);
    this.key = ''; // (a new one needs a spot)
    a.model.group.visible = G.mode === 'look';
  }

  _pose(m, P) {
    const t = this.game.time;
    if (m.phase === 'graze' && !m.actor.target) { P.headDown = 1; P.jaw = 0.35 + 0.35 * Math.sin(t * 9 + m.data.id); P.tailWag = 0.2; }
    else if (m.phase === 'sleep') { P.crouch = 1; P.lidU = 1; }
  }

  update(dt) {
    const G = this.game, W = G.world;
    // who is out there?
    const want = this._wanted();
    for (const m of [...this.list]) if (!want.includes(m.data)) this._drop(m);
    for (const d of want) if (!this.list.some((m) => m.data === d)) { this.list.push({ data: d, actor: null, home: (X0 + X1) / 2, d: FRONT, phase: 'graze', t: 0 }); this.key = ''; }
    // their models are made one at a time once the game is running (never all at once while it opens)
    this.buildT -= dt;
    const todo = G.started && this.buildT < 0 ? this.list.find((m) => !m.actor) : null;
    if (todo) { this._make(todo); this.buildT = 0.15; }
    const look = G.mode === 'look';
    for (const m of this.list) if (m.actor) m.actor.model.group.visible = look;
    if (!look) return; // nobody can see the far hill from the park: nothing to do
    const key = `${W.themeId}|${W.camBase.x.toFixed(1)}|${W.camBase.y.toFixed(1)}|${W.camBase.z.toFixed(1)}|${this.list.filter((m) => m.actor).length}`;
    if (key !== this.key) { this.key = key; this._settle(); }
    const herd = G.sights?.herd ?? [];
    const night = W.night > 0.6;
    for (const m of this.list) {
      const a = m.actor;
      if (!a) continue;
      m.t -= dt;
      // the long-necks come by: step aside onto the slope and watch them pass
      const big = herd.find((h) => h.visible && Math.abs(h.position.x - a.pos.x) < 9);
      const d = big ? ASIDE : FRONT;
      if (night) {
        if (m.phase !== 'sleep') { a.stop(); m.phase = 'sleep'; m.t = rand(2, 4); }
        if (m.t < 0) { m.t = rand(2.5, 4); G.fx.zzz(a.bubbleAnchor()); }
      } else if (m.phase === 'sleep') { m.phase = 'look'; m.t = 2; a.play('wake', true); }
      else if (m.phase === 'hello') { if (m.t < 0 && !a.emote) { m.phase = 'look'; m.t = rand(1, 2); } }
      else if (Math.abs(a.pos.z - ridgeZ(a.pos.x) - d) > 0.5 && !a.target) this._walk(m, a.pos.x + rand(-0.5, 0.5), d);
      else if (m.t < 0 && !a.target) {
        if (m.phase === 'graze' && Math.random() < 0.5) { m.phase = 'look'; m.t = rand(1.5, 3); a.lookTarget = big ? big.position : new V3(a.pos.x + rand(-8, 8), a.pos.y + 3, a.pos.z + 10); a.lookTime = m.t; }
        else if (Math.random() < 0.45) this._walk(m, clamp(m.home + rand(-1.4, 1.4), X0 - 4, X1 + 4), d);
        else { m.phase = 'graze'; m.t = rand(4, 9); }
      }
      if (big && m.phase !== 'sleep') { a.lookTarget = big.position; a.lookTime = 0.5; }
      a.update(dt);
      this._lift(m);
    }
  }

  _walk(m, x, d) {
    const a = m.actor;
    a.target = new V3(x, 0, ridgeZ(x) + d);
    a.arriveR = 0.15; a.run = false; a.onArrive = null;
    a.setState('walk');
    m.phase = 'walk'; m.t = rand(1, 3);
  }

  /** For the binoculars: everybody out there who can be found. */
  targets() {
    const out = [];
    for (const m of this.list) {
      const a = m.actor;
      if (!a) continue;
      out.push({ id: 'far:' + m.data.id, far: m, actor: a, pos: a.centre(new V3()), r: Math.max(0.6, a.radius * 1.5), level: 2 });
    }
    return out;
  }

  /** Found with the binoculars: it looks up and waves. */
  hello(m) {
    const a = m.actor;
    if (!a || m.phase === 'sleep') { if (a) this.game.fx.zzz(a.bubbleAnchor()); return; }
    a.stop(); m.phase = 'hello'; m.t = 2.4;
    a.faceCamera();
    a.lookTarget = this.game.camera.position; a.lookTime = 2.6;
    a.play('wave', true); a.play('hop');
  }

  dispose() { for (const m of [...this.list]) this._drop(m); }
}


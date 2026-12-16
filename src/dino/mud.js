// Mud (issue #9): a dinosaur that wallowed in a puddle after the rain (world/weather.js), or in
// the Ankylosaurus' own mud puddle (dino/favourites.js), comes out MUDDY: brown splotches on its
// flanks, thighs, back and tail. It is happy and a bit funny about it – never sad, never "dirty".
//
//  - After a while it may wish for a wash (wish kind `wash`, the sponge: dino/wishes.js).
//  - In the close-up the tray has the sponge (scenes/visit.js): every rub or touch scrubs a
//    patch away with foam; the last one is a sparkle, a shake and a star. Once a dinosaur has
//    been muddy (save.open.wash) the sponge stays in the close-up for good, muddy or not (#72):
//    on a clean one it makes bubbles and a happy wiggle (no star).
//  - Nobody washes it: the mud dries and drops off by itself after about three minutes (and
//    everybody wakes up clean in the morning).
// Nothing of this is saved: a reload and it is clean.
//
// The patches hang on the bones like the plaster (care.js), at spots the builder marks on the
// body (`anchors.mud` in build.js), so they move with the animal at any size.
import * as THREE from '../three.js';
import { GeoBuf, col } from '../world/props.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
/** Seconds until the mud has dried and dropped off by itself (with ?care=N shorter). */
export const MUD_TIME = 180;
/** At most this many patches. */
const PATCHES = 8;
const MUD = [0x4f321c, 0x6e4828];

let patchGeo = null;
/** One splotch: a flat blob with a few splashes round it; +Y is out of the skin, about 1 across. */
function geo() {
  if (patchGeo) return patchGeo;
  const b = new GeoBuf(), ico = new THREE.IcosahedronGeometry(1, 1);
  const dark = col(0x3f2714), mud = col(0x5a3920), wet = col(0x7c5633);
  const M4 = (p, s) => new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion(), new V3(...s));
  b.add(ico, M4([0, 0, 0], [0.62, 0.2, 0.5]), (v) => (v.y > 0.6 ? wet : v.x > 0.3 ? dark : mud));
  for (const [x, z, r] of [[0.62, 0.36, 0.2], [-0.55, -0.32, 0.17], [0.12, -0.6, 0.14], [-0.3, 0.52, 0.12]]) b.add(ico, M4([x, -0.03, z], [r, r * 0.45, r]), (v) => (v.y > 0.5 ? wet : mud));
  ico.dispose();
  patchGeo = b.build();
  return patchGeo;
}
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });

/** Show these patches (indices into anchors.mud) on a model, nothing else. */
export function applyMud(model, on = []) {
  for (const m of model.mudObjs ?? []) m?.parent?.remove(m);
  model.mudObjs = [];
  const spots = model.built.anchors.mud ?? [];
  for (const i of on ?? []) {
    const A = spots[i];
    if (!A) continue;
    const m = new THREE.Mesh(geo(), mat);
    m.castShadow = false;
    m.quaternion.setFromUnitVectors(_up, A.n);
    m.rotateY(i * 1.7); // (no two alike)
    m.position.copy(A.pos).addScaledVector(A.n, -A.size * 0.06);
    m.scale.setScalar(A.size);
    model.bones[A.bone].add(m);
    model.mudObjs[i] = m;
  }
}

export class Mud {
  constructor(game) { this.game = game; this.washed = 0; }

  get K() { return Math.min(this.game.careK ?? 1, 6); }

  /** Rolled in the mud: splotches all over (actor.mud = { on: [patch indices], age, asked }). */
  dirty(actor) {
    const G = this.game, n = Math.min(PATCHES, actor.model.built.anchors.mud?.length ?? 0);
    if (!n || actor.removed) return false;
    actor.mud = { on: Array.from({ length: n }, (_, i) => i), n0: n, age: 0, asked: false, dripT: 1 };
    if (!G.save.open.wash) { G.save.open.wash = true; G.persistSoon?.(); } // washing has come: the sponge stays in the close-up from now on (#72)
    applyMud(actor.model, actor.mud.on);
    G.fx.burst('crumb', actor.centre(), 8, { speed: 1.4, up: 2, gravity: -8, life: 0.7, size: 0.13, colors: MUD });
    G.hud?.refreshVisit?.();
    return true;
  }

  /** World position of a patch (and, in n, which way it faces); a clean spot too (the sponge on a clean dinosaur, #72). */
  patchPos(actor, i, out = new V3(), n = null) {
    const m = actor.model.mudObjs?.[i];
    if (m) {
      m.getWorldPosition(out);
      if (n) n.set(0, 1, 0).applyQuaternion(m.getWorldQuaternion(_q));
      return out;
    }
    const A = actor.model.built.anchors.mud?.[i], bone = A && actor.model.bones[A.bone];
    if (!bone) { if (n) n.set(0, 0, 1); return actor.centre(out); }
    bone.updateWorldMatrix(true, false);
    out.copy(A.pos).applyMatrix4(bone.matrixWorld);
    if (n) n.copy(A.n).applyQuaternion(bone.getWorldQuaternion(_q)).normalize();
    return out;
  }

  /** A spot to soap on a clean dinosaur (#72): one that faces the camera, not the last one again. */
  cleanSpot(actor, last = -1) {
    const n = Math.min(PATCHES, actor.model.built.anchors.mud?.length ?? 0), cam = this.game.camera.position, ok = [];
    for (let i = 0; i < n; i++) {
      const p = this.patchPos(actor, i, _v, _n);
      if (i !== last && _n.dot(_w.subVectors(cam, p).normalize()) > 0.2) ok.push(i);
    }
    return ok.length ? ok[Math.floor(Math.random() * ok.length)] : n ? Math.floor(Math.random() * n) : -1;
  }

  /** The patch the child sees best (facing the camera, and near `near` if given). */
  nextPatch(actor, near = null) {
    const M = actor.mud;
    if (!M?.on.length) return -1;
    const cam = this.game.camera.position;
    let best = -1, bs = -1e9;
    for (const i of M.on) {
      const p = this.patchPos(actor, i, _v, _n);
      const to = _w.subVectors(cam, p).normalize();
      const s = _n.dot(to) - (near ? p.distanceTo(near) * 0.6 : 0);
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }

  /** One patch washed off (with foam). Returns how many are left. */
  scrub(actor, i = this.nextPatch(actor)) {
    const M = actor.mud, G = this.game;
    if (!M || !M.on.includes(i)) return M?.on.length ?? 0;
    const p = this.patchPos(actor, i, new V3());
    M.on.splice(M.on.indexOf(i), 1);
    applyMud(actor.model, M.on);
    G.fx.foam(p, 5, 0.12 + actor.model.scale * 0.08);
    if (!M.on.length) this.clean(actor, true);
    return M.on.length;
  }

  /** All clean (byChild: washed; the caller does the party). */
  clean(actor, byChild = false) {
    if (!actor.mud) return;
    actor.mud = null;
    applyMud(actor.model, []);
    if (byChild) this.washed++;
    else if (this.game.wishes.of(actor)?.kind === 'wash') this.game.wishes.quiet(actor); // (dried by itself: the wish for a wash is over too)
    this.game.hud?.refreshVisit?.();
    if (this.game.visit.actor === actor) this.game.hud?.refreshTray?.();
  }

  update(dt) {
    const G = this.game;
    for (const a of G.actors) {
      const M = a.mud;
      if (!M) continue;
      if (a.removed) { a.mud = null; continue; }
      if (G.night && a.asleep) { this.clean(a); continue; } // a night's sleep: up clean in the morning
      if (a.frozen) continue; // (being visited: it waits for the sponge)
      M.age += dt * this.K;
      // walking about muddy: a little splat now and then
      M.dripT -= dt;
      if (M.dripT < 0 && M.on.length) {
        M.dripT = rand(1.4, 2.6);
        if (a.speed > 0.3) G.fx.burst('crumb', this.patchPos(a, M.on[Math.floor(Math.random() * M.on.length)], _v), 1, { speed: 0.3, up: 0.2, gravity: -8, life: 0.5, size: 0.09, colors: MUD });
      }
      // nobody washed it: towards the end the mud dries and drops off, a patch at a time
      const left = Math.ceil(M.n0 * Math.max(0, (MUD_TIME - M.age) / (MUD_TIME * 0.25)));
      if (M.age > MUD_TIME * 0.75 && left < M.on.length) {
        const i = M.on[M.on.length - 1];
        const p = this.patchPos(a, i, new V3());
        M.on.pop();
        applyMud(a.model, M.on);
        G.fx.burst('crumb', p, 4, { speed: 0.4, up: 0.3, gravity: -8, life: 0.6, size: 0.11, colors: MUD });
        if (!M.on.length) this.clean(a);
      }
    }
  }
}

const _up = new V3(0, 1, 0), _v = new V3(), _w = new V3(), _n = new V3(), _q = new THREE.Quaternion();

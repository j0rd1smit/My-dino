// Favourite things: every species loves one decoration (`spec.favourite`, species.js).
//
//  - A dinosaur that grows up (stage 2) is given its species' favourite thing: a big present
//    right after the growing-up show ("it is grown up and gets its own place").
//  - With that thing in the park the dinosaur – whatever its size – walks over now and then,
//    all by itself, and does its own little act there. Something to watch, nothing to do:
//    it earns no star (or it would be a star machine).
//  - When the thing has been tidied away it sometimes wishes for it (wish kind `place`,
//    wishes.js); putting it back in the park is the wish fulfilled.
//
// The acts live here so that actor.js only needs a few hooks:
//   think()    → game.favourites.go(actor)             "shall I go to my thing?"
//   _behave()  → game.favourites.behave(actor, dt, P)  in the states `tofav` (walking there) and `fav` (the act)
// A thing is claimed by its user (`it.user`) and let go as soon as the dinosaur is doing
// something else, whatever the reason (a call, bedtime, a scene): see update().
//
// How to add one: notes/architecture.md, "Favourite things".
import * as THREE from '../three.js';
import { SPECIES } from './species.js';
import { stageForXp } from './growth.js';
import { DECOR_IDS, STARTER_DECOR } from '../world/decor.js';
import { makeItemMesh } from '../world/items.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const bump = (t, a, b) => (t < a || t > b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

/** Seconds between two visits of a dinosaur to its thing: something to watch, not a clockwork. */
const EVERY = [55, 85];
const WATER = 0x9fdcff;

/** The decoration this species loves (null while its model has not been built). */
export function favouriteOf(sp) {
  const id = SPECIES[sp]?.favourite;
  return id && DECOR_IDS.includes(id) && ACTS[id] ? id : null;
}

/** True the first time the act's clock passes `time` (for the one-off moments of an act). */
function once(F, key, time) {
  if (F.t < time || F.done[key]) return false;
  F.done[key] = true;
  return true;
}

/**
 * Where to stand to be IN or ON a thing: in its middle (a little back), turned three quarters
 * towards the child, so the act is seen from the side and the face stays in view.
 */
function standOn(a, it, F, back = 0) {
  const sx = a.pos.x <= it.pos.x ? 1 : -1;
  const f = new V3(sx, 0, 0.42).normalize();
  F.face = Math.atan2(f.x, f.z);
  return it.pos.clone().addScaledVector(f, -back);
}

/**
 * Where to stand BESIDE a thing, `dist` from its middle and looking at it: to its left or
 * right and a little behind it if there is room (the face turns towards the child), else
 * wherever the paddock allows.
 */
function standBeside(G, a, it, F, dist) {
  const c = it.pos, sx = a.pos.x <= c.x ? -1 : 1;
  const dirs = [[sx, -0.3], [-sx, -0.3], [sx, 0.3], [-sx, 0.3], [0, 1], [-c.x, -c.z]];
  let best = null;
  for (const [x, z] of dirs) {
    const d = new V3(x, 0, z);
    if (d.lengthSq() < 1e-4) continue;
    d.normalize();
    const p = c.clone().addScaledVector(d, dist), q = G.world.clamp(p.clone(), a.radius * 0.6);
    best ??= q;
    if (q.distanceTo(p) > 0.05) continue; // (that would be outside the paddock)
    if (G.decor.list.some((o) => o !== it && o.solid && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < o.solid + a.radius * 0.6)) continue;
    best = p; break;
  }
  F.face = Math.atan2(c.x - best.x, c.z - best.z);
  return best;
}

/**
 * The acts, by decoration id.
 *   spot(M, a, it, F)      where the dinosaur walks to (and F.face = the heading it takes there)
 *   act(M, a, F, dt, P)    every frame of the act; F.t = seconds since it stood ready; return true when it is over
 *   end(M, F)              optional: clean up (also runs when the act is cut short)
 *   leave                  true: it walks off afterwards (it stood in / on the thing)
 * a = the Actor, it = the decoration (decor.js list entry), P = the model's pose targets.
 */
const ACTS = {
  /** Spinosaurus: wades in, a fish jumps, snap – and eats it. */
  pond: {
    leave: true,
    spot: (M, a, it, F) => standOn(a, it, F, Math.min(0.45, a.reach * 0.22)),
    act(M, a, F, dt, P) {
      const G = M.game, it = F.it, t = F.t;
      const fx = Math.sin(F.face), fz = Math.cos(F.face);
      const water = (F.water ??= new V3(it.pos.x + fx * 0.3, 0.09, it.pos.z + fz * 0.3)); // where the fish is: just ahead, still in the pond
      P.tailWag = 0.6;
      if (once(F, 'wade', 0)) { M.splash(a.pos, 8); G.audio.sfx('plop'); G.fx.ripple(it.pos, 0xffffff, 2.2); }
      if (t < 2.2) { // peering into the water … something moves down there
        P.headDown = 0.34 * ramp(t, 0.3, 1.1); P.lookPitch += 0.2 * ramp(t, 0.3, 1.1); P.headTilt = 0.22 * Math.sin(t * 2.6) * ramp(t, 0.8, 1.4);
        if (once(F, 'r1', 1.0) || once(F, 'r2', 1.6)) { G.fx.ripple(water, 0xffffff, 0.9); G.audio.sfx('plop', { gain: 0.35 }); }
        return false;
      }
      if (once(F, 'leap', 2.2)) { // the fish jumps
        F.fish = makeItemMesh('fish');
        F.fishK = [0.5, 0.62, 0.78][a.stage];
        F.fish.scale.setScalar(F.fishK);
        G.scene.add(F.fish);
        M.splash(water, 9); G.fx.ripple(water, 0xffffff, 1.4); G.audio.sfx('plop'); G.audio.sfx('pop', { gain: 0.5, delay: 0.08 });
      }
      const fish = F.fish, mouth = a.mouthPos(M._v);
      if (t < 2.8) { // … in an arc, straight to the open mouth
        const k = ramp(t, 2.2, 2.8), e = k * k * (3 - 2 * k);
        fish.position.lerpVectors(water, mouth, e);
        fish.position.y += Math.sin(k * Math.PI) * (0.45 + mouth.y * 0.3);
        fish.rotation.set(0, F.face + Math.PI / 2, Math.sin(k * 14) * 0.5 + 0.6);
        a.lookTarget = fish.position; a.lookTime = 0.3;
        P.jaw = 0.95 * ramp(t, 2.25, 2.5); P.lookPitch -= 0.1; P.squash = -0.04; P.tailLift = 0.6; P.armWave = 0.5;
        return false;
      }
      if (once(F, 'snap', 2.8)) { G.audio.sfx('munch'); G.fx.stars(mouth.clone(), 3); a.say('happy'); }
      if (t < 4.0) { // got it! Head up, chew, gulp
        const bite = Math.floor((t - 2.8) / 0.38); // 0 1 2 3
        if (bite > (F.bites ?? 0) && bite <= 3) { F.bites = bite; G.audio.sfx('munch'); G.fx.crumbs(mouth.clone(), 0x8fd0f0, 4); }
        const out = a.model.dims.headLen * a.model.scale * 0.3; // held crosswise at the tip of the snout
        fish.position.set(mouth.x + Math.sin(a.heading) * out, mouth.y - 0.03, mouth.z + Math.cos(a.heading) * out);
        fish.rotation.set(0, a.heading, 0.25);
        fish.scale.setScalar(Math.max(0.001, F.fishK * (1 - (F.bites ?? 0) / 3)));
        P.lookPitch = -0.22; P.jaw = 0.12 + 0.3 * Math.abs(Math.sin((t - 2.8) * 9)); P.lidL = 0.6; P.tailWag = 1;
        return false;
      }
      if (once(F, 'yum', 4.0)) {
        M.drop(F, 'fish');
        a.data.needs.food = Math.min(1, a.data.needs.food + 0.15);
        G.fx.hearts(a.bubbleAnchor(), 2);
        a.play(Math.random() < 0.5 ? 'burp' : 'giggle', true);
      }
      return t > 4.3;
    },
    end(M, F) { M.drop(F, 'fish'); },
  },
};

/** The decorations that are somebody's favourite thing (they are earned by growing up, not found in gift boxes). */
export const FAVOURITE_IDS = Object.keys(ACTS);

export class Favourites {
  constructor(game) {
    this.game = game;
    this.acts = []; // the visits going on: { actor, it, def, t, done, face, … }
    this.nextAt = 0; // game time before which no forgotten favourite is handed out (one at a time, with a pause)
    this._v = new V3();
  }

  /** This dinosaur's favourite thing in the park, if one is free: the nearest. */
  thing(actor) {
    const id = favouriteOf(actor.data.sp);
    if (!id) return null;
    let best = null, bd = 1e9;
    for (const it of this.game.decor.list) {
      if (it.id !== id || it.held || it.pop < 0.9 || (it.user && it.user !== actor)) continue;
      const d = actor.distTo(it.pos);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  /**
   * Asked by Actor.think(): go to the favourite thing now? Not too often (about once a minute
   * at most), never while it wishes for something, is sore, or the park is not in play.
   */
  go(actor) {
    const G = this.game;
    if ((actor.cool.fav ?? 1) > 0 || G.night || G.mode === 'reward' || G.growShow || G.wishes.of(actor) || actor.data.ouch || actor.script || actor.growing) return false;
    const it = this.thing(actor);
    if (!it) return false;
    if (!actor.favNow && Math.random() < 0.35) { actor.cool.fav = rand(5, 12); return false; } // not this minute
    actor.favNow = false;
    actor.cool.fav = rand(...EVERY);
    const def = ACTS[it.id];
    const F = { actor, it, def, t: 0, done: {}, face: actor.heading, ready: false };
    const p = def.spot(this, actor, it, F);
    F.spot = p;
    it.user = actor; actor.fav = F;
    this.acts.push(F);
    actor.lookTarget = it.pos; actor.lookTime = 4;
    if (Math.random() < 0.6) actor.say('chirp');
    actor.goTo(p, { arrive: 0.14, state: 'tofav', then: () => {
      if (actor.fav !== F) { actor.setState('idle'); actor.idleFor = 0.5; return; }
      actor.setState('fav');
      actor.faceTo = F.face;
    } });
    return true;
  }

  /** Called by Actor._behave() every frame of the states `tofav` and `fav`. */
  behave(a, dt, P) {
    const G = this.game, F = a.fav;
    if (!F || G.night || a.stateT > (a.state === 'fav' ? 30 : 16)) { a.stop(); a.setState('idle'); a.idleFor = 0.4; return; }
    if (a.state === 'tofav') { P.tailWag = 0.8; return; }
    // stay put (friends may nudge) and wait until it has turned the right way
    a.pos.x += (F.spot.x - a.pos.x) * Math.min(1, dt * 5); a.pos.z += (F.spot.z - a.pos.z) * Math.min(1, dt * 5);
    if (!F.ready) { if (a.faceTo != null && a.stateT < 2.5) { F.def.wait?.(this, a, F, dt, P); return; } F.ready = true; a.faceTo = null; }
    const over = F.def.act(this, a, F, dt, P);
    F.t += dt;
    if (!over) return;
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.25);
    const leave = F.def.leave;
    this._end(F);
    if (leave) a.goTo(a._freeSpot(), { then: () => { a.setState('idle'); a.idleFor = rand(1, 2.5); } }); // out of the water / off the rock (after its little cheer)
    else { a.setState('idle'); a.idleFor = rand(1.5, 2.5); }
  }

  /** A decoration was put into the park (Decor.add). Somebody's favourite: the wish for it is done, and it comes to use it soon. */
  placed(it) {
    const G = this.game;
    for (const a of G.actors) {
      if (a.removed || favouriteOf(a.data.sp) !== it.id) continue;
      if (G.wishes.did(a, 'place', it.id)) G._tip('place');
      a.cool.fav = 0; a.favNow = true;
      if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(1.4, 2.2));
    }
    this.nextAt = G.time + 40;
  }

  update(dt) {
    const G = this.game;
    for (const a of G.actors) if (a.cool.fav === undefined) a.cool.fav = rand(8, 30); // (not all at once when the game opens)
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const F = this.acts[i], a = F.actor;
      const at = a.state === 'tofav' || a.state === 'fav';
      const gone = !G.decor.list.includes(F.it) || F.it.held; // the child picked the thing up, or tidied it away
      if (!a.removed && a.fav === F && at && !gone) continue;
      this._end(F);
      if (gone && at && !a.removed) { a.stop(); a.setState('idle'); a.idleFor = 1.6; a.play('peek'); }
    }
    void dt;
  }

  _end(F) {
    const i = this.acts.indexOf(F);
    if (i >= 0) this.acts.splice(i, 1);
    F.def.end?.(this, F);
    if (F.it.user === F.actor) F.it.user = null;
    if (F.actor.fav === F) F.actor.fav = null;
  }

  // ------------------------------------------------------- little helpers for the acts
  /** Take a prop of an act (F[key], a mesh in the scene) away. Geometry and material are shared: nothing to dispose. */
  drop(F, key) { if (F[key]) { this.game.scene.remove(F[key]); F[key] = null; } }

  splash(pos, n = 8, color = WATER) {
    this.game.fx.burst('crumb', this._v.set(pos.x, 0.15, pos.z), n, { speed: 1.3, up: 2.4, gravity: -8, life: 0.6, size: 0.11, color });
  }

  // ------------------------------------------------------------ earning the thing
  /** Grown-ups whose species' favourite thing is not in the toy box yet: [{ id, data }]. */
  owed() {
    const S = this.game.save, out = [];
    for (const d of S.dinos) {
      const id = favouriteOf(d.sp);
      if (!id || stageForXp(d.xp ?? 0) < 2 || STARTER_DECOR.includes(id) || S.unlocked.includes(id) || out.some((o) => o.id === id)) continue;
      out.push({ id, data: d });
    }
    return out;
  }

  /** The favourite thing inside a waiting present (null: an ordinary gift box). */
  boxed(pending) {
    const id = pending?.kind === 'gift' ? pending.id : null;
    return id && FAVOURITE_IDS.includes(id) && DECOR_IDS.includes(id) && !this.game.save.unlocked.includes(id) ? id : null;
  }

  /**
   * Called from Game._checkMeter() when no present stands in the park: is a favourite thing
   * owed? Then a big present lands beside its dinosaur (no stars involved) and this returns true.
   * The one that has just grown up gets its present at once; a nest of eggs that is due goes
   * before the others; and grown-ups from before this existed (an old park) get theirs one at
   * a time, with a pause after each, so every thing has its moment.
   */
  pay() {
    const G = this.game, owed = this.owed();
    if (!owed.length) return false;
    const proud = G.growProud && !G.growProud.removed ? G.growProud : null;
    let due = proud ? owed.find((o) => o.data === proud.data) : null;
    if (!due) {
      if (G._eggDue() || G.time < this.nextAt) return false;
      due = owed[0];
    }
    const a = G.actors.find((x) => x.data === due.data && !x.removed) ?? null;
    if (a === proud) G.growProud = null;
    const pending = G.save.pending = { kind: 'gift', sp: [], id: due.id };
    G.persist();
    G.world.resetZoom(); // a present is a big moment: everybody should see where it lands
    const pos = a ? G.items.clearSpot(G._inFrontOf(a, 1.5), 1, 1) : G._presentSpot();
    G.audio.sfx('gift');
    for (const o of G.actors) if (!o.busy && !o.asleep) { o.lookTarget = pos; o.lookTime = 5; if (o === a) o.facePoint(pos); }
    G._landPresent(pending, false, pos);
    return true;
  }
}

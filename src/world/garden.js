// The garden: now and then a flower bed (a `flowerbed` decoration, or the row of flowers that
// grew where the shovel put the poop) hangs its heads: it is thirsty (issue #10).
//
//  - The picture is the plant itself: the stems lean, the heads hang, the colours fade.
//  - While something droops the bar shows a WATERING CAN (and an open tray has it in front).
//    Take it (it hovers in the hand, like food), touch the thirsty flowers: the can flies there
//    and pours, they stand up and bloom, butterflies, a star. A touch somewhere else sprinkles
//    a little water there and the pointing hand shows where the thirsty ones are: no "wrong".
//  - Nobody waters: after a while a rain shower comes over and does it (world/weather.js), no star.
//
// A thirsty bed is one of the things asked (Wishes.asked): it only starts while fewer than the
// most are asked, never at night, and not in a brand-new game. Nothing is saved: a reload, or
// the night, and the flowers are fine again.
import * as THREE from '../three.js';
import { makeItemMesh } from './items.js';
import { t } from '../engine/i18n.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
/** Seconds a bed waits for the can before the rain comes (with ?care=N shorter). */
export const THIRST_TIME = 90;
/** Seconds of play between two thirsty spells. */
const EVERY = [240, 420];

export class Garden {
  constructor(game) {
    this.game = game;
    this.thirsty = null; // { kind: 'bed', it } | { kind: 'row' }, plus age
    this.dryT = rand(100, 200) / this.K;
    this.pour = null; // the can on its way: { T, mesh, t, phase, from, to }
    this.waterings = 0; // by the child (tests)
    this.pointT = 0;
  }

  get K() { return Math.min(this.game.careK ?? 1, 6); }
  /** One of the things asked right now (Wishes.asked). */
  get asked() { return this.thirsty ? 1 : 0; }

  /** What can be thirsty: every flower bed in the park, and the flower row once it has a few flowers. */
  targets() {
    const G = this.game, cam = G.camera;
    // (only a bed he can see: one on the rim of the park can be half off the screen – review)
    const seen = (p) => { _v.copy(p).setY(0.3).project(cam); return Math.abs(_v.x) < 0.85 && Math.abs(_v.y) < 0.85 && _v.z < 1; };
    const out = G.decor.list.filter((d) => d.id === 'flowerbed' && !d.held && d.pop > 0.9 && seen(d.pos)).map((it) => ({ kind: 'bed', it }));
    if (G.items.flowers.length >= 3) out.push({ kind: 'row' });
    return out;
  }

  /** The middle of a target on the ground (near: for the row, the flower nearest that point). */
  spot(T, near = null, out = new V3()) {
    if (T.kind === 'bed') return out.copy(T.it.pos);
    const fl = this.game.items.flowers;
    if (!fl.length) return out.set(0, 0, -this.game.world.bounds.rz * 0.85);
    if (near) return out.copy(fl.reduce((b, f) => (f.m.position.distanceTo(near) < b.m.position.distanceTo(near) ? f : b)).m.position).setY(0);
    out.set(0, 0, 0);
    for (const f of fl) out.add(f.m.position);
    return out.multiplyScalar(1 / fl.length).setY(0);
  }

  _droop(T, v) {
    if (T.kind === 'bed') T.it.obj.userData.droop = v;
    else this.game.items.droop = v;
  }

  _canStart() {
    const G = this.game;
    return G.started && G.mode === 'play' && !G.night && !G.rewards.active && !G.growShow && (G.save.wishes ?? 0) >= 4
      && !G.weather?.shower && (G.wishes.off || G.wishes.asked < G.wishes.max);
  }

  /** This bed (or the row) gets thirsty. Returns false when nothing can. */
  wilt(T = null) {
    const G = this.game;
    if (this.thirsty) return false;
    T ??= ((l) => l[Math.floor(Math.random() * l.length)])(this.targets());
    if (!T) return false;
    this.thirsty = { ...T, age: 0 };
    this._droop(T, 1);
    G.audio.sfx('wobble');
    G.fx.burst('crumb', this.spot(T).setY(0.3), 5, { speed: 0.5, up: 0.6, gravity: -3, life: 1, size: 0.1, colors: [0xb59a6a, 0x8a6238] }); // a falling petal or two
    this.pointT = 6;
    G.hud.refreshWater();
    return true;
  }

  /** Water at last: they stand up and bloom. byChild: with the can (a star), else the rain. */
  water(byChild = false) {
    const G = this.game, T = this.thirsty;
    if (!T) return false;
    this.thirsty = null;
    this._droop(T, 0);
    const p = this.spot(T);
    if (T.kind === 'bed') T.it.obj.userData.bloom = 1;
    else G.items.flowers.forEach((f, i) => { f.bloom = 1 + i * 0.05; });
    G.fx.sparkle(p.clone().setY(0.6), byChild ? 10 : 6, 0.4);
    if (!G.night) G.fx.butterflies(p.clone().setY(0.7), byChild ? 4 : 2);
    if (byChild) {
      G.audio.sfx('heal');
      G.giveStar(p.clone().setY(0.9));
      G._tip('water');
      this.waterings++;
      for (const a of G.actors) if (!a.busy && !a.asleep && !a.removed && a.distTo(p) < 6) { a.lookTarget = p.clone().setY(0.5); a.lookTime = 2.5; }
    }
    if (G.held?.id === 'can') G._clearHeld(); // (the rain did it while the can was in the hand: nothing left to water)
    this.dryT = rand(...EVERY) / this.K;
    G.hud.refreshWater();
    return true;
  }

  /** The rain came (world/weather.js). */
  rained() { this.water(false); }

  update(dt) {
    const G = this.game, T = this.thirsty;
    if (T?.kind === 'bed' && !G.decor.list.includes(T.it)) { this.thirsty = null; G.hud.refreshWater(); } // (tidied away: nothing to water; carried about, it is still thirsty where it lands)
    else if (T?.kind === 'row' && G.items.flowers.length < 3) { this._droop(T, 0); this.thirsty = null; G.hud.refreshWater(); }
    if (this.thirsty && G.night) this.water(false); // a night's dew: in the morning they are fine
    if (this.thirsty) {
      const S = this.thirsty;
      if (G.mode === 'play') S.age += dt * this.K;
      // nobody came with the can: the rain does it
      if (S.age > THIRST_TIME && !this.pour && !G.weather?.shower) G.weather?.start('thirst');
      // the first times, the hand shows the can (or, with the can in the hand, the flowers)
      this.pointT -= dt;
      if (this.pointT < 0 && G.mode === 'play' && (G.save.tips.water ?? 0) < 2) {
        this.pointT = 8;
        if (G.held?.id === 'can') this._point(S); else G.hud.pointAtCat('water');
      }
    } else if (!this.pour) {
      if (this._canStart()) { this.dryT -= dt * this.K; if (this.dryT <= 0) { if (!this.wilt()) this.dryT = 30 / this.K; } }
    }
    this._pourStep(dt);
  }

  /** The pointing hand on the thirsty flowers. */
  _point(T) {
    const G = this.game, p = this.spot(T).setY(0.45).project(G.camera);
    G.hud.pointAt((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, 2.4);
  }

  /** The can was taken (Game.holdCan): "who is thirsty?" the first times. */
  took() {
    const G = this.game;
    if ((G.save.tips.water ?? 0) < 3) G.speech.say(t('who_thirsty'));
    if (this.thirsty && (G.save.tips.water ?? 0) < 4) this._point(this.thirsty);
  }

  /**
   * A touch while the can is in the hand. On (or near) the thirsty flowers: the can flies there
   * and pours. Anywhere else: a sprinkle of water on that spot (a dinosaur giggles), and the hand
   * shows where the thirsty ones are. Returns true when the can went to the flowers.
   */
  /** Is this touch on (or near) the thirsty flowers? */
  hits(ray) {
    const G = this.game, T = this.thirsty, g = G._ground(ray, false);
    if (!T || this.pour) return false;
    if (T.kind === 'bed') return G.decor.pick(ray) === T.it || (!!g && g.distanceTo(T.it.pos) < 1.6) || ray.distanceToPoint(_v.copy(T.it.pos).setY(0.4)) < 0.9;
    return !!g && G.items.flowers.some((f) => _v.copy(f.m.position).setY(0).distanceTo(g) < 1.3);
  }

  pourAt(ray) {
    const G = this.game, T = this.thirsty, g = G._ground(ray, false);
    if (this.hits(ray)) {
      G._clearHeld();
      const cam = G.camera, mesh = makeItemMesh('can');
      mesh.castShadow = false;
      const to = this.spot(T, g);
      const from = cam.position.clone().add(_v.set(0.4, -1.1, -2.2).applyQuaternion(cam.quaternion));
      mesh.position.copy(from); mesh.scale.setScalar(0.01);
      G.scene.add(mesh);
      this.pour = { T, mesh, t: 0, phase: 'fly', from, to: to.clone().add(_v.set(-0.62, 0.95, 0.15)), at: to, dropT: 0 };
      G.audio.sfx('whoosh');
      return true;
    }
    const a = G._pickActor(ray);
    if (a && !a.asleep && !a.frozen && !a.removed) { G.fx.drops(a.bubbleAnchor(), 9, { up: 1.2, speed: 1 }); if (!a.busy) { a.play('shiver', true); a.play('giggle'); } a.say('giggle'); }
    else if (g) { G.fx.drops(g.clone().setY(0.35), 7, { up: 1.2, speed: 0.9 }); G.fx.ripple(g, 0x9fdcff, 0.9); }
    G.audio.sfx('pour', { gain: 0.5 });
    if (T) this._point(T);
    else G._clearHeld(); // (it rained in the meantime: nothing left to water)
    // a miss keeps the can a moment longer – but after three misses it goes back (review: a mashing child kept it for ever)
    if (G.held) { G.held.misses = (G.held.misses ?? 0) + 1; if (G.held.misses >= 3) G._clearHeld(); else G.held.t = 0; }
    return false;
  }

  _pourStep(dt) {
    const P = this.pour, G = this.game;
    if (!P) return;
    P.t += dt;
    const m = P.mesh;
    if (P.phase === 'fly') {
      const u = Math.min(1, P.t / 0.7), e = u * u * (3 - 2 * u);
      m.position.lerpVectors(P.from, P.to, e); m.position.y += Math.sin(Math.PI * u) * 0.6;
      m.scale.setScalar(0.85 * Math.min(1, 0.15 + u));
      m.rotation.set(0, 0.25, 0);
      if (u >= 1) { P.phase = 'pour'; P.t = 0; G.audio.sfx('pour'); }
    } else if (P.phase === 'pour') { // tip it: the water comes out of the sprinkler head
      m.rotation.z = -0.75 * Math.min(1, P.t * 4);
      P.dropT -= dt;
      if (P.dropT < 0 && P.t > 0.2) {
        P.dropT = 0.07;
        m.updateMatrixWorld();
        const spout = m.localToWorld(_w.set(0.64, 0.44, 0));
        G.fx.drops(spout, 3, { speed: 0.35, up: -0.4, gravity: -7, life: 0.55 });
      }
      if (P.t > 0.7 && !P.splashed) { P.splashed = true; G.fx.ripple(P.at, 0x9fdcff, 1.3); }
      if (P.t > 1.4) { P.phase = 'away'; P.t = 0; if (P.T && this.thirsty && (P.T.kind === this.thirsty.kind) && (P.T.it === this.thirsty.it)) this.water(true); }
    } else {
      m.rotation.z *= Math.exp(-dt * 8);
      m.position.y += dt * 1.2;
      m.scale.setScalar(Math.max(0.01, 0.85 * (1 - P.t / 0.45)));
      if (P.t > 0.45) { G.scene.remove(m); this.pour = null; }
    }
  }

  /** Everything back to normal at once (tests, a new park). */
  clear() {
    if (this.thirsty) this._droop(this.thirsty, 0);
    this.thirsty = null;
    if (this.pour) { this.game.scene.remove(this.pour.mesh); this.pour = null; }
    this.game.hud.refreshWater();
  }
}

const _v = new V3(), _w = new V3();

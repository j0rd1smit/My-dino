// Visit: a close-up with one dinosaur. The camera comes right up to it and
// everything a finger does is for this one animal: stroke its head (it purrs),
// rub its tummy (it flops down and wriggles), tap it (tricks), or hand it
// food straight to the mouth. A dinosaur with a small ouch gets its plaster or
// its spoon of syrup here. Nothing can go wrong and it ends by itself.
import * as THREE from '../three.js';
import { makeItemMesh, FOODS } from '../world/items.js';
import { CARE_ITEMS, soreQuat } from '../dino/care.js';

const V3 = THREE.Vector3;
/** Tap reactions by where the finger landed (hit sphere index: 0 hips, 1 chest, 2 head). */
const HEAD = ['nuzzle', 'giggle', 'achoo', 'roar', 'wave'];
const BODY = ['giggle', 'hop', 'spin', 'cheer'];

export class Visit {
  constructor(game) {
    this.game = game;
    this.actor = null;
    this.food = null; // { type, mesh, liked, phase, t, bites, size }
    this.cure = null; // { kind, mesh, right, phase, t, size }: a plaster or a spoon on its way
    this.rubT = 0; this.rubAcc = 0; this.rubPart = -1; this.heartT = 0;
    this.tapI = 0;
    this.lookT = 0;
  }

  get active() { return !!this.actor; }

  /** Start (or move on to) a visit with this dinosaur. */
  open(actor) {
    const G = this.game;
    if (this.actor && this.actor !== actor) this._release(this.actor);
    this.actor = actor;
    this.rubT = 0; this.rubAcc = 0; this.rubPart = -1;
    actor.stop(); actor.setState('idle'); actor.idleFor = 1.5;
    if (actor.emote) { actor.emote.end?.(actor); actor.emote = null; }
    actor.emoteQueue.length = 0;
    actor.frozen = true;
    actor.poseHook = (P, dt) => this._pose(P, dt);
    G.select(actor, true);
    G.ringT = 0;
    this.frame();
    actor.lookTarget = G.camera.position; actor.lookTime = 1e9;
    G.makeRoom(actor, 6);
    if (actor.data.ouch) { actor._ask(); this.lookT = 5; } // "look, it hurts here"
    else actor.play('wave', true); // hello!
  }

  /** Point the camera (also after the screen turned). */
  frame() { if (this.actor) this.game._closeUp(this.actor, 0.55, 0.86, 0.2); }

  _release(a) {
    a.frozen = false; a.poseHook = null; a.lookTime = 1;
    a.setState('idle'); a.idleFor = 1.2;
    a.askT = Math.max(a.askT, 4);
    this._dropFood(false);
    this._dropCure(false);
  }

  close() {
    if (!this.actor) return;
    this._release(this.actor);
    this.actor = null;
  }

  // ------------------------------------------------------------ fingers
  /** A tap on the visited dinosaur. */
  tap(part) {
    const a = this.actor, G = this.game;
    if (!a || this.food?.phase === 'bite' || this.cure) return;
    if (a.emote && a.emoteT < 0.3) return; // let a reaction begin before the next one
    if (a.data.ouch) { // no tricks today: a touch is a comfort
      a.play('nuzzle', true);
      a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
      return;
    }
    const list = part === 2 ? HEAD : BODY;
    a.play(list[this.tapI++ % list.length], true);
    G.fx.stars(a.centre(), 3);
    G.audio.sfx('pop', { gain: 0.5 });
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
    a.reward('tap', 1, 60);
  }

  /** A finger is rubbing the dinosaur (every frame while it does). */
  rubbing(part, dt) {
    const a = this.actor, G = this.game;
    if (!a || this.food || this.cure) return;
    const belly = part !== 2 && !a.data.ouch; // a sore dinosaur is stroked, not tickled
    if (a.data.ouch) part = 2;
    if (this.rubT <= 0 || (this.rubPart !== 2) !== belly) {
      if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
      a.say(belly ? 'giggle' : 'purr');
      this.heartT = 0.2;
    }
    this.rubT = 0.45; this.rubPart = part;
    this.rubAcc += dt; this.heartT -= dt;
    const N = a.data.needs;
    N.love = Math.min(1, N.love + dt * 0.22);
    if (belly) N.fun = Math.min(1, N.fun + dt * 0.08);
    if (this.heartT < 0) {
      this.heartT = 0.5;
      G.fx.hearts(a.bubbleAnchor(), 1);
      if (Math.random() < 0.6) a.say(belly ? 'giggle' : 'purr');
    }
    if (this.rubAcc > 1.4) { this.rubAcc = -1.5; if (!G.wishes.did(a, 'cuddle')) a.reward('pet', 1, 50); }
  }

  /** Hand this food straight to the mouth. */
  feed(type) {
    const a = this.actor, G = this.game;
    if (!a || !FOODS[type] || this.cure) return;
    if (this.food) { if (this.food.phase !== 'fly') return; this._dropFood(false); }
    this.rubT = 0;
    const mesh = makeItemMesh(type);
    const cam = G.camera;
    // it comes up from the child's side of the screen, as if from the hand
    mesh.position.copy(cam.position).add(_v.set(0, -1.1, -1.6).applyQuaternion(cam.quaternion));
    mesh.scale.setScalar(0.01);
    G.scene.add(mesh);
    this.food = { type, mesh, liked: a.spec.likes.includes(type), phase: 'fly', t: 0, bites: 0, size: Math.min(0.8, Math.max(0.24, a.model.dims.headLen * a.model.scale * 0.85)) };
    G.audio.sfx('whoosh');
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
  }

  /** A plaster for a bump, a spoon of syrup for the sniffles: straight from the child's hand. */
  treat(kind) {
    const a = this.actor, G = this.game;
    if (!a || !CARE_ITEMS.includes(kind) || this.food) return;
    if (this.cure) { if (this.cure.phase === 'sip') return; this._dropCure(false); } // changed its mind: the other thing, then
    this.rubT = 0;
    const mesh = makeItemMesh(kind === 'medicine' ? 'spoon' : 'plaster');
    mesh.castShadow = false;
    const cam = G.camera;
    mesh.position.copy(cam.position).add(_v.set(0, -1.1, -1.6).applyQuaternion(cam.quaternion));
    mesh.scale.setScalar(0.01);
    G.scene.add(mesh);
    const head = a.model.dims.headLen * a.model.scale;
    this.cure = { kind, mesh, right: a.needsCare === kind, phase: 'fly', t: 0, size: Math.min(0.8, Math.max(0.22, head * (kind === 'medicine' ? 0.8 : 0.6))) };
    G.audio.sfx('whoosh');
    G.fx.clearBubble(a);
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
  }

  _dropCure(puff = true) {
    const c = this.cure;
    if (!c) return;
    if (puff) this.game.fx.puff(c.mesh.position, 4, 0xffffff, 0.5);
    this.game.scene.remove(c.mesh);
    this.cure = null;
  }

  /** The right thing arrived: all better, with a little party. */
  _healed() {
    const a = this.actor, G = this.game;
    this._dropCure(false);
    const cold = a.data.ouch === 'cold';
    a.heal(true);
    G.audio.sfx('heal');
    G.fx.hearts(a.bubbleAnchor(), 4);
    G.fx.stars(a.centre(), 5);
    if (cold) { a.play('shiver', true); a.play('cheer'); } // "brr, that tastes funny!"
    else a.play('cheer', true);
    a.play('nuzzle');
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.3);
    a.reward('heal', 3, 0);
    this.lookT = 6;
    G.hud.refreshTray();
  }

  _dropFood(puff = true) {
    const f = this.food;
    if (!f) return;
    if (puff) this.game.fx.puff(f.mesh.position, 4, 0xffffff, 0.5);
    this.game.scene.remove(f.mesh);
    this.food = null;
  }

  // -------------------------------------------------------------- per frame
  /** Called from inside the actor's update: the pose of a dinosaur that is being visited. */
  _pose(P, dt) {
    const a = this.actor, t = this.game.time;
    if (!a) return;
    P.tailWag = 0.45;
    if (this.rubT > 0) {
      if (this.rubPart === 2) { // stroking the head: eyes close, leans into the hand
        P.lidU = 0.6; P.lidL = 0.85; P.tailWag = 1; P.headTilt = 0.24 * Math.sin(t * 3); P.lookPitch = 0.12; P.wiggle = 0.2;
      } else { // tummy rub: flop down and wriggle
        P.sit = 1; P.wiggle = 1; P.bodyRoll = 0.2 * Math.sin(t * 5.5); P.headTilt = 0.28 * Math.sin(t * 4 + 1);
        P.jaw = 0.38 + 0.2 * Math.sin(t * 30); P.lidU = 0.3; P.lidL = 0.9; P.tailWag = 1; P.armWave = 1; P.lookPitch = -0.18;
      }
    }
    const f = this.food;
    if (f) {
      if (f.phase === 'fly') { if (f.liked) P.jaw = 0.45; P.tailWag = 1; }
      else if (f.phase === 'bite') { P.jaw = 0.5 + 0.5 * Math.sin(f.t * 14); P.lookPitch = 0.1; P.tailWag = 1; P.lidL = 0.5; }
    }
    const c = this.cure;
    if (c) { // holding still for the doctor
      if (c.kind === 'medicine' && c.right) { P.jaw = c.phase === 'sip' ? 0.25 : 0.6; if (c.phase === 'sip') { P.lidU = 0.8; P.lookPitch = -0.12; } }
      else if (c.right) { P.lidU = 0.5; P.lookPitch = 0.14; }
    }
    void dt;
  }

  /** The plaster / spoon on its way from the hand. */
  _cure(dt) {
    const c = this.cure, a = this.actor, G = this.game;
    if (!c) return;
    c.t += dt;
    const plaster = c.kind === 'plaster';
    const to = plaster ? a.sorePos(_w) : a.mouthPos(_w);
    if (!plaster) to.y -= 0.03 * a.model.scale;
    if (c.phase === 'fly') {
      c.mesh.position.lerp(to, Math.min(1, dt * 6));
      c.mesh.scale.setScalar(c.size * Math.min(1, c.t * 4));
      if (plaster) { // turn to lie flat on the snout as it lands
        c.mesh.quaternion.slerp(soreQuat(a.model, _q), Math.min(1, dt * 5));
      } else c.mesh.rotation.y = Math.atan2(to.x - c.mesh.position.x, to.z - c.mesh.position.z) - Math.PI / 2; // bowl first
      if (c.t > 0.6) {
        c.t = 0;
        if (!c.right) { c.phase = 'no'; a.play('shakeNo', true); const need = a.needsCare; if (need) G.fx.bubble(a, G.icon(need), 3); }
        else if (plaster) this._healed();
        else { c.phase = 'sip'; G.audio.sfx('munch', { gain: 0.6 }); }
      }
    } else if (c.phase === 'sip') {
      c.mesh.position.lerp(to, Math.min(1, dt * 12));
      c.mesh.rotation.z = -0.5 * Math.min(1, c.t * 3); // tip it in
      if (c.t > 0.85) this._healed();
    } else if (c.phase === 'no') { // not what it needs: it stays in the hand for a moment, then goes away
      c.mesh.position.lerp(_v2.copy(to).add(_v.set(0, -0.3, 0.1)), Math.min(1, dt * 4));
      if (c.t > 1.5) this._dropCure(true);
    }
  }

  update(dt) {
    const a = this.actor, G = this.game;
    if (!a) return;
    if (a.removed) { this.actor = null; this._dropFood(false); this._dropCure(false); return; }
    if (this.rubT > 0) {
      this.rubT -= dt;
      if (this.rubT <= 0) { a.play('giggle'); this.rubAcc = Math.min(this.rubAcc, 0); }
    }
    // now and then a curious look, so the dinosaur never stands like a statue
    this.lookT -= dt;
    if (this.lookT < 0) {
      this.lookT = 4 + Math.random() * 4;
      if (!a.emote && this.rubT <= 0 && !this.food && !this.cure) { if (a.data.ouch) a._ask(); else a.play(Math.random() < 0.5 ? 'peek' : 'sniff'); }
    }
    this._cure(dt);

    const f = this.food;
    if (!f) return;
    f.t += dt;
    const mouth = a.mouthPos(_v);
    mouth.y -= 0.06 * a.model.scale;
    if (f.phase === 'fly') {
      f.mesh.position.lerp(mouth, Math.min(1, dt * 7));
      f.mesh.scale.setScalar(f.size * Math.min(1, f.t * 4));
      f.mesh.rotation.y += dt * 2;
      if (f.t > 0.55) {
        f.t = 0;
        if (f.liked) { f.phase = 'bite'; f.biteT = 0.25; }
        else { f.phase = 'no'; a.play('sniff', true); a.play('shakeNo'); G.wishes.reveal(a); const w = G.wishes.of(a); G.fx.bubble(a, w?.kind === 'food' ? w.icon : G.icon(a.spec.likes[0]), 3); }
      }
    } else if (f.phase === 'bite') {
      f.mesh.position.lerp(mouth, Math.min(1, dt * 12));
      f.biteT -= dt;
      if (f.biteT < 0) {
        f.biteT = 0.5; f.bites++;
        G.audio.sfx('munch');
        G.fx.crumbs(f.mesh.position, FOODS[f.type].crumb, 5);
        f.size *= 0.7;
        if (f.bites >= 3) {
          const N = a.data.needs, wasFull = N.food > 0.9;
          N.food = Math.min(1, N.food + 0.45);
          this._dropFood(false);
          G.fx.hearts(a.bubbleAnchor(), 3);
          a.play(wasFull || Math.random() < 0.3 ? 'burp' : 'giggle', true);
          if (!G.wishes.did(a, 'food') && !wasFull) a.reward('feed', 1, 45); // by hand is always "for you"
          return;
        }
      }
      f.mesh.scale.setScalar(f.size);
    } else if (f.phase === 'no') { // not its food: it stays in the hand for a moment, then goes away
      f.mesh.position.lerp(_w.copy(mouth).add(_v2.set(0, -0.25, 0)), Math.min(1, dt * 4));
      if (f.t > 1.6) this._dropFood(true);
    }
  }
}

const _v = new V3(), _w = new V3(), _v2 = new V3(), _q = new THREE.Quaternion();

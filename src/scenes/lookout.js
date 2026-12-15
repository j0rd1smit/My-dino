// Lookout: the binoculars. The picture narrows to what a pair of field glasses
// shows from where the child stands; a finger slides the view about, two
// fingers (or the wheel) zoom. Whatever rests in the middle of the glass for a
// moment is "found": its name is spoken, it sparkles, a star flies off – a
// dinosaur that is being watched waves back. The finding is the child's: the
// glass only helps by holding on to something once it HAS been found (it may
// walk or fly on). Hands off for a good while and the view drifts, very
// slowly, towards the next thing – a nudge, not a tour (mode `look`).
import * as THREE from '../three.js';
import { t } from '../engine/i18n.js';

const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const FOV_MIN = 5, FOV_MAX = 24, FOV_START = 13;
/**
 * Owner play-test, December 2026: "the auto find finds everything within 10 s … it should
 * move very, very slowly to the next item, otherwise he won't feel in control."
 */
const FIND_TIME = 0.6;   // seconds in the middle of the glass before something counts as found
const DRIFT_AFTER = 10;  // seconds with no finger before the view starts to drift
const DRIFT_SPEED = 0.014; // radians per second (under one degree): crossing the park takes well over a minute
const DRIFT_STAY = 7;    // seconds the drifting view rests on what it has reached

export class Lookout {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.idle = 0;
    this.aim = null; this.aimT = 0; // what is in the middle of the glass, and for how long
    this.said = new Map(); // id → game time its name was last said
    this.paid = new Map(); // id → game time it last earned a star
    this.toured = new Set(); // what the wandering view has already shown this time
    this.told = new Set(); // sights whose little fact was already told this session
  }

  open() {
    const W = this.game.world;
    const d = _v.copy(W.camLook).sub(W.camBase);
    // (the field of view is the upright one: an upright phone needs more of it to show the same width)
    W.binoc = { yaw: 0, pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), fov: clamp(FOV_START / Math.min(1, this.game.camera.aspect), FOV_MIN, FOV_MAX) };
    this.on = true; this.idle = 0; this.aim = null; this.aimT = 0;
    this.toured.clear();
  }

  close() {
    this.game.world.binoc = null;
    this.on = false;
  }

  /** A finger slid this many pixels: the picture goes along with it. */
  drag(dx, dy) {
    const B = this.game.world.binoc;
    if (!B || (!dx && !dy)) return;
    const k = (B.fov * Math.PI) / 180 / Math.max(200, this.game.canvas.clientHeight);
    B.yaw = clamp(B.yaw - dx * k, -1.3, 1.3);
    B.pitch = clamp(B.pitch + dy * k, -0.7, 0.8);
    this.idle = 0;
  }

  /** f > 1 comes closer. */
  zoom(f) {
    const B = this.game.world.binoc;
    if (!B || !(f > 0)) return;
    B.fov = clamp(B.fov / f, FOV_MIN, FOV_MAX);
    this.idle = 0;
  }

  /** Everything that can be found: the far sights and every dinosaur in the park. */
  _targets() {
    const G = this.game, out = [];
    for (const s of G.sights.all()) if (s.id !== 'pteranodon' || G.sights.flyer.visible) out.push(s);
    for (const a of G.actors) if (!a.removed) out.push({ id: 'dino:' + a.id, actor: a, pos: a.centre(new V3()), r: Math.max(0.5, a.radius * 1.3) });
    return out;
  }

  update(dt) {
    const G = this.game, W = G.world, B = W.binoc;
    if (!this.on || !B) return;
    this.idle += dt;
    const cam = G.camera;
    cam.getWorldDirection(_d);
    const fov = (B.fov * Math.PI) / 180;
    const targets = this._targets();
    let best = null, bk = 1;
    for (const s of targets) {
      _v.copy(s.pos).sub(cam.position);
      const dist = _v.length();
      s.ang = _v.angleTo(_d);
      s.dist = dist;
      const tol = Math.max(fov * 0.2, Math.atan2(s.r, dist) * 0.9);
      if (s.ang < tol && s.ang / tol < bk) { best = s; bk = s.ang / tol; }
    }
    if (best && this.aim === best.id) this.aimT += dt; else { this.aim = best?.id ?? null; this.aimT = 0; }
    if (best && this.aimT > FIND_TIME) this._found(best);

    // turn towards s: by the share k of what is left, or (speed given) at most that many radians this frame
    const aimAt = (s, k, speed = Infinity) => {
      _v.copy(s.pos).sub(cam.position);
      const dy = clamp(Math.atan2(_v.x, -_v.z) - B.yaw, -0.5, 0.5) * k, dp = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) - B.pitch, -0.5, 0.5) * k;
      const f = Math.min(1, speed / (Math.hypot(dy, dp) || 1));
      B.yaw = clamp(B.yaw + dy * f, -1.3, 1.3);
      B.pitch = clamp(B.pitch + dp * f, -0.7, 0.8);
    };
    if (this.idle > DRIFT_AFTER && !(best && this.aimT < DRIFT_STAY)) {
      // nobody has steered for a good while: drift, very slowly, towards the nearest thing not seen yet
      let next = null;
      for (const s of targets) if (!this.toured.has(s.id) && (!next || s.ang < next.ang)) next = s;
      if (!next) { this.toured.clear(); return; }
      aimAt(next, 1, DRIFT_SPEED * dt);
    } else if (best && this.idle > 0.35) {
      // he brought it to the middle himself: steady it a little while it is being recognised, then hold on to it (it may walk or fly on)
      aimAt(best, Math.min(1, dt * (this.aimT > FIND_TIME ? 3 : 1.2)));
    }
  }

  /** Something has been in the middle of the glass long enough. */
  _found(s) {
    const G = this.game, now = G.time;
    this.toured.add(s.id);
    if (now - (this.said.get(s.id) ?? -1e9) < 12) return;
    this.said.set(s.id, now);
    // a star only for looking yourself (not for what the wandering view happens to pass), and not too often
    const pay = this.idle < DRIFT_AFTER && now - (this.paid.get(s.id) ?? -1e9) > 180;
    if (pay) this.paid.set(s.id, now);
    G.hud.pingGlass();
    G.audio.sfx('star', { gain: 0.7 });
    G.fx.sparkle(s.pos, 8, s.dist * ((G.world.binoc.fov * Math.PI) / 180) * 0.075); // (sized for the glass, not for the park)
    const a = s.actor;
    if (a) { // a dinosaur notices it is being watched
      G.select(a, true);
      G.ringT = 0;
      if (!a.asleep && !a.busy && !a.script && !a.data.ouch) { a.stop(); a.setState('idle'); a.idleFor = 2.6; a.faceCamera(); a.play('wave', true); }
      else if (a.asleep) G.fx.zzz(a.bubbleAnchor());
      if (pay) a.reward('spot', 1, 0);
      return;
    }
    const name = t('sight_' + s.id), full = `${name}. ${t('sightfact_' + s.id)}`;
    G.hud.showSight(name, full);
    if (this.told.has(s.id)) G.speech.say(name); else { this.told.add(s.id); G.speech.say(full); }
    if (pay) G.giveStar(s.pos);
  }
}

const _v = new V3(), _d = new V3();

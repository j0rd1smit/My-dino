// Tricks learned as a dinosaur grows (#108). A baby knows four tricks; it learns to jump when it becomes a kid (it
// shows it at the end of the growing-up show), and after growing up it learns more, one at a time, from the care it
// gets (d.learn counts the care points it earned after growing up, not its whole xp, so an old grown-up does not learn
// everything at once). Learning is a moment, with no text: it tries the new trick by itself, wobbles, gets it, a
// sparkle and a cheer, and its picture comes into the close-up's play pocket first, with the twinkle, until it has
// been done once (d.trickNew). In the close-up the close-up plays it (Visit.trick with learn); in the park it is done
// here: the dinosaur stands still where it is, faces the child and does it (a pose hook, as the close-up does).
// What it knows is in the save (d.tricks): a learned trick is never lost (notes/architecture.md, "Tricks").
import { learnDue, STAGE_TRICK, TRICK_TIME, TRICK_PEAK, TRICK_BEATS, LEARN_TRY, trickPose } from './tricks.js';
import { stageForXp, XP_ADULT } from './growth.js';
import * as THREE from '../three.js';

/** Game seconds between two trick-learning moments (one new thing at a time: the welcome-back rule of #112). */
const GAP = 60;

/**
 * The sounds and puffs of a trick's moments, the same in the close-up and the park.
 * what: 'peak' (it lands / stomps; flop: the peek), 'off' (it springs up), 'plof' (flop: down it goes), 'up' (flop: it bounces up).
 */
export function trickFx(G, a, kind, what) {
  const m = a.model, s = m.scale, foot = _v.set(a.pos.x, 0.05, a.pos.z);
  if (kind === 'jump' && what === 'off' && !m.jumpPose.stomp) G.audio.sfx('boing', { gain: 0.5 });
  if (kind === 'jump' && what === 'peak') { // a dust ring where it lands; a heavy grown-up's stomp is a BOOM that shakes the ground a little
    const stomp = m.jumpPose.stomp;
    G.fx.burst('puff', foot, stomp ? 14 : 8, { speed: (stomp ? 2.2 : 1.4) * (0.6 + 0.6 * s), up: 0.25, life: 0.8, size: 0.3 + 0.35 * s, color: 0xe9dcc0, grow: 1.4, spread: a.radius });
    G.audio.sfx(stomp ? 'drumhit' : 'bounce', { gain: stomp ? 1 : 0.8 });
    if (stomp && G.world) G.world.shake = Math.max(G.world.shake ?? 0, 0.3);
  }
  if (kind === 'flop' && what === 'plof') { G.audio.sfx('plop'); G.fx.burst('puff', foot, 5, { speed: 0.8, up: 0.3, life: 0.6, size: 0.25 + 0.3 * s, color: 0xe9dcc0, grow: 1.2, spread: a.radius }); }
  if (kind === 'flop' && what === 'peak') a.say('giggle'); // (found out!)
  if (kind === 'flop' && what === 'up') G.fx.sparkle(a.centre(_w), 6, 0.2 + 0.15 * s);
}

/** It got it! (the moment it learns a trick): a ring of sparkles, confetti, a chime, and whoever is near cheers. */
export function learnFx(G, a) {
  G.fx.confetti(a.bubbleAnchor(), 26);
  G.fx.sparkle(a.centre(_w), 14, 0.3 + 0.2 * a.model.scale);
  G.audio.sfx('heal');
  for (const o of G.actors) if (o !== a && !o.busy && !o.asleep && !o.removed && !o.script) G.after(0.2 + Math.random() * 0.6, () => { if (!o.busy && !o.asleep && !o.removed && !o.script) o.play(Math.random() < 0.5 ? 'cheer' : 'hop'); });
}

export class Learning {
  constructor(game) {
    this.game = game;
    this.show = null; // a trick done in the park: { actor, kind, t, dur, learn, peak, beat, hook, own }
    this.nextAt = 0; // (game time: no new trick before)
    this.checkT = 0;
    this.seen = new Map(); // actor → game time its next trick was first found due (it waits a moment: not on top of the reward)
  }

  /** Care after growing up counts towards the next trick (from Game.reward: d.xp just went up from `before`). */
  earned(d, before) {
    const add = (d.xp ?? 0) - Math.max(before, XP_ADULT);
    if (add > 0) d.learn = Math.round(((d.learn ?? 0) + add) * 100) / 100;
  }

  /** The trick this dinosaur is ready to learn now (null: none, or not now: it is sore). */
  due(a) {
    if (!a || a.removed || a.data.ouch) return null;
    return learnDue(a.spec, a.data, a.stage === 2 && stageForXp(a.data.xp ?? 0) === 2);
  }

  /** It got it: in the save for good, and new (the twinkle) until it has been done once. */
  learned(a, kind) {
    const G = this.game, d = a.data;
    d.tricks = [...(d.tricks ?? []).filter((k) => k !== kind), kind];
    d.trickNew = kind;
    this.seen.delete(a);
    G.persistSoon?.();
    G.hud?.trickLearned?.(a, kind);
  }

  /**
   * The growing-up show is ending (Game._growStep): a kid has learned to jump, and shows it, now that everybody is
   * watching. Returns how long the show must wait for it (seconds; 0: nothing to show at this stage).
   */
  stageTrick(a, st) {
    const kind = STAGE_TRICK[st];
    if (!kind || a.removed) return 0;
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    if (!(a.data.tricks ?? []).includes(kind)) a.data.tricks = [...(a.data.tricks ?? []), kind]; // (it knows it from now on: a reload in the middle of the show keeps it)
    this.perform(a, kind, { own: false, stage: true });
    return TRICK_TIME[kind] + 0.3;
  }

  /**
   * Do a trick in the park: it stops where it is, faces the child and does it (learn: tries first).
   * own: this freezes the dinosaur and lets it go again (false: the growing-up show holds it).
   */
  perform(a, kind, { learn = false, own = true, stage = false } = {}) {
    const G = this.game;
    if (this.show) this._end(false);
    if (own) { a.stop(); a.setState('idle'); a.idleFor = 2; a.faceCamera(); a.frozen = true; }
    const S = { actor: a, kind, t: learn ? -LEARN_TRY : 0, dur: TRICK_TIME[kind], learn, stage, own, peak: false, beat: 0 };
    S.hook = (P) => { if (this.show === S) a.hopY = Math.max(a.hopY, trickPose(P, kind, S.t, { dur: S.dur, bow: a.spec.bow, stomp: a.model.jumpPose.stomp }) * a.hopHeight); };
    a.poseHook = S.hook;
    this.show = S;
    a.say(kind === 'flop' ? 'giggle' : 'chirp');
    for (const o of G.actors) if (o !== a && !o.busy && !o.asleep && !o.script) { o.lookTarget = a.pos; o.lookTime = S.dur + (learn ? LEARN_TRY : 0); } // (everybody looks)
  }

  _show(dt) {
    const S = this.show, a = S.actor, G = this.game;
    if (a.removed || a.poseHook !== S.hook) { this._end(false); return; } // (something else took it: the close-up, a reload of the area)
    S.t += dt;
    const beats = TRICK_BEATS[S.kind] ?? [];
    while (S.beat < beats.length && S.t >= beats[S.beat][0]) trickFx(G, a, S.kind, beats[S.beat++][1]);
    if (!S.peak && S.t >= (TRICK_PEAK[S.kind] ?? S.dur / 2)) {
      S.peak = true;
      G.fx.sparkle(a.centre(_w), 10, 0.3 + 0.2 * a.model.scale);
      trickFx(G, a, S.kind, 'peak');
      if (S.learn) { learnFx(G, a); this.learned(a, S.kind); }
      if (S.stage) { a.data.trickNew = S.kind; G.persistSoon?.(); G.hud?.trickLearned?.(a, S.kind); } // (a kid knows it already: the save has it from its xp)
    }
    if (S.t >= S.dur) this._end(true);
  }

  _end(done) {
    const S = this.show, a = S.actor;
    this.show = null;
    if (a.poseHook === S.hook) {
      a.poseHook = null;
      if (S.own) { a.frozen = false; a.setState('idle'); a.idleFor = 1.2; }
      if (done && !a.removed) a.play('cheer');
    }
  }

  /** Every frame (Game.step): a trick that is being done in the park, and now and then: is anybody ready to learn one? */
  step(dt) {
    const G = this.game;
    if (this.show) this._show(dt);
    if (this.show || !G.started || (this.checkT -= dt) > 0) return;
    this.checkT = 0.5;
    if (G.time < this.nextAt) return;
    const V = G.visit;
    if (G.mode === 'visit') { // the close-up: the one it is with learns it there (only when nothing else is going on)
      const a = V?.actor, k = this.due(a);
      if (!k || G.held || (G.hud.open && G.hud.open !== 'play') || V.trickNow || V._busy() || V.ball || V.brush || V.wash || V.rubT > 0 || !this._waited(a)) return; // (never under his finger: something held, another pocket open)
      if (V.trick(k, { learn: true })) this.nextAt = G.time + GAP;
      return;
    }
    if (G.mode !== 'play' || G.night || G.still || G.travelling || G.rewards?.active || G.growShow || G.presentFlying || G.held) return;
    for (const a of G.actors) {
      const k = this.due(a);
      if (!k || a.frozen || a.asleep || a.busy || a.script || a.growing || a.watching || G.wishes?.of(a) || !['idle', 'walk'].includes(a.state)) continue;
      if (!this._waited(a)) continue;
      this.perform(a, k, { learn: true });
      this.nextAt = G.time + GAP;
      return;
    }
  }

  /** Found due a few seconds ago (so it does not come on top of the star or the cheer that made it due). */
  _waited(a) {
    const G = this.game, t0 = this.seen.get(a);
    if (t0 == null) { this.seen.set(a, G.time); return false; }
    return G.time - t0 > 3;
  }
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3();

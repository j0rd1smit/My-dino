// Park full: he chooses who stays (#59). When one more comes in than the park holds (an egg
// hatches, or he calls one home from the album), the dinosaurs that may go come a few steps
// towards him and show the meadow bubble ("I could go out to play"). A tap keeps one: hearts,
// a hop, its name, and a small heart over it while the choosing lasts. When only as many
// bubbles are left as must go, those wave and walk out through the gate. He does not have to
// choose: after KEEP_WAIT seconds of play without a keep, the longest-in with a bubble goes.
// Nothing of it is saved: a reload trims a too-full park quietly (Game._fitPark).
// See notes/game-loop.md ("Who leaves") and notes/architecture.md ("The park and the far meadow").
import { dinoText, t } from '../engine/i18n.js';

/** Seconds of play (game time, so ?fast=N runs it faster; not shortened by ?care) after the bubbles came or the last keep. */
export const KEEP_WAIT = 20;
/** Choosing starts when the "nobody leaves after a reward" hold (30 s) is down to this: about 6 s after a hatch scene. */
const HOLD_LEFT = 24;
/** The first choosings are taught: the voice asks and the hand taps one (save.tips.keep counts the keeps he made). */
const TEACH = 2;

export class Keep {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.cands = []; // the ones asked (with a bubble, or kept)
    this.kept = new Set();
    this.t = 0; // play time since the bubbles came or since the last keep
    this.shown = false;
    this.taught = false; // (the voice and the hand: once per session at most)
  }

  /** May this one be sent out? The same rules as Game._leaver: never the newest baby, the one that just came, or one in the middle of something. */
  _may(a) {
    const G = this.game;
    return !a.removed && !a.frozen && !a.script && !a.growing && !a.asleep && a.data !== G._pinned() && !(a.data === G.lastIn && G.time - (G.lastInAt ?? -1e9) < 90) && !this._caredFor(a); // (the one he just called home is not asked)
  }

  _caredFor(a) {
    const G = this.game;
    return !!(G.wishes.of(a) || a.data.ouch || G.items.foods.some((f) => f.forActor === a && !f.gone) || (G.squabble && (G.squabble.a === a || G.squabble.b === a)));
  }

  _touched(a) { return a.state === 'pet' || [...this.game.pointers.values()].some((P) => P.actor === a); }

  /** Who would be asked right now. */
  candidates() { return this.game.actors.filter((a) => this._may(a)); }

  /** Would a choosing make sense now (more that may go than must)? */
  wants(over) { return over > 0 && this.candidates().length > over; }

  /** Is this one showing the meadow bubble (a tap keeps it)? */
  asks(a) { return this.on && this.cands.includes(a) && !this.kept.has(a) && this.left.length > this.over; } // (once only as many are left as must go, it is decided)

  /** How many must still go out. */
  get over() { const G = this.game; return G.save.dinos.filter((d) => d.in).length - G.parkRoom; }

  /** Taking part (asked or kept): no new wishes, squabbles or piles for it while it lasts. */
  holds(a) { return this.on && this.cands.includes(a); }

  get left() { return this.cands.filter((a) => !this.kept.has(a)); }

  _live() {
    const G = this.game;
    return G.started && G.mode === 'play' && !G.night && !G.rewards.active && !G.growShow && !G.presentFlying;
  }

  /** Every frame (from Game._parkStep). */
  update(dt) {
    const G = this.game, over = this.over;
    if (over <= 0 || (G.autoOut ?? 0) > 0) { if (this.on) this.end(); return; } // nothing to choose (the morning change-over goes by itself)
    const live = this._live();
    if (!this.on) {
      const ready = live && (G.leaveHold ?? 0) <= HOLD_LEFT && !G.comers.length && !G.walkers.some((w) => w.walk === 'in');
      if (ready && this.wants(over)) this._begin();
      return;
    }
    if (!live) { // a close-up, dress-up, a present, the night: the bubbles wait (and so does the clock)
      this._hide();
      for (const a of [G.visit?.actor, G.dressing]) if (a && this.asks(a)) this.keep(a, true); // (he took it to the close-up or the dress-up box: that is fussing over it too)
      return;
    }
    // one that went away, or that he is now caring for (food given to it, …): it stays
    for (const a of [...this.cands]) {
      if (a.removed || !G.actors.includes(a)) { this._drop(a); continue; }
      if (!this.kept.has(a) && this._caredFor(a)) this.keep(a, true);
    }
    this._show();
    if (G.walkers.some((w) => w.walk === 'out' && w.leg <= 1)) return; // one goodbye at a time
    const left = this.left;
    if (left.length <= over) { // decided: these go, one after the other
      const a = left.filter((x) => this._may(x) && !this._touched(x)).sort(longestIn)[0];
      if (a) this._send(a);
      else if (!left.length) this.end(); // (all of them got cared for: the old rule finds somebody, Game._parkStep)
      return;
    }
    if (G.hud?.overlay?.classList.contains('hidden') !== false) this.t += dt; // (play time: not while the album or the grown-ups' panel is open)
    if (this.t >= KEEP_WAIT && (G.leaveHold ?? 0) <= 0) { // he did not choose: the longest-in goes, as before #59
      const a = left.filter((x) => this._may(x) && !this._touched(x)).sort(longestIn)[0];
      if (a) { this._send(a); this.t = 0; }
    }
  }

  _begin() {
    const G = this.game, B = G.world.bounds;
    this.on = true; this.kept.clear(); this.t = 0; this.shown = false; this.at = G.time;
    this.cands = this.candidates().sort(longestIn);
    // they come a few steps towards him, turn round and chirp: "me?"
    this.cands.forEach((a, i) => G.after(0.2 + i * 0.35, () => {
      if (!this.asks(a) || a.busy || !['idle', 'walk', 'sit'].includes(a.state)) return; // (not one following his finger: he leads it)
      const p = a.pos.clone();
      p.x *= 0.85; p.z = Math.max(p.z, p.z + (B.rz * 0.55 - p.z) * 0.6);
      a.goTo(p, { then: () => { a.faceCamera(); a.setState('idle'); a.idleFor = 6; } });
      a.say('chirp');
    }));
    // the first times: the voice asks, the hand taps one of them
    if ((G.save.tips.keep ?? 0) < TEACH && !this.taught) {
      this.taught = true;
      G.after(1.2, () => { if (this.on && this._live()) G.speech.say(t('who_stays')); });
      G.after(2.6, () => {
        const a = this.left[0];
        if (!a || !this._live()) return;
        const p = a.centre().project(G.camera);
        G.hud.pointAt((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, 2.6);
      });
    }
  }

  /** He tapped (stroked, fed …) one that was asked: it stays. quiet: no fanfare (it was fed: the food is the fuss). */
  keep(a, quiet = false) {
    if (!this.asks(a)) return false;
    const G = this.game;
    this.kept.add(a);
    this.t = 0;
    if (this.shown) { G.fx.clearBubble(a); G.fx.badge(a, 'heart', 1e6); }
    if (quiet) return true;
    G._tip('keep');
    G.fx.hearts(a.bubbleAnchor(), 4);
    G.audio.sfx('pop', { gain: 0.6 });
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
    if (!a.busy) { a.stop(); a.setState('idle'); a.idleFor = 2.5; a.faceCamera(); }
    if (!['eat', 'fav', 'sleep'].includes(a.state)) a.play('hop', true);
    const d = dinoText(a.data.sp);
    G.hud.showBanner(a, d.name, '');
    G.namesSaid.add(a.id);
    G.speech.say(d.say); // (always: it is the answer, not a repeat)
    return true;
  }

  _send(a) {
    const G = this.game;
    this._drop(a);
    G._goOut(a);
    // the ones he kept wave back
    for (const k of this.kept) G.after(0.5, () => { if (!k.removed && !k.frozen && !k.busy && G.actors.includes(k)) { k.facePoint(a.pos); k.play('wave', true); } });
  }

  _drop(a) {
    const i = this.cands.indexOf(a);
    if (i >= 0) this.cands.splice(i, 1);
    if (this.kept.delete(a)) this.game.fx.clearBadge(a, 'heart');
    else if (!a.removed) this.game.fx.clearBubble(a);
  }

  _show() {
    const G = this.game;
    this.shown = true;
    for (const a of this.cands) {
      if (this.kept.has(a)) { if (!G.fx.badges.some((b) => b.actor === a && b.kind === 'heart')) G.fx.badge(a, 'heart', 1e6); continue; }
      // the bubble stays (another bubble, a "no, I eat this", may cover it for a moment)
      if (!G.fx.bubbles.some((b) => b.actor === a && b.age < b.time - 0.25)) G.fx.bubble(a, G.icon('meadow'), 1e6);
    }
  }

  _hide() {
    if (!this.shown) return;
    this.shown = false;
    for (const a of this.cands) { if (this.kept.has(a)) this.game.fx.clearBadge(a, 'heart'); else this.game.fx.clearBubble(a); }
  }

  end() {
    this._hide();
    this.on = false; this.cands = []; this.kept.clear(); this.t = 0;
  }
}

/** Longest in the park first; on a tie the newer dinosaur (his first ones stay), as in Game._leaver. */
const longestIn = (a, b) => (a.data.since ?? 0) - (b.data.since ?? 0) || b.id - a.id;

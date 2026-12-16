// Park full: he chooses who goes out to play in the meadow (#59, turned round in #87: the owner
// found choosing who *stays* more taps and more confusing). When one more comes in than the park
// holds (an egg hatches, or he calls one home from the album), the dinosaurs that may go – the
// newest baby too, if he wants – come a few steps towards him and show the meadow bubble ("I
// could go out to play"). One tap on one sends it: its name, a wave, off to the gate; the others
// stay. One he cares for meanwhile (feeds, strokes, …) is not asked any more. He does not have to
// choose: after KEEP_WAIT seconds of play the longest-in with a bubble goes (never the baby by
// itself: the eggs come from raising it).
// Nothing of it is saved: a reload trims a too-full park quietly (Game._fitPark).
// See notes/game-loop.md ("Who leaves") and notes/architecture.md ("The park and the far meadow").
import { dinoText, t } from '../engine/i18n.js';

/** Seconds of play (game time, so ?fast=N runs it faster; not shortened by ?care) after the bubbles came or the last one went. */
export const KEEP_WAIT = 20;
/** Choosing starts when the "nobody leaves after a reward" hold (30 s) is down to this: about 6 s after a hatch scene. */
const HOLD_LEFT = 24;
/** The voice asks and the hand taps one until he has made this many keeps himself (save.tips.keep counts his taps). */
const TEACH = 2;
/** Seconds of calm before anybody walks out by itself: after he comes back from the close-up or the album. */
const CALM = 2;

export class Keep {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.cands = []; // the ones asked (with the meadow bubble)
    this.t = 0; // play time since the bubbles came or since the last one went
    this.calm = 0; // (no goodbye while this runs: see CALM)
    this.n = 0; // how many had to go when the choosing began (a second hatch during it asks again)
    this.spot = new Map(); // where each one asked walks to (the teaching hand points there)
    this.shown = false;
    this.taught = false; // (the voice and the hand: once per session at most)
  }

  /** May this one be sent out? Not the one that just came, or one in the middle of something; the newest baby only when he picks it (auto: by the clock, as Game._leaver: never the baby). */
  _may(a, auto = true) {
    const G = this.game;
    return !a.removed && !a.frozen && !a.script && !a.growing && !a.asleep && !(auto && a.data === G._pinned()) && !(a.data === G.lastIn && G.time - (G.lastInAt ?? -1e9) < 90) && !this._caredFor(a); // (the one he just called home is not asked)
  }

  _caredFor(a) {
    const G = this.game;
    return !!(G.wishes.of(a) || a.data.ouch || a.state === 'pet' || G.items.foods.some((f) => f.forActor === a && !f.gone) || (G.squabble && (G.squabble.a === a || G.squabble.b === a)));
  }

  _touched(a) { return a.state === 'pet' || [...this.game.pointers.values()].some((P) => P.actor === a); }

  /** Who would be asked right now (the baby too). */
  candidates() { return this.game.actors.filter((a) => this._may(a, false)); }

  /** Would a choosing make sense now (more that may go than must, and somebody the clock may send if he does not choose)? */
  wants(over) { const c = this.candidates(); return over > 0 && c.length > over && c.some((a) => this._may(a)); }

  /** Is this one showing the meadow bubble (a tap sends it out)? */
  asks(a) { return this.on && this.cands.includes(a) && this.over > 0 && this.left.length > this.over; } // (once only as many are left as must go, it is decided)

  /** How many must still go out. */
  get over() { const G = this.game; return G.save.dinos.filter((d) => d.in).length - G.parkRoom; }

  /** Taking part (asked): no new wishes, squabbles or piles for it while it lasts. */
  holds(a) { return this.on && this.cands.includes(a); }

  get left() { return this.cands; }

  _live() {
    const G = this.game;
    return G.started && G.mode === 'play' && !G.night && !G.rewards.active && !G.growShow && !G.presentFlying
      && G.hud?.overlay?.classList.contains('hidden') !== false; // (not under the album or the grown-ups' panel)
  }

  /** May one walk out now? Not during the half minute after a reward (as Game._parkStep), nor while one is still coming home. */
  _calm() {
    const G = this.game;
    return this.calm <= 0 && (G.leaveHold ?? 0) <= HOLD_LEFT && !G.comers.length && !G.walkers.some((w) => w.walk === 'in');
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
    if (!live) { // a close-up, a present, the album, the night: the bubbles wait (and so does the clock)
      this._hide(); // (the close-up does not keep the one in it: the door may have picked it, not he; review of #59)
      this.calm = CALM; // (back in the park: a moment before anybody goes)
      return;
    }
    this.calm = Math.max(0, this.calm - dt);
    if (over > this.n) { // one more came in while he was choosing (another hatch): ask again
      this.n = over;
      for (const a of this.candidates()) if (!this.cands.includes(a)) { this.cands.push(a); this._approach(a, 0.2); }
      this.t = 0;
    }
    // one that went away, or that he is now caring for (food given to it, …): it stays
    for (const a of [...this.cands]) {
      if (a.removed || !G.actors.includes(a) || this._caredFor(a)) this._drop(a);
    }
    this._show();
    if (G.walkers.some((w) => w.walk === 'out' && w.leg <= 1)) return; // one goodbye at a time
    const left = this.left;
    if (left.length <= over) { // decided: these go, one after the other
      if (!this._calm()) return;
      const a = left.filter((x) => this._may(x) && !this._touched(x)).sort(longestIn)[0];
      if (a) this._send(a);
      else if (!left.some((x) => this._may(x))) this.end(); // (all of them got cared for, or only the baby is left: the old rule finds somebody, Game._parkStep)
      return;
    }
    if (!G.still) this.t += dt; // (play time: _live holds it under the album and the grown-ups' panel; nobody touching, #64: it waits for him)
    if (this.t >= KEEP_WAIT && (G.leaveHold ?? 0) <= 0 && this._calm()) { // he did not choose: the longest-in goes, as before #59
      const a = left.filter((x) => this._may(x) && !this._touched(x)).sort(longestIn)[0];
      if (a) { this._send(a); this.t = 0; }
    }
  }

  _begin() {
    const G = this.game;
    this.on = true; this.t = 0; this.shown = false; this.calm = 0; this.n = this.over; this.spot.clear();
    this.cands = this.candidates().sort(longestIn);
    // they come a few steps towards him, turn round and chirp: "me?"
    this.cands.forEach((a, i) => this._approach(a, 0.2 + i * 0.35));
    // the first times: the voice asks, the hand taps one of them
    if ((G.save.tips.keep ?? 0) < TEACH && !this.taught) {
      this.taught = true;
      G.after(1.2, () => { if (this.on && this._live()) G.speech.say(t('who_goes')); });
      G.after(2.6, () => {
        const a = this.left[0];
        if (!a || !this._live() || !this.asks(a)) return;
        const s = this.spot.get(a), c = a.centre(); // (where it is walking to: it may not be there yet)
        const p = (s ? c.sub(a.pos).add(s) : c).project(G.camera);
        G.hud.pointAt((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, 2.6);
      });
    }
  }

  _approach(a, delay) {
    const G = this.game, B = G.world.bounds;
    G.after(delay, () => {
      if (!this.asks(a) || a.busy || !['idle', 'walk', 'sit'].includes(a.state)) return; // (not one following his finger: he leads it)
      const p = a.pos.clone();
      p.x *= 0.85; p.z = Math.max(p.z, p.z + (B.rz * 0.55 - p.z) * 0.6);
      this.spot.set(a, p);
      a.goTo(p, { then: () => { a.faceCamera(); a.setState('idle'); a.idleFor = 6; } });
      a.say('chirp');
    });
  }

  /** He tapped one that was asked: that one goes out to play in the meadow (#87). */
  choose(a) {
    if (!this.asks(a)) return false;
    const G = this.game;
    G._tip('keep');
    this.t = 0;
    const d = dinoText(a.data.sp);
    G.hud.showBanner(a, d.name, '');
    G.namesSaid.add(a.id);
    G.audio.sfx('pop', { gain: 0.6 });
    this._send(a); // (it waves and the voice says where it goes: Game._goOut)
    return true;
  }

  _send(a) {
    const G = this.game;
    this._drop(a);
    G._goOut(a);
    // the others that were asked wave back (they stay)
    for (const k of this.cands) G.after(0.5, () => { if (!k.removed && !k.frozen && !k.busy && G.actors.includes(k)) { k.facePoint(a.pos); k.play('wave', true); } });
  }

  _drop(a) {
    const i = this.cands.indexOf(a);
    if (i >= 0) this.cands.splice(i, 1);
    if (!a.removed) this.game.fx.clearBubble(a);
  }

  _show() {
    const G = this.game;
    this.shown = true;
    for (const a of this.cands) {
      // the bubble stays (another bubble, a "no, I eat this", may cover it for a moment)
      if (!G.fx.bubbles.some((b) => b.actor === a && b.age < b.time - 0.25)) G.fx.bubble(a, G.icon('meadow'), 1e6);
    }
  }

  _hide() {
    if (!this.shown) return;
    this.shown = false;
    for (const a of this.cands) this.game.fx.clearBubble(a);
  }

  end() {
    this._hide();
    this.on = false; this.cands = []; this.t = 0; this.calm = 0; this.n = 0; this.spot.clear();
  }
}

/** Longest in the park first; on a tie the newer dinosaur (his first ones stay), as in Game._leaver. */
const longestIn = (a, b) => (a.data.since ?? 0) - (b.data.since ?? 0) || b.id - a.id;

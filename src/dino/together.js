// They play together (#21): now and then two or more dinosaurs play a game of their own, so the
// park is lively while he only watches. Slice 1: TAG (one chases, the other runs, they swap, and
// both flop down giggling) and FOLLOW THE LEADER (a grown-up walks a little route with the
// younger ones in a line behind it; at each stop it does a move and they copy it one by one).
// Tug of war and ball together are for later (the design is on issue #21).
//
// Something to watch, nothing to do: no bubble, no hand, no voice line, and nothing is paid for
// watching. He can join by touching a player: it looks at him with a happy bounce and the game
// folds the touch in (paid exactly as a tap). A game is the LOWEST priority in the park: it never
// holds a dinosaur. Anything else that wants a player (a stroke, food he gives, the whistle, a
// finger on the ground, bedtime, a close-up, growing up, a toy he brings) takes it, and the game
// sees that on its next frame and ends kindly. That is what `soft` says to the rest of the game.
//
// How it hangs together (notes/architecture.md, "They play together"):
//   Together   the director: one game at a time, when it may start (canStart), who plays
//   Romp       one game being played: claims its players (state 'game', actor.script = the romp),
//              times its beats on its own clock (no Game.after timers: ending it ends everything),
//              steers and poses every player each frame (Actor._behave → step)
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** Seconds until the first game after the park starts (or after a trip to another area), and between two games. */
export const FIRST = [60, 90], EVERY = [90, 150];
/** A wish (an ouch, a pile) younger than this holds a game back; an older one does not (owner, December 2026). */
export const FRESH = 30;
/** Five minutes without a touch: nobody is watching any more, no new game (#64's still rule covers the rest). */
export const NOBODY = 300;
/** How long a game may last at most (seconds), and with him joining in. */
const CAP = { tag: 45, follow: 50 }, JOIN_CAP = 60;
/** The moves of follow the leader (no move twice in one game). */
const MOVES = ['hop', 'spin', 'wave', 'sniff', 'giggle', 'cheer', 'roar'];
/** How often each game is picked (the kind played last counts a quarter). */
const WEIGHT = { tag: 3, follow: 4 };

export class Together {
  constructor(G) {
    this.G = G;
    this.game = null;
    const p = G.params, k = p?.has('games') ? Number(p.get('games')) : 1;
    this.K = k > 0 ? Math.min(60, k) : 1; // ?games=N: N times as often (tests, GAMES=N node tools/monkey.mjs)
    this.off = !(k > 0); // ?games=0 (and the smoke tests, at boot): none at all, except started by hand
    this.nextT = rand(...FIRST);
    this.played = 0; this.last = null; this.why = '';
  }

  get on() { return !!this.game && !this.game.done; }

  /** May this one be asked to play? (Nothing else has it: no wish, no toy, no favourite thing, no close-up …) */
  free(a) {
    const G = this.G;
    return !a.removed && !a.asleep && !a.frozen && !a.script && !a.busy && !a.watching && !a.outside && !a.growing && !a.data.ouch
      && !G.wishes.of(a) && !(a.food && !a.food.gone) && !a.bp && !a.mate && !a.fav && G.zone?.owner !== a && ['idle', 'walk', 'sit'].includes(a.state);
  }

  /** '' when a game may start now, else why not (one predicate, so it can become a row of a later director's rules). */
  canStart() {
    const G = this.G, W = G.wishes;
    if (!G.started || G.mode !== 'play') return 'mode'; // (a close-up, the binoculars, a present's scene: nothing hidden)
    if (G.night) return 'night';
    if (G.travelling) return 'travelling';
    if (G.rewards.active || G.growShow) return 'show';
    if (G.present || G.presentFlying) return 'present'; // (never during a gift: the present is the thing to do, #66)
    if (G.squabble) return 'squabble';
    // never during a fresh wish: games fill the quiet stretches. One he has left for half a minute no longer holds it back.
    if (W.list.some((w) => w.age < FRESH) || G.actors.some((a) => a.data.ouch && !a.removed && a.soreT < FRESH)
      || G.items.poops.some((p) => p.phase === 'sit' && p.age < FRESH)) return 'wish';
    if (!G.still && !W.off && W.asked < W.max && W.gap < 6) return 'wish due'; // (a wish is about to come: it comes first)
    if (G.held || G.hud.open || G.hud.calling || !G.hud.overlay?.classList.contains('hidden')) return 'choosing';
    if (G.weather?.shower) return 'rain';
    if (G.noTouchFor(NOBODY)) return 'nobody';
    if (G.actors.filter((a) => this.free(a)).length < 2) return 'alone';
    return '';
  }

  update(dt) {
    const G = this.G, g = this.game;
    if (g) {
      g.update(dt);
      if (g.done) { this.game = null; this.nextT = rand(...EVERY); }
      return;
    }
    if (this.off || !G.started || G.mode !== 'play' || G.night) return;
    if ((this.nextT -= dt * this.K) > 0) return;
    this.why = this.canStart();
    if (this.why) { this.nextT = 5; return; } // (blocked: look again in a moment)
    if (!this._pickAndStart()) { this.why = 'no pair'; this.nextT = 10; }
  }

  /** Which games can be played now, and with whom: [{ kind, players, w }]. */
  options() {
    const G = this.G, free = G.actors.filter((a) => this.free(a)), out = [];
    if (free.length < 2) return out;
    // tag: a random free one and its nearest free friend (nobody walks across the park), if there is room for a loop
    const a = pick(free), b = free.filter((o) => o !== a).reduce((m, o) => (a.distTo(o.pos) < a.distTo(m.pos) ? o : m));
    if (a.distTo(b.pos) < 8 && loop(G, [a, b])) out.push({ kind: 'tag', players: [a, b], w: WEIGHT.tag });
    // follow the leader: the oldest free one nearest the youngest, and everybody younger than it behind it
    const top = Math.max(...free.map((x) => x.stage));
    const young = free.filter((x) => x.stage < top);
    if (young.length) {
      const baby = young.reduce((m, x) => (x.stage < m.stage || (x.stage === m.stage && x.radius < m.radius) ? x : m));
      const lead = free.filter((x) => x.stage === top).reduce((m, x) => (x.distTo(baby.pos) < m.distTo(baby.pos) ? x : m));
      const line = young.filter((x) => x.distTo(lead.pos) < 12).sort((x, y) => y.radius - x.radius).slice(0, 3); // (big to small: the smallest at the end, like ducklings)
      if (line.length) out.push({ kind: 'follow', players: [lead, ...line], w: WEIGHT.follow });
    }
    for (const o of out) if (o.kind === this.last) o.w *= 0.25; // (variety)
    return out;
  }

  _pickAndStart() {
    const opts = this.options();
    if (!opts.length) return false;
    let r = Math.random() * opts.reduce((s, o) => s + o.w, 0);
    const o = opts.find((x) => (r -= x.w) < 0) ?? opts[0];
    return !!this.start(o.kind, o.players) || opts.some((x) => x !== o && !!this.start(x.kind, x.players)); // (no room for that one: the other, #118)
  }

  /**
   * Start a game (the director, or a test by hand). players: who plays (the first one leads or
   * invites); left out, the director's choice. opts (tests): { rounds, stations, cap }.
   * Returns the game, or null when somebody is not free or there is no room.
   */
  start(kind, players = null, opts = {}) {
    if (this.on || !GAMES[kind]) return null;
    players ??= this.options().find((o) => o.kind === kind)?.players;
    if (!players || players.length < 2 || players.some((a) => !this.free(a))) return null;
    const g = new Romp(this, kind, players, opts);
    if (g.done) return null; // (no room for it after all)
    this.game = g; this.last = kind; this.played++;
    return g;
  }

  /** Stop the game now, wherever it is (the stage is taken: a close-up, the night, a trip …). */
  end(why) {
    const g = this.game;
    if (!g) return;
    if (!g.done) g.end(why);
    this.game = null; this.nextT = rand(...EVERY);
  }

  /** This one leaves the park (Game._detach): whatever game it was in ends. */
  drop(a) { if (this.game?.players.includes(a)) this.end('away'); if (a.script?.soft) a.script = null; a.paceK = 1; a.jawShut = false; }

  /** Back in an area (or into another one): the first game there comes after a minute or so, as in a new park. */
  arrived() { this.end('away'); this.nextT = rand(...FIRST); }
}

/** One game being played. */
class Romp {
  constructor(T, kind, players, opts) {
    this.T = T; this.G = T.G; this.kind = kind; this.players = [...players]; this.opts = opts;
    this.soft = true; // a soft script: anything may take its players (Game: double tap, _grow, give, gatherAudience)
    this.log = []; this.t = 0; this.bt = 0; this.n = 0; this.beat = ''; this.done = false; this.why = null;
    this.cap = opts.cap ?? CAP[kind]; this.joins = 0;
    this.lookAt = new Map(); // per player: a point its head follows (kept, not allocated each frame)
    this.extra = new Map(); // per player: { burstT, jumpT, camT, joinT, waitT }
    for (const a of this.players) { this.extra.set(a, { burstT: 0, jumpT: 0, camT: 0, joinT: -1, waitT: 0 }); this.lookAt.set(a, new V3()); }
    if (!GAMES[kind].begin(this)) { this.done = true; return; }
    for (const a of this.players) this.claim(a);
    GAMES[kind].after?.(this);
  }

  claim(a) {
    a.stop();
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    a.script = this; a.paceK = 1;
    a.setState('game');
  }

  /** Give it back. Only one still in the game is set idle: the state that took it (a call, pet, eat, bed) is never undone. */
  release(a, idleFor = rand(1, 2)) {
    if (a.script === this) a.script = null;
    a.paceK = 1; a.lunge = 0; a.jawShut = false; a.trot = false;
    a.lookTime = Math.min(a.lookTime, 1);
    if (a.state === 'game' && !a.removed) { a.stop(); a.setState('idle'); a.idleFor = idleFor; }
  }

  /** Taken by something else (or gone)? */
  out(a) { return a.removed || a.frozen || a.asleep || a.script !== this || a.state !== 'game'; }

  go(beat) { this.beat = beat; this.bt = 0; this.n = 0; this.log.push(beat); }

  update(dt) {
    if (this.done) return;
    const G = this.G;
    // 1. the stage is taken: stop now (setMode / setNight / a trip end it themselves; this is the belt and braces)
    if (G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow) { this.end('stage'); return; }
    // 2. a player was taken (a stroke, food, the whistle, a finger, a close-up …): the others end happily
    const gone = this.players.filter((a) => this.out(a));
    if (gone.length) {
      if (this.kind === 'follow' && !gone.includes(this.players[0]) && this.players.length - gone.length >= 2) {
        for (const a of gone) { this.release(a); this.players.splice(this.players.indexOf(a), 1); if (this.line) this.line = this.line.filter((f) => f !== a); } // (a follower just leaves the line: and the row, the copying and the last nuzzle)
      } else { this.end('taken'); return; }
    }
    // 3. a soft finish: a present comes in, or the game has gone on long enough
    if (this.beat !== 'end') {
      if (G.present || G.presentFlying) this.finish('present');
      else if (this.t > (this.joins ? Math.max(this.cap, JOIN_CAP) : this.cap)) this.finish('cap');
    } else if (this.bt > 6) { this.end(this.why ?? 'done'); return; } // (the end beat has its own cap)
    this.t += dt; this.bt += dt;
    for (const x of this.extra.values()) { x.burstT -= dt; x.jumpT -= dt; x.camT -= dt; x.waitT -= dt; }
    GAMES[this.kind].beat(this, dt);
  }

  /** Wrap up with the end beat (everybody friends), wherever it is. */
  finish(why) { if (this.beat === 'end' || this.done) return; this.why ??= why; GAMES[this.kind].finish(this); }

  /** Per player per frame, from Actor._behave (state 'game'): where to go and how to look. */
  step(a, dt, P) {
    const x = this.extra.get(a);
    if (!x || this.done) { a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
    GAMES[this.kind].drive(this, a, dt, P);
    if (x.jumpT > 0) a.hopY = Math.max(a.hopY, Math.sin((x.jumpT / 0.5) * Math.PI) * a.hopHeight * 0.9); // (a happy bounce while it runs: no emote, which would stop it dead)
    if (x.camT > 0) { a.lookTarget = this.G.camera.position; a.lookTime = 0.2; } // (it looks at him)
  }

  /**
   * A finger touched a player. 'tap': every tap does the same first beat (it looks at him, a happy
   * bounce, stars, paid as a tap) and the game folds it in; returns true. 'pet' (a stroke): the
   * game ends for both, and the stroke goes on as always (returns false).
   */
  touched(a, how = 'tap') {
    const G = this.G;
    if (this.done) return false;
    if (how === 'pet') { this.end('pet'); return false; }
    const x = this.extra.get(a);
    if (!x) return false;
    G.fx.stars(a.centre(), 3);
    if (x.joinT > this.t - 0.8) return true; // (a palm or a mashing finger: one join per 0.8 s; the stars still come)
    x.joinT = this.t;
    x.camT = 1;
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
    if (a.speed > 0.4) x.jumpT = 0.5; else if (!a.emote) a.play('hop', true);
    a.reward('tap', 1, 60); // (joining pays exactly a tap: never more than touching an idle one, never less)
    this.joins++; this.log.push('join');
    GAMES[this.kind].touched(this, a);
    return true;
  }

  /** It is over: everybody let go, no matter where it was. */
  end(why) {
    if (this.done) return;
    this.done = true;
    this.log.push('end:' + why);
    const G = this.G, happy = why === 'done' || why === 'cap' || why === 'present';
    for (const a of this.players) {
      const stay = a.state === 'game' && !a.removed;
      this.release(a);
      if (happy) a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.1);
      else if (stay && (why === 'taken' || why === 'pet') && !G.night) { a.faceCamera(); a.play(pick(['cheer', 'hop'])); } // (the one left over: happy, and off it trots)
    }
  }
}

// ------------------------------------------------------------------ helpers
/** A small and a big one (a baby and a grown-up, or very different sizes): the big one only trots, mouth shut. */
const unequal = (a, b) => Math.abs(a.stage - b.stage) >= 2 || Math.max(a.radius, b.radius) / Math.min(a.radius, b.radius) > 1.7;
/** Its top speed in this game: a run, or a trot for the big one of an unequal pair. */
const topSpeed = (a) => a.walkSpeed * (a.trot ? 1 : 2);
/** Between the two of them, nose to tail, when they touch (personal space keeps the bodies this far apart). */
const touchDist = (a, b) => (a.sepR + a.sepOff + b.sepR + b.sepOff) * 1.05 + 0.3;
/** Is p free of decorations, presents and the trampoline, with room r? */
function clearance(G, p, r) {
  let d = 1e9;
  for (const o of G.obstacles ?? []) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r);
  for (const o of G.decor?.list ?? []) if (o.solid) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.solid - r);
  for (const o of G.items.tramps) if (!o.gone) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r);
  return d;
}

/**
 * The loop tag is run round: an ellipse in the front two thirds of the park (where they are seen
 * biggest), as big as fits and clear of solid things. null: no room for tag here.
 */
function loop(G, players) {
  const B = G.world.bounds, r = Math.max(...players.map((a) => a.radius)), m = r * 0.6 + 0.25;
  // a grid of centres, each shrunk until its ring fits (a small park with a nest in it has room only for a smaller
  // loop, a little to one side); the score likes a big loop, at the front, in the middle (~2 ms)
  const centres = [];
  for (let cz = 0.3; cz >= -0.05; cz -= 0.07) for (const cx of [0, -0.12, 0.12, -0.25, 0.25]) centres.push([cx, cz]);
  // (or round a nest, a rock, a tree standing in the middle: a chase round the tree)
  for (const d of G.decor?.list ?? []) if (d.solid && Math.abs(d.pos.x / B.rx) < 0.4 && Math.abs(d.pos.z / B.rz) < 0.5) centres.push([d.pos.x / B.rx, d.pos.z / B.rz]);
  let best = null;
  for (const [cx, cz] of centres) {
    const c = new V3(cx * B.rx, 0, cz * B.rz);
    for (let k = 1; k >= 0.4; k -= 0.1) {
      const ex = B.rx * 0.62 * k, ez = B.rz * 0.55 * k;
      if (Math.min(ex, ez) < 0.9) break;
      // (a nest or a rock on a few of the ring's points is all right: they swerve round it as they always do)
      let blocked = 0, inside = true;
      for (let i = 0; i < 16; i++) {
        const th = (i / 16) * TAU, p = new V3(c.x + Math.cos(th) * ex, 0, c.z + Math.sin(th) * ez);
        if (G.world.clamp(p.clone(), m).distanceTo(p) > 0.05) { inside = false; break; }
        if (clearance(G, p, r * 0.5) < 0.1) blocked++;
      }
      if (!inside || blocked > 3) continue;
      const s = Math.min(ex, 2.5) + Math.min(ez, 1.6) + cz - Math.abs(cx) * 0.5 - 0.4 * blocked;
      if (!best || s > best.s) best = { c, ex, ez, s };
      if (!blocked) break; // (smaller is never better than clear)
    }
  }
  return best;
}

/** Where on the loop (as an angle) a point is. */
const loopAng = (L, p) => Math.atan2((p.z - L.c.z) / L.ez, (p.x - L.c.x) / L.ex);
const loopAt = (L, th, out = new V3()) => out.set(L.c.x + Math.cos(th) * L.ex, 0, L.c.z + Math.sin(th) * L.ez);

/** The others step off the field (as in a squabble) and watch. g.inField(p): is p where they play? */
function clearField(g) {
  const G = g.G;
  for (const o of G.actors) {
    if (g.players.includes(o) || o.removed || o.asleep || o.busy || o.script || o.frozen || o.watching || o.food || G.wishes?.of(o) || !['idle', 'sit', 'walk'].includes(o.state)) continue; // (never one on its way to its food or with a wish)
    if (!g.inField(o.pos) && !(o.target && g.inField(o.target))) continue;
    let p = null;
    for (let i = 0; i < 8 && !p; i++) { const q = o._freeSpot(); if (!g.inField(q)) p = q; }
    if (!p) continue; // (nowhere else to stand: personal space keeps them apart)
    o.goTo(p, { run: true, then: () => { o.setState('idle'); o.idleFor = rand(3, 5); } });
  }
}

/** Now and then: whoever wandered onto the field steps off, and the idle ones look at the game ("everybody is watching"). */
function watchers(g, at, dt) {
  if ((g.watchT = (g.watchT ?? 0) - dt) > 0) return;
  g.watchT = 1.5;
  clearField(g);
  for (const o of g.G.actors) if (!g.players.includes(o) && !o.removed && !o.asleep && !o.busy && (o.state === 'idle' || o.state === 'sit')) { o.lookTarget = at; o.lookTime = 2.5; }
}

// --------------------------------------------------------------------------- the games
const GAMES = {
  /**
   * Tag ("tikkertje"). invite (the one who runs first bows and boops the other: "you're it!") →
   * ready (it stamps, the other runs) → chase (round the loop; after 3–4.5 s the runner lets itself
   * be caught) → caught (a boop, stars, a giggle and a spin) → ready with the roles swapped … →
   * end (both flop down, pant, giggle, nuzzle, hearts). A baby and a grown-up: the baby is "it"
   * first, and the big one never runs and never opens its mouth (friends, never prey).
   */
  tag: {
    begin(g) {
      let [a, b] = g.players;
      g.loop = loop(g.G, g.players);
      if (!g.loop) return false;
      a.trot = b.trot = false;
      if (unequal(a, b)) { // the big one invites and runs first; the small one is "it" first
        if (a.radius < b.radius) [a, b] = [b, a];
        a.trot = true;
      }
      g.runner = a; g.it = b; g.its = [];
      g.rounds = g.opts.rounds ?? 3; g.round = 0;
      g.base = Math.min(topSpeed(a), topSpeed(b));
      return true;
    },
    after(g) {
      for (const a of g.players) a.jawShut = a.trot;
      const L = g.loop;
      g.inField = (p) => { const k = ((p.x - L.c.x) / L.ex) ** 2 + ((p.z - L.c.z) / L.ez) ** 2; return k > 0.3 && k < 1.9; };
      clearField(g);
      g.go('invite');
      // they meet halfway: both trot towards each other
      const { runner: a, it: b } = g, mid = a.pos.clone().lerp(b.pos, 0.5), dir = new V3(a.pos.x - b.pos.x, 0, a.pos.z - b.pos.z);
      if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
      dir.normalize();
      const d = touchDist(a, b) - 0.2;
      g.meetA = mid.clone().addScaledVector(dir, d / 2); g.meetB = mid.clone().addScaledVector(dir, -d / 2);
    },
    beat(g, dt) {
      const { runner: R, it: C } = g, G = g.G;
      watchers(g, R.pos, dt);
      switch (g.beat) {
        case 'invite': // "catch me!": the one who will run bows to the other, which hops ("yes!")
          if (g.n === 0 && ((R.distTo(g.meetA) < 0.5 && C.distTo(g.meetB) < 0.5) || g.bt > 6)) {
            g.n = 1; g.t0 = g.bt;
            R.facePoint(C.pos); C.facePoint(R.pos);
            R.play('playbow', true);
            C.play('hop', true); C.say('giggle', 0.2);
          } else if (g.n === 1 && g.bt - g.t0 > 1.4) g.go('boop');
          break;
        case 'boop': // a nose poke: "you're it!"
          if (g.n === 0) { g.n = 1; lungeAt(R, C); R.play('boop', true); }
          else if (g.n === 1 && g.bt > 0.35) { g.n = 2; contact(g, R, C); }
          else if (g.n === 2 && g.bt > 0.8) { g.its.push(C.id); startRound(g); }
          break;
        case 'ready': // it stamps on the spot ("ready … steady …"), the other is off
          if (g.bt > 1) { g.go('chase'); g.letT = rand(3, 4.5); g.dirSet = false; }
          break;
        case 'chase': {
          const d = R.distTo(C.pos);
          if (g.bt > Math.min(2.5, g.letT) && d < touchDist(R, C)) { g.go('caught'); break; } // (not at once: a chase is something to see)
          if (g.bt > 7 && !g.back) { g.back = true; } // (stuck somewhere: the runner turns round and trots back to it, so they meet)
          break;
        }
        case 'caught':
          if (g.n === 0) { g.n = 1; R.target = C.target = null; lungeAt(C, R); C.play('boop', true); }
          else if (g.n === 1 && g.bt > 0.35) { g.n = 2; contact(g, C, R); R.play('spin', true); }
          else if (g.n === 2 && g.bt > 1.1) {
            g.round++;
            [g.runner, g.it] = [C, R]; // (the one caught is "it" now)
            if (!g.its.includes(R.id)) g.its.push(R.id);
            if (g.round >= g.rounds) GAMES.tag.finish(g); else startRound(g);
          }
          break;
        case 'end': endBeat(g, G); break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const { runner: R, it: C } = g, other = a === R ? C : R, x = g.extra.get(a), G = g.G, L = g.loop;
      const look = g.lookAt.get(a);
      a.run = !a.trot;
      P.tailWag = 1;
      switch (g.beat) {
        case 'invite':
          a.target = (a.target ?? new V3()).copy(a === R ? g.meetA : g.meetB); a.arriveR = 0.3; a.run = !a.trot && a.distTo(a.target) > 3;
          a.paceK = 1;
          a.lookTarget = other.bubbleAnchor(look); a.lookTime = 0.3;
          if (g.n >= 1) a.target = null;
          break;
        case 'boop': case 'caught':
          a.target = null; a.facePoint(other.pos);
          a.lookTarget = other.bubbleAnchor(look); a.lookTime = 0.3;
          P.lidL = 0.5;
          break;
        case 'ready': case 'chase':
          if (a === C) {
            if (g.beat === 'ready') { // the ballplay crouch-wiggle: "ready …"
              a.target = null; a.facePoint(R.pos);
              P.crouch = 0.6; P.wiggle = 0.6; P.tailLift = 0.8; P.lidL = 0.5;
            } else { // after it: at the runner's rump, arms up, eyes smiling, mouth shut
              const h = R.heading;
              a.target = (a.target ?? new V3()).set(R.pos.x - Math.sin(h) * R.sepOff, 0, R.pos.z - Math.cos(h) * R.sepOff);
              a.arriveR = 0; a.paceK = (g.base / topSpeed(a)) * (x.burstT > 0 ? 1.25 : 1);
              P.armWave = 0.6; P.lidL = 0.5; P.tailLift = 0.6;
              if ((x.dustT = (x.dustT ?? 0) - dt) < 0 && a.speed > 0.5) { // (little clouds of dust behind it: running fast)
                x.dustT = 0.35; const h = a.heading, back = a.sepR + a.sepOff;
                G.fx.puff(new V3(a.pos.x - Math.sin(h) * back, 0.08, a.pos.z - Math.cos(h) * back), 1, 0xe9dfc4, 0.2 + a.radius * 0.2);
              }
            }
            a.lookTarget = R.bubbleAnchor(look); a.lookTime = 0.3;
          } else { // round the loop, away from it, looking back over its shoulder, giggling
            const th = loopAng(L, a.pos), tc = loopAng(L, C.pos);
            if (!g.dirSet) { g.dir = angDiff(th, tc) >= 0 ? 1 : -1; g.dirSet = true; }
            if (g.back) a.target = (a.target ?? new V3()).copy(C.pos);
            else a.target = a._reachable(loopAt(L, th + g.dir * 0.87, a.target ?? new V3()), 'game');
            a.arriveR = 0.2;
            const let_ = g.beat === 'chase' && g.bt > g.letT;
            a.paceK = (g.base / topSpeed(a)) * (let_ ? 0.55 : 0.85) * (x.burstT > 0 ? 1.25 : 1);
            a.hopY = Math.abs(Math.sin(g.t * 9)) * a.hopHeight * 0.22; // (a bouncy run)
            P.tailLift = 0.8; P.lidL = 0.6;
            if (!a.jawShut) P.jaw = 0.3 + 0.2 * Math.sin(g.t * 20); // (giggling)
            a.lookTarget = C.bubbleAnchor(look); a.lookTime = 0.3;
            if (let_ && (x.giggleT = (x.giggleT ?? 0) - dt) < 0) { x.giggleT = 1.2; a.say('giggle'); }
          }
          break;
        case 'end': endPose(g, a, other, P); break;
        default: break;
      }
    },
    touched(g, a) {
      const { runner: R } = g;
      if (g.beat === 'end') { g.G.fx.hearts(a.bubbleAnchor(), 1); return; }
      g.rounds = Math.min(g.rounds + 1, 8); // (joining makes more game, not more stars)
      if (a === R && (g.beat === 'chase' || g.beat === 'ready')) { // he tagged it: it is "it" now, the other turns and runs
        g.extra.get(a).jumpT = 0; a.play('spin', true); a.say('giggle');
        [g.runner, g.it] = [g.it, a];
        if (!g.its.includes(a.id)) g.its.push(a.id);
        startRound(g);
      } else if (a !== R) { g.extra.get(a).burstT = 2; a.say('happy'); } // the chaser: a burst, "whee!"
    },
    finish(g) { g.go('end'); for (const a of g.players) a.target = null; },
  },

  /**
   * Follow the leader. call (the leader waves, the young ones hop and line up behind it) → walk
   * (one leg of a little route across the front of the park; each follower steps in its
   * footprints) → station (it stops, turns to him and does a move) → copy (each in turn does the
   * same move) … three times → end (a cheer all together, a nuzzle, hearts).
   */
  follow: {
    begin(g) {
      const G = g.G, B = G.world.bounds, [L] = g.players;
      g.lead = L; g.line = g.players.slice(1);
      g.stations = g.opts.stations ?? 3; g.done_ = 0; g.moves = [];
      // the route: three corners of a triangle across the front two thirds, each leg at least 2 m, the first
      // corner a good walk away from where the leader stands (turned round until it is)
      // (a small park, two small dinosaurs early on: 3.6 × 2.4 m, asks for less, so the first family plays too)
      // (the first turn that is far enough; else the turn whose first corner is farthest, if that is a walk at all:
      // a leader standing in the middle of a small park is never 2.5 m from the ring)
      // A big grown-up in a small park (an Ankylosaurus, 1.2 m round, in 4 × 2.7 m) never fitted that triangle: its
      // corners keep its own size plus 0.6 m from the fence, which squashed them together, and follow the leader never
      // started there (#118). Then a flatter, wider triangle closer to the fence, with shorter legs.
      g.route = null;
      for (const [kx, kz, edge, minLeg] of [[0.45, 0.36, 0.6, 2], [0.62, 0.3, 0.25, 1.3]]) {
        const c = new V3(0, 0, B.rz * 0.22), ex = B.rx * kx, ez = B.rz * kz, at = Math.atan2((L.pos.z - c.z) / ez, (L.pos.x - c.x) / ex);
        const corners = (th0) => [0, 1, 2].map((i) => L._reachable(G.world.clamp(loopAt({ c, ex, ez }, th0 + (i * TAU) / 3), L.radius + edge), 'game'));
        const leg = Math.min(minLeg, ex), first = Math.min(2.5, ex * 1.4);
        let far = null;
        for (let k = 4; k < 28 && !g.route; k++) {
          const r = corners(at + (k * Math.PI) / 12), d = L.distTo(r[0]);
          if (!r.every((p, i) => p.distanceTo(r[(i + 1) % 3]) >= leg)) continue;
          if (d >= first) g.route = r;
          else if (d >= 1.2 && (!far || d > far.d)) far = { r, d };
        }
        g.route ??= far?.r ?? null;
        if (g.route) break;
      }
      if (!g.route) return false; // (no room for a parade here)
      g.leg = 0;
      g.pace = Math.min(1, (Math.min(...g.line.map((f) => f.walkSpeed)) * 0.9) / L.walkSpeed);
      return true;
    },
    after(g) {
      const L = g.lead, G = g.G;
      // the line forms behind the leader, on the far side from the first corner
      const dir = new V3(g.route[0].x - L.pos.x, 0, g.route[0].z - L.pos.z);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      g.crumbs = [];
      const back = g.line.reduce((s, f, i) => s + spacing(g, i), 0) + 1;
      for (let d = back; d > 0; d -= 0.25) g.crumbs.push(G.world.clamp(new V3(L.pos.x - dir.x * d, 0, L.pos.z - dir.z * d), L.radius * 0.6));
      g.crumbs.push(L.pos.clone());
      sumCrumbs(g);
      g.inField = (p) => g.route.some((q, i) => segDist(p, q, g.route[(i + 1) % 3]) < 1.5);
      clearField(g);
      L.facePoint(g.line[0].pos);
      g.go('call');
    },
    beat(g, dt) {
      const L = g.lead, G = g.G;
      watchers(g, L.pos, dt);
      // the breadcrumbs: where the leader has been, every quarter metre
      const last = g.crumbs[g.crumbs.length - 1];
      if (L.distTo(last) > 0.25) { g.crumbs.push(L.pos.clone()); sumCrumbs(g, true); if (g.crumbs.length > 400) { g.crumbs.splice(0, 100); sumCrumbs(g); } }
      switch (g.beat) {
        case 'call':
          if (g.n === 0) { g.n = 1; L.play('wave', true); g.line.forEach((f, i) => { f.facePoint(L.pos); f.play('hop', true); f.say('chirp', 0.2 + i * 0.15); }); }
          else if (g.n === 1 && (g.bt > 2.2 && g.line.every((f, i) => f.distTo(spot(g, i)) < 0.8) || g.bt > 6)) startLeg(g);
          break;
        case 'walk': {
          const d = L.distTo(g.route[g.leg % 3]);
          if (g.extra.get(L).waitT > 0) g.bestT = g.bt; // (waiting for one that hopped for him is not being stuck)
          if (d < g.best - 0.05) { g.best = d; g.bestT = g.bt; }
          if (d < 0.45 || g.bt - g.bestT > 1.5 || g.bt > 9) station(g); // (there, or stuck: the stop is here)
          break;
        }
        case 'station': // its move, while the young ones come up beside it, in a row facing him
          if (g.n === 0 && !L.emote && g.bt > 0.3) { g.n = 1; L.play(g.move, true); g.log.push('station:' + g.move); }
          else if (g.n === 1 && !L.emote && (g.line.every((f, i) => f.distTo(g.row[i]) < 0.5) || g.bt > 4)) g.go('copy');
          break;
        case 'copy': { // one after the other, the same move
          const n = g.line.length;
          if (g.n < n && g.bt > 0.35 + 0.5 * g.n) { const f = g.line[g.n]; f.faceCamera(); f.play(g.move, true); g.n++; }
          if (g.n >= n && g.bt > 0.5 * n + 1.4 && g.line.every((f) => !f.emote)) {
            g.done_++;
            if (g.done_ >= g.stations) GAMES.follow.finish(g); else startLeg(g);
          }
          break;
        }
        case 'end': endBeat(g, G); break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const L = g.lead, x = g.extra.get(a), look = g.lookAt.get(a);
      P.tailWag = 0.9;
      if (a === L) {
        a.run = false;
        if (g.beat === 'walk' && x.waitT <= 0) { a.target = g.route[g.leg % 3]; a.arriveR = 0.3; a.paceK = g.pace; }
        else a.target = null;
        if (g.beat === 'walk' && x.waitT > 0) { a.lookTarget = g.waitFor?.pos ?? null; a.lookTime = 0.3; } // ("come on!")
        if (g.beat === 'end') endPose(g, a, g.line[0], P);
        return;
      }
      const i = g.line.indexOf(a), ahead = i > 0 ? g.line[i - 1] : L;
      if (g.beat === 'end') { endPose(g, a, L, P); return; }
      if (x.waitT > 0) { a.target = null; return; } // (it hopped for him: then it runs to catch up)
      const row = g.beat === 'station' || g.beat === 'copy', s = row ? g.row[i] : spot(g, i);
      a.target = (a.target ?? new V3()).copy(s); a.arriveR = 0.25;
      a.run = a.distTo(s) > 1.5; a.paceK = 1;
      a.lookTarget = (row ? L : ahead).bubbleAnchor(look); a.lookTime = 0.3;
      if (row && a.distTo(s) < 0.35) { a.target = null; if (!a.emote && g.beat === 'station') a.faceCamera(); } // (in its place in the row: watching the leader)
    },
    touched(g, a) {
      const L = g.lead;
      if (g.beat === 'end') { g.G.fx.hearts(a.bubbleAnchor(), 1); return; }
      if (a === L) { // he leads the parade: its next move now, and the line copies it
        if (g.beat === 'walk') { g.stations = Math.min(g.stations + 1, 6); station(g); }
      } else { // a follower: it hopped for him, then it runs to catch up; the leader looks back and waits
        g.stations = Math.min(g.stations + 1, 6);
        g.extra.get(a).waitT = 0.9;
        g.extra.get(L).waitT = 1.8; g.waitFor = a;
      }
    },
    finish(g) { g.go('end'); for (const a of g.players) a.target = null; },
  },
};

// tag ----------------------------------------------------------------------
/** A new round: "it" stamps on the spot, the runner is off. */
function startRound(g) {
  const { runner: R, it: C } = g;
  g.back = false; g.dirSet = false;
  R.say('giggle'); C.facePoint(R.pos);
  g.go('ready');
}

/** How far it leans in for a boop, so the noses really meet. */
function lungeAt(a, b) {
  const gap = a.distTo(b.pos) - a.model.dims.front * a.model.scale - b.model.dims.front * b.model.scale * 0.5;
  a.lungeDist = Math.min(a.reach * 0.8, Math.max(0.1, gap * 0.6 + 0.05));
}

/** The moment a boop lands: stars between them, the boop sound, both giggle. */
function contact(g, a, b) {
  const G = g.G, p = a.mouthPos(_v).lerp(b.centre(_w), 0.5);
  G.fx.stars(p, 4);
  G.audio.sfx('boop');
  a.say('giggle'); b.say('giggle', 0.15);
  g.log.push('tag');
}

// follow -------------------------------------------------------------------
/** The room each one needs in the line behind the one ahead of it. */
function spacing(g, i) {
  const a = i > 0 ? g.line[i - 1] : g.lead, b = g.line[i];
  return (a.sepR + a.sepOff + b.sepR + b.sepOff) * 1.1;
}

/** Path lengths along the breadcrumbs (only the newest one when add). */
function sumCrumbs(g, add = false) {
  const C = g.crumbs;
  for (let i = add ? C.length - 1 : 0; i < C.length; i++) C[i].d = i ? C[i - 1].d + C[i].distanceTo(C[i - 1]) : 0;
}

/** Follower i's spot: on the leader's path, as far back along it as everybody ahead of it needs. */
function spot(g, i) {
  const C = g.crumbs, L = g.lead, last = C[C.length - 1];
  let want = last.d + L.distTo(last);
  for (let k = 0; k <= i; k++) want -= spacing(g, k);
  if (want <= 0) return C[0];
  if (want >= last.d) return last;
  let lo = 0, hi = C.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m].d < want) lo = m; else hi = m; }
  const u = (want - C[lo].d) / Math.max(1e-6, C[hi].d - C[lo].d);
  return (g._spot ??= new V3()).copy(C[lo]).lerp(C[hi], u);
}

function startLeg(g) {
  if (g.beat === 'station' || g.beat === 'copy') g.leg++;
  g.best = 1e9; g.bestT = 0;
  g.go('walk');
}

/** The leader stops, turns three-quarters to him and does a move (never the same one twice in a game). */
function station(g) {
  const L = g.lead, cam = g.G.camera.position;
  const left = MOVES.filter((m) => !g.moves.includes(m));
  g.move = pick(left.length ? left : MOVES); g.moves.push(g.move);
  L.target = null;
  // it turns three-quarters to him, its head towards where it goes next; the young ones come up in a row beside it
  const dx = L.pos.x - cam.x, dz = L.pos.z - cam.z, dl = Math.hypot(dx, dz) || 1, rx = -dz / dl, rz = dx / dl;
  const next = g.route[(g.leg + 1) % 3], head = (next.x - L.pos.x) * rx + (next.z - L.pos.z) * rz >= 0 ? 1 : -1;
  L.faceTo = Math.atan2(cam.x - L.pos.x, cam.z - L.pos.z) + head * 0.5;
  // where the row goes: behind it on the next leg, and not past it on the way it came (they walked in behind it, so
  // they never walk round it). Across the picture if that is so (nobody hides behind anybody), else bent into the
  // corner, between the two legs (also when the fence pushes the row in)
  let ux = next.x - L.pos.x, uz = next.z - L.pos.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
  const vx = Math.sin(L.heading), vz = Math.cos(L.heading); // (the way it came)
  const sides = [[-rx * head, -rz * head], [-rx * head - ux - vx, -rz * head - uz - vz], [-ux - vx, -uz - vz], [-ux, -uz]]
    .map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const rowAt = ([sx, sz]) => {
    let off = L.sepR + L.sepOff + 0.3;
    return g.line.map((f) => {
      off += f.radius;
      const p = new V3(L.pos.x + sx * off - (dx / dl) * 0.3, 0, L.pos.z + sz * off - (dz / dl) * 0.3);
      off += f.radius + 0.35;
      return f._reachable(g.G.world.clamp(p, f.radius + 0.3), 'game');
    });
  };
  const worst = (row, ax, az) => Math.max(...row.map((p) => (p.x - L.pos.x) * ax + (p.z - L.pos.z) * az));
  g.row = null;
  let bestS = Infinity;
  for (const side of sides) {
    const row = rowAt(side), a = worst(row, ux, uz), b = worst(row, vx, vz);
    if (a < -0.3 && b < 0.3) { g.row = row; break; }
    const sc = Math.max(a + 0.3, 0) + Math.max(b - 0.3, 0);
    if (sc < bestS) { bestS = sc; g.row = row; }
  }
  g.go('station');
}

/** Distance from p to the segment q–r (on the ground). */
function segDist(p, q, r) {
  const ex = r.x - q.x, ez = r.z - q.z, l = ex * ex + ez * ez || 1;
  const u = Math.max(0, Math.min(1, ((p.x - q.x) * ex + (p.z - q.z) * ez) / l));
  return Math.hypot(p.x - q.x - ex * u, p.z - q.z - ez * u);
}

// the end, the same beat for everybody: nobody loses -------------------------------------
/** Tag: both flop down, pant, giggle, then a nuzzle and hearts. Follow: a cheer all together, then the leader nuzzles the first in line. */
function endBeat(g, G) {
  const P = g.players, [a, b] = g.kind === 'tag' ? [g.runner, g.it] : [g.lead, g.line[0]];
  if (g.n === 0) {
    g.n = 1;
    if (g.kind === 'tag') for (const x of P) { G.fx.puff(new V3(x.pos.x, 0.1, x.pos.z), 4, 0xe9dfc4, 0.5 + x.radius * 0.3); x.say('happy'); }
    else for (const x of P) x.play('cheer', true);
    G.audio.sfx('plop');
  } else if (g.n === 1 && g.bt > 1.2) {
    g.n = 2;
    if (g.kind === 'tag') for (const x of P) x.play('giggle', true);
  } else if (g.n === 2 && g.bt > 2.3) {
    g.n = 3;
    a.facePoint(b.pos); b.facePoint(a.pos);
    a.play('nuzzle', true); b.play('nuzzle', true);
    G.fx.hearts(a.centre(_v).lerp(b.centre(_w), 0.5).setY(Math.min(a.bubbleAnchor(_u).y, b.bubbleAnchor(_w).y)), 4);
  } else if (g.n === 3 && g.bt > 4) g.end(g.why ?? 'done');
}

/** How each one sits (tag) or stands (follow) at the end: still, panting after tag, looking at its friend. */
function endPose(g, a, other, P) {
  a.target = null;
  if (g.kind === 'tag') {
    P.sit = 1; P.lidL = 0.6;
    if (!a.jawShut) P.jaw = 0.3 + 0.2 * Math.sin(g.t * 8); // (panting)
    if (g.bt < 0.3) P.squash = -0.1; // (flop!)
  }
  if (other && other !== a) { a.lookTarget = other.bubbleAnchor(g.lookAt.get(a)); a.lookTime = 0.3; }
}

const _v = new V3(), _w = new V3(), _u = new V3();

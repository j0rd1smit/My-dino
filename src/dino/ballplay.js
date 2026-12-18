// Ball play (#68): what a dinosaur does with the ball the child threw, once it has caught up
// with it. Sometimes it brings it straight back (Actor._carryHome); sometimes it keeps playing
// on its own for a while first – a kick and its own chase, a nose push across the grass, a
// pounce, bouncing it on its nose, or a friend joins and they kick it to and fro – and then
// it brings it back, or leaves it lying and trots off. Something to watch, nothing to do:
// a new throw, a stroke or a call, the night, or any close-up (its own or another dinosaur's)
// end it.
//
// The player is in state 'ballplay' (actor.bp is its plan), a friend in state 'ballmate'
// (actor.mate = the player). The ball stays claimed by the player (ball.claimedBy), so the
// dribblers and the fetch finder leave it alone; while it is pushed or bounced on a nose its
// position is set here (ball.puppet). How it works: notes/architecture.md, "Ball play".
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** How often it plays on instead of bringing the ball straight back, and how often it brings it back after playing. */
export const PLAY_ON = 0.5, BRING_AFTER = 0.65;
const MOVES = ['kick', 'nose', 'pounce', 'juggle'];
const BIG_MOVES = ['kick', 'nose', 'pounce'];

/**
 * The fetcher has caught up with the ball. Returns true if it plays on (state 'ballplay');
 * false: bring it straight back (the caller carries it home). game.ballChoice ('bring' |
 * 'play' | 'friend') fixes the choice for tests.
 */
export function startBallPlay(a, b, { big = false } = {}) {
  const G = a.game, force = big ? G.bigChoice : G.ballChoice;
  if ((!big && force === 'bring') || G.night || a.data.ouch || G.mode !== 'play' || G.zone) return false;
  if (!big && !force && Math.random() >= PLAY_ON) return false;
  const n = force ? 2 : Math.random() < 0.5 ? 2 : 3;
  let moves = [];
  // (the big ball is far too big for a nose to bounce it on, and two pass it in a game of their own: together.js)
  const kinds = big ? BIG_MOVES : MOVES;
  for (let i = 0; i < n; i++) moves.push(pick(kinds.filter((m) => m !== moves[i - 1])));
  // a friend comes and joins in, now and then (once per game, and only if somebody is free)
  if (!big && (force === 'friend' || (!force && Math.random() < 0.35))) moves.splice(Math.min(1, moves.length), 0, 'friend');
  let end = big ? 'leave' : force ? 'bring' : Math.random() < BRING_AFTER ? 'bring' : 'leave';
  if (typeof force === 'object' && force) { moves = [...force.moves]; end = big ? 'leave' : force.end ?? 'bring'; } // (tests: { moves: ['kick', …], end: 'leave', passes: 2, cap: 90 })
  a.bp = { moves, i: -1, phase: '', t: 0, total: 0, end, mate: null, log: [], wantPasses: force?.passes, cap: force?.cap ?? (big ? 30 : 40), big };
  b.claimedBy = a; b.carrier = null; b.thrown = false; b.waitT = 0; b.puppet = null;
  a.toy = b;
  a.stop(); a.setState('ballplay');
  a.lookTarget = b.pos; a.lookTime = 1e9;
  a.say('chirp');
  // the first time it plays with what he threw: that was fun (a ball wish he brought is paid by the wish). The big ball
  // pays only what he did (brought or flicked it, in the last 30 s), once; one that plays with it by itself is watched
  if (!big) { if (!G.wishes.did(a, 'play', 'ball')) a.reward('play', 1, 36); }
  else if (b.byChild) { b.byChild = false; if (G.time - b.byAt < 30) { b.paidAt = G.time; if (!G.wishes.did(a, 'play', 'bigball')) a.reward('play', 1, 36); } }
  next(a);
  return true;
}

/** The ball and its player are still together? (A new throw, any close-up – its own or another's –, the night end it.) */
function lost(a) {
  const b = a.toy, G = a.game;
  return !a.bp || !b || b.gone || b.claimedBy !== a || b.carrier || G.night || a.frozen || G.mode !== 'play' || !!G.zone;
}

/** On to the next move (or the end). */
function next(a) {
  const P = a.bp, b = a.toy;
  b.puppet = null;
  P.i++; P.t = 0; P.mt = 0;
  const m = P.moves[P.i];
  if (m === 'friend' && !callFriend(a)) { next(a); return; } // (nobody free: the next thing)
  P.move = m ?? 'end';
  P.phase = m ? 'line' : 'end';
  P.log.push(P.move);
  if (!m) { // done playing: bring it back, or leave it here and trot off
    if (P.end === 'bring') { P.phase = 'fetch'; a.run = true; }
    return;
  }
  P.dir = m === 'nose' ? noseDir(a, b) : kickDir(a, b);
}

/** Which way to nose it along: where there is the most grass ahead of it, rather on than back. */
function noseDir(a, b) {
  const fx = b.pos.x - a.pos.x, fz = b.pos.z - a.pos.z, f = Math.atan2(fx, fz);
  let best = null, bs = -1;
  for (let k = 0; k < 12; k++) {
    const ang = f + (k / 12) * TAU, d = new V3(Math.sin(ang), 0, Math.cos(ang));
    const r = room(a.game, b.pos, d), s = (r >= 1.2 ? r : r * 0.2) * (1 + 0.4 * Math.cos(ang - f)) * rand(0.85, 1.15);
    if (s > bs) { bs = s; best = d; }
  }
  return best;
}

/**
 * Which way to send the ball: towards somewhere in the park, away from the edge, and mostly on
 * from where the dinosaur stands (it is behind the ball already, and the game goes on, not back).
 */
function kickDir(a, b) {
  const G = a.game, B = G.world.bounds;
  const fx = b.pos.x - a.pos.x, fz = b.pos.z - a.pos.z, fl = Math.hypot(fx, fz) || 1;
  let best = null, bs = -1e9;
  for (let k = 0; k < 10; k++) {
    const p = G.world.randomPoint(Math.random, 1.2);
    const dx = p.x - b.pos.x, dz = p.z - b.pos.z, l = Math.hypot(dx, dz);
    if (l < Math.min(2, B.rx * 0.6)) continue;
    const s = (dx * fx + dz * fz) / (l * fl) + Math.min(l, 4) * 0.15 + Math.random() * 0.8; // (and room to roll)
    if (s > bs) { bs = s; best = new V3(dx / l, 0, dz / l); }
  }
  if (best) return best;
  const l = Math.hypot(b.pos.x, b.pos.z) || 1;
  return new V3(-b.pos.x / l, 0, -b.pos.z / l); // (towards the middle)
}

/** How far it can go from p the way of dir before the edge of the park (0.6 m in from it) or a trampoline (up to 4 m). */
export function room(G, p, dir) {
  for (let d = 0.25; d <= 4; d += 0.25) {
    _r.set(p.x + dir.x * d, 0, p.z + dir.z * d);
    if (G.world.clamp(_t.copy(_r), 0.6).distanceTo(_r) > 0.01) return d - 0.25;
    for (const t of G.items.tramps) if (!t.gone && Math.hypot(_r.x - t.pos.x, _r.z - t.pos.z) < t.radius + 0.3) return d - 0.25; // (the trampoline is an edge too)
  }
  return 4;
}

/** Where to stand to push or kick the ball the way of dir: behind it, nose at the ball. */
export function behind(a, b, dir, out = new V3()) {
  const back = a.reach * 0.85 + b.radius;
  return a.game.world.clamp(out.set(b.pos.x - dir.x * back, 0, b.pos.z - dir.z * back), a.radius * 0.5);
}

/**
 * Walk (or run) towards p; true once it is there and facing the way of dir. Already with its
 * nose at the ball it only turns round (not walk round the ball and back again). keep: dir may
 * not change (a pass to the friend).
 */
export function lineUp(a, p, dir, near = 0.35, keep = false, b = a.toy ?? a.mate?.toy) {
  let atBall = b && noseAt(a, b, 0.3);
  let face = Math.atan2(dir.x, dir.z);
  if (atBall) { // (the ball is not in front, the way it should go: then it goes the way the dinosaur faces, if there is room;
    // else a sideways bump, with a look at the ball; passing to a friend, round it after all)
    const tx = b.pos.x - a.pos.x, tz = b.pos.z - a.pos.z, tl = Math.hypot(tx, tz) || 1;
    if ((tx * dir.x + tz * dir.z) / tl < 0.4) {
      _u.set(tx / tl, 0, tz / tl);
      if (keep) atBall = false;
      else if (room(a.game, b.pos, _u) >= 1.2) { dir.copy(_u); face = Math.atan2(dir.x, dir.z); }
      else face = Math.atan2(_u.x, _u.z);
    }
  }
  // (a spot it cannot quite get to – the edge, somebody in the way: where it stands will do)
  const S = a.bpStall ??= { best: 1e9, at: 0, last: -1, px: 0, pz: 0 }, d = a.distTo(p), now = a.game.time;
  if (now - S.last > 0.3 || Math.hypot(p.x - S.px, p.z - S.pz) > 0.6) { S.best = 1e9; S.at = now; S.px = p.x; S.pz = p.z; } // (a new line-up; or the ball rolled on, so the spot moved: walking after it again is no stall)
  S.last = now;
  if (d < S.best - 0.05) { S.best = d; S.at = now; }
  if (!atBall && d > near && now - S.at < 0.8) { a.target = (a.bpSpot ??= new V3()).copy(a._reachable(p)); a.arriveR = 0.12; a.run = d > 1.2; return false; }
  a.target = null;
  a.faceTo = face;
  return Math.abs(angDiff(face, a.heading)) < 0.45;
}

/** Is its snout at the ball (within this much)? */
export function noseAt(a, b, slack) {
  const m = a.mouthPos(_r);
  return Math.hypot(m.x - b.pos.x, m.z - b.pos.z) < b.radius + slack && b.pos.y < b.radius + 0.5;
}

/** Lined up – and is the ball really at its nose? (Else it goes the straight way, from where it stands.) */
function there(a, b, P) {
  if (noseAt(a, b, 0.6)) return true;
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
  P.dir.set(dx / l, 0, dz / l);
  return false;
}

/** Taking long to get round the ball (something in the way): then the other way – from where it stands. (Returns false: not done yet.) */
function reAim(a, b, P) {
  if (P.t < 4) return false;
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
  _u.set(dx / l, 0, dz / l);
  if (room(a.game, b.pos, _u) >= 1.2) P.dir.copy(_u); // (towards the edge: the way it was, it just goes on trying)
  P.t = 2;
  return false;
}

/** Run after the rolling ball until it has (nearly) stopped and the nose is at it. */
function chase(a, b) {
  a.target = (a.bpSpot ??= new V3()).copy(a._reachable(b.pos)); a.arriveR = a.reach * 0.6; a.run = true;
  const sp = Math.hypot(b.vel.x, b.vel.z);
  return sp < 1.1 && b.pos.y < b.radius + 0.4 && a.distTo(b.pos) < a.reach + b.radius + 0.35;
}

/** The kick: off it goes, with a boing, and the dinosaur is delighted. */
export function kick(a, b, dir, speed, up) {
  const G = a.game;
  b.puppet = null;
  b.kick(dir.x, dir.z, speed, up);
  b.idle = 0;
  G.audio.sfx('boing', { gain: 0.8 });
  G.fx.stars(b.pos, 2);
  a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.08);
  if (Math.random() < 0.5) a.say('giggle');
}

/** Every frame while it plays (Actor._behave, state 'ballplay'). */
export function ballPlayStep(a, dt, Pose) {
  const G = a.game, b = a.toy, P = a.bp;
  if (lost(a)) { quit(a); return; }
  P.t += dt; P.total += dt; P.mt = (P.mt ?? 0) + dt;
  Pose.tailWag = 1;
  a.lookTarget = b.pos; a.lookTime = 0.5;
  if (P.total > P.cap && P.move !== 'end') { P.i = P.moves.length - 1; P.mate && dropMate(a, false); next(a); return; } // (enough – 40 s, two or three moves fit in it: on to the end)
  // (every move ends: one that cannot get going – the ball somewhere awkward – is given up after 12 s, the passing game after 20 s)
  if (P.move !== 'end' && P.mt > (P.move === 'friend' ? 20 : 12)) { b.puppet = null; P.mate && dropMate(a, P.passes > 0); next(a); return; }
  switch (P.move) {
    case 'kick': // a kick, and off it runs after it: its own chase
      if (P.phase === 'line') {
        if (reAim(a, b, P) || (lineUp(a, behind(a, b, P.dir, _v), P.dir) && there(a, b, P))) {
          if (a.spec.ballBonk) { P.phase = 'bonk'; P.t = 0; a.target = null; } // (the dome instead of a foot: below)
          else { kick(a, b, P.dir, rand(3.2, 4.6), rand(2.2, 3.6)); P.phase = 'chase'; P.t = 0; }
        }
      } else if (P.phase === 'bonk') { // the Pachycephalosaurus (#111): head down, the dome to the ball, a wiggle … two little steps, BONK, a hop
        const k = Math.min(1, P.t / 0.3);
        Pose.lookPitch = 0.75 * k; Pose.bodyPitch = -0.2 * k; Pose.tailLift = 1; Pose.wiggle = P.t < 0.55 ? 0.8 : 0;
        if (P.t > 0.55) a.pos.addScaledVector(P.dir, dt * 0.7);
        if (P.t > 0.85) { kick(a, b, P.dir, rand(3.2, 4.4), rand(2.8, 3.8)); a.play('hop'); P.phase = 'chase'; P.t = 0; }
      } else if (chase(a, b) && P.t > 0.6) next(a);
      else if (P.t > 9) next(a);
      break;
    case 'pounce': // a crouch with a wiggle, a jump – and the ball squirts away
      if (P.phase === 'line') {
        // (a little way off the ball, on its own side of it, facing it: from there it leaps)
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
        P.dir.set(dx / l, 0, dz / l);
        const off = a.reach + b.radius + 0.55, spot = _v.set(b.pos.x - P.dir.x * off, 0, b.pos.z - P.dir.z * off);
        const far = l - off;
        if (Math.abs(far) < 0.35 || P.t > 5) { a.target = null; a.faceTo = Math.atan2(P.dir.x, P.dir.z); if (Math.abs(angDiff(a.faceTo, a.heading)) < 0.35) { P.phase = 'crouch'; P.t = 0; } }
        else { a.target = (a.bpSpot ??= new V3()).copy(a._reachable(spot)); a.arriveR = 0.12; a.run = far > 1.2; }
      } else if (P.phase === 'crouch') {
        Pose.crouch = 1; Pose.tailLift = 0.8; Pose.wiggle = 0.6; Pose.lookPitch = 0.1;
        if (P.t > 0.9) { P.phase = 'jump'; P.t = 0; a.play('pounce', true); a.say('happy'); }
      } else if (P.phase === 'jump') {
        a.pos.addScaledVector(P.dir, dt * (P.t < 0.32 ? 0.55 / 0.32 : P.t < 0.6 ? 0.5 : 0)); // (the leap carries it forward: the nose lands on the ball)
        if (!P.hit && P.t > 0.32) { // it lands on it: off it squirts, a little to one side
          P.hit = true;
          const s = rand(-0.5, 0.5), c = Math.cos(s), n = Math.sin(s);
          if (noseAt(a, b, 0.9)) { kick(a, b, _w.set(P.dir.x * c + P.dir.z * n, 0, P.dir.z * c - P.dir.x * n), rand(2.4, 3.4), rand(2.8, 3.8)); G.fx.puff(b.pos.clone().setY(0.1), 4, 0xffffff, 0.5); }
        }
        if (P.t > 0.8) { P.hit = false; P.phase = 'chase'; P.t = 0; }
      } else if (chase(a, b) && P.t > 0.5) next(a);
      else if (P.t > 9) next(a);
      break;
    case 'nose': // nosing it along the grass, head down, the ball rolling in front of its snout
      if (P.phase === 'line') {
        if (reAim(a, b, P) || (lineUp(a, behind(a, b, P.dir, _v), P.dir, 0.35, true) && there(a, b, P))) {
          P.phase = 'push'; P.t = 0;
          // straight on the way it faces now (the ball is in front of its nose), as far as the park allows
          P.dir.set(Math.sin(a.heading), 0, Math.cos(a.heading));
          const L = Math.min(room(G, b.pos, P.dir) - 0.2, rand(1.8, 3.2)); // (a small park: a short push)
          if (L < 0.8) { P.phase = 'push'; P.t = 9; } // (no room that way after all: just the nudge)
          else {
            a.target = a._reachable(a.pos.clone().addScaledVector(P.dir, L)); a.arriveR = 0.3; a.run = false;
            b.puppet = { by: a, fn: (ball) => { // (onto the nose in a moment, not in one jump)
              const from = _t.copy(ball.pos);
              ball.nose(a); G.world.clamp(ball.pos, ball.radius);
              if (P.t < 0.4) { ball.pos.lerpVectors(from, ball.pos, 0.25); ball.pos.y = ball.radius; }
            } };
          }
        }
      } else if (P.phase === 'push') {
        Pose.headDown = 0.55; Pose.lookPitch = 0.12; Pose.tailLift = 0.7;
        if (!a.target || a.distTo(a.target) < 0.4 || P.t > 3.2) { // a last nudge: it rolls on a little
          b.puppet = null;
          b.vel.set(Math.sin(a.heading) * 1.8, 0.6, Math.cos(a.heading) * 1.8);
          G.audio.sfx('bounce', { gain: 0.5 });
          P.phase = 'chase'; P.t = 0; a.target = null;
        }
      } else if (chase(a, b) && P.t > 0.4) next(a);
      else if (P.t > 6) next(a);
      break;
    case 'juggle': // bouncing it on its nose: boing, boing, boing – and a last bump sends it off
      if (P.phase === 'line') {
        { const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz); if (l > 0.3) P.dir.set(dx / l, 0, dz / l); } // (from wherever it stands: a nose bounce has no way to go, and the far side of a ball at the fence is outside it)
        let go = lineUp(a, behind(a, b, P.dir, _v), P.dir) && there(a, b, P);
        if (!go && P.t > 4) { // (still not there: near enough, the ball hops up onto its nose all the same; else it walks again, #105)
          if (a.distTo(b.pos) < a.reach + b.radius + 1.2) go = true;
          else { P.t = 2; if (a.bpStall) a.bpStall.last = -1; }
        }
        if (go) {
          P.phase = 'up'; P.t = 0; P.n = 0; P.from = b.pos.clone(); a.target = null;
          b.puppet = { by: a, fn: (ball) => juggle(a, ball) };
          G.audio.sfx('boing', { gain: 0.7 });
        }
      } else {
        // the head follows the ball up and down; a little nod at every bump
        const T = 0.62, u = (P.t % T) / T;
        Pose.lookPitch = -0.28 - 0.12 * Math.sin(u * Math.PI); Pose.tailLift = 0.8; Pose.jaw = 0.2;
        if (u < 0.12) Pose.lookPitch += 0.15;
        if (Math.floor(P.t / T) > P.n) {
          P.n++;
          G.audio.sfx('boing', { gain: 0.6 }); G.fx.stars(b.pos, 1);
          if (P.n >= 3) { // the last one: off it goes
            const d = new V3(Math.sin(a.heading), 0, Math.cos(a.heading));
            kick(a, b, d, rand(2.2, 3), rand(3.4, 4.2));
            a.play('hop');
            P.move = 'juggled'; P.log.push('juggled'); P.phase = 'chase'; P.t = 0; // (logged: a short phase, a look now and then missed it)
          }
        }
      }
      break;
    case 'juggled':
      if (chase(a, b) && P.t > 0.8) next(a);
      else if (P.t > 9) next(a);
      break;
    case 'friend':
      passing(a, dt, Pose);
      break;
    case 'end':
      if (P.phase === 'fetch') { // back to the ball, pick it up (or nose it), off home with it
        a.target = a._reachable(b.pos); a.arriveR = a.reach * 0.5; a.run = true;
        if (Math.hypot(b.vel.x, b.vel.z) < 1.5 && a.distTo(b.pos) < a.reach + b.radius + 0.3 && b.pos.y < b.radius + 0.4) {
          a.bp = null; b.puppet = null; b.carrier = a; b.claimedBy = null;
          a._carryHome(b, 'ball');
        } else if (P.t > 12) quit(a);
      } else { // leave it: a happy hop beside it, and off to do something else
        a.target = null;
        if (!P.hopped) { P.hopped = true; a.faceCamera(); a.play('cheer', true); }
        if (P.t > 1.6) { leave(a); a.goTo(a._freeSpot(), { then: () => { a.faceCamera(); a.setState('idle'); a.idleFor = 1.5; } }); }
      }
      break;
    default: quit(a);
  }
}

/** The ball on the nose: it pops up, falls back onto the snout, pops up again. */
function juggle(a, b) {
  const P = a.bp, m = a.mouthPos(_w), head = a.model.dims.headLen * a.model.scale;
  const T = 0.62, u = (P.t % T) / T, h = 0.25 + head * 0.5;
  _w.set(m.x + Math.sin(a.heading) * head * 0.1, m.y + head * 0.15 + b.radius + h * 4 * u * (1 - u), m.z + Math.cos(a.heading) * head * 0.1);
  if (P.t < 0.3) b.pos.lerp(_w, 0.25); else b.pos.copy(_w); // (it hops up onto the nose; no jump)
  b.vel.set(0, 0, 0);
  b.mesh.rotation.x += 0.12;
}

/** Let go of the ball: just a ball again (the dribblers may have it in a moment). */
function leave(a) {
  const b = a.toy;
  if (a.bp?.mate) dropMate(a, false);
  a.bp = null; a.toy = null;
  if (b && b.claimedBy === a) { b.claimedBy = null; b.puppet = null; b.thrown = false; b.waitT = 3; b.idle = 0; }
}

/** Its state was changed from outside (petted, called, put to bed …): let go of the ball and the friend. */
export function endBallPlay(a) { leave(a); }

/** Interrupted (or lost the ball): stop playing, nothing else. */
function quit(a) {
  leave(a);
  if (a.state === 'ballplay') { a.stop(); a.setState('idle'); a.idleFor = 0.6; }
}

// ------------------------------------------------------------------ a friend joins in
/** Somebody free nearby comes running to play too. Returns false if nobody is. */
function callFriend(a) {
  const G = a.game, b = a.toy;
  if (G.mode !== 'play' || G.zone) return false;
  const free = G.actors.filter((o) => o !== a && !o.removed && !o.asleep && !o.frozen && !o.script && !o.watching && !o.data.ouch
    && !G.wishes.of(o) && !o.emote && ['idle', 'walk', 'sit'].includes(o.state) && o.distTo(b.pos) < 9);
  if (!free.length) return false;
  const f = free.reduce((m, o) => (o.distTo(b.pos) < m.distTo(b.pos) ? o : m));
  a.bp.mate = f;
  f.mate = a;
  f.stop(); f.setState('ballmate');
  f.say('chirp');
  f.lookTarget = b.pos; f.lookTime = 1e9;
  // its spot: a few metres from the ball, rather on the far side from the player, inside the park
  // (in a small park, or with the ball by the edge, wherever there is the most room)
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
  const R = 2.2 + (a.radius + f.radius) * 0.8;
  let spot = null, bs = -1e9;
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * TAU, ux = Math.sin(ang), uz = Math.cos(ang);
    const p = f._reachable(G.world.clamp(new V3(b.pos.x + ux * R, 0, b.pos.z + uz * R), f.radius + 0.3)); // (not on the trampoline either)
    const s = p.distanceTo(b.pos) + 0.6 * (ux * dx + uz * dz) / l;
    if (s > bs) { bs = s; spot = p; }
  }
  f.mateSpot = spot;
  a.bp.passes = 0; a.bp.want = a.bp.wantPasses ?? 3 + Math.floor(Math.random() * 3); a.bp.kicker = a; a.bp.kicked = false;
  return true;
}

/** The passing game: whoever's turn it is goes to the ball and kicks it to the other one. */
function passing(a, dt, Pose) {
  const P = a.bp, b = a.toy, f = P.mate, G = a.game;
  if (!f || f.removed || f.frozen || f.state !== 'ballmate' || f.mate !== a) { dropMate(a, false); next(a); return; }
  if (P.phase === 'line') { // the friend comes over; the player waits at the ball
    a.target = null; a.facePoint(f.pos);
    if (f.distTo(f.mateSpot) < 0.6 || P.t > 7) { P.phase = 'pass'; P.t = 0; P.kicker = a; P.kicked = false; f.play('hop'); }
    return;
  }
  const K = P.kicker, R = K === a ? f : a;
  if (P.kicked) { // the ball rolls to the other one: it stops it, and it is its turn
    const sp = Math.hypot(b.vel.x, b.vel.z);
    if (R === a) { if (sp < 1.2) { a.target = (a.bpSpot ??= new V3()).copy(a._reachable(b.pos)); a.arriveR = a.reach * 0.6; a.run = true; } else a.target = null; } // (it goes to meet a ball that stops short)
    if ((P.t > 0.5 && noseAt(R, b, 0.5)) || (sp < 0.3 && P.t > 0.8) || P.t > 5) {
      if (noseAt(R, b, 0.6)) { b.vel.multiplyScalar(0.15); R.play('hop'); G.fx.hearts(R.bubbleAnchor(), 1); }
      P.kicker = R; P.kicked = false; P.t = 0;
      if (P.passes >= P.want) { dropMate(a, true); next(a); }
    }
    return;
  }
  // its turn: behind the ball, facing the other one, kick it over
  const to = _w.set(R.pos.x - b.pos.x, 0, R.pos.z - b.pos.z), D = to.length() || 1;
  to.divideScalar(D);
  const go = lineUp(K, behind(K, b, to, _v), to, 0.4, true);
  if (go || (P.t > 4 && noseAt(K, b, 0.6))) {
    K.target = null;
    const d = Math.max(0.5, D - R.reach - b.radius);
    kick(K, b, to.clone(), clamp(d * 1.5 + 0.6, 2, 6), 1.2); // (it rolls about speed / 1.4 m on the grass: Ball.update)
    P.passes++; P.kicked = true; P.t = 0;
  }
  void Pose;
}

/** The friend goes back to what it was doing (played: a cheer and a heart first). */
function dropMate(a, played) {
  const f = a.bp?.mate;
  if (a.bp) a.bp.mate = null;
  if (!f || f.mate !== a) return;
  f.mate = null; f.mateSpot = null;
  if (f.state !== 'ballmate') return;
  f.stop(); f.setState('idle'); f.idleFor = played ? 2 : 0.5;
  if (played) {
    f.faceCamera(); f.play('cheer', true);
    a.game.fx.hearts(f.bubbleAnchor(), 2);
    f.data.needs.fun = Math.min(1, f.data.needs.fun + 0.25);
    f.reward('play', 1, 36);
  }
}

/** Every frame for the friend (Actor._behave, state 'ballmate'): to its spot, then wherever the game needs it. */
export function ballMateStep(f, dt, Pose) {
  const a = f.mate, P = a?.bp, b = a?.toy;
  if (!a || a.removed || a.state !== 'ballplay' || !P || P.mate !== f || !b || f.game.night) { f.mate = null; f.mateSpot = null; f.stop(); f.setState('idle'); f.idleFor = 0.5; return; }
  Pose.tailWag = 1;
  f.lookTarget = b.pos; f.lookTime = 0.5;
  if (P.phase === 'pass' && P.kicker === f && !P.kicked) return; // (passing() steers it to the ball)
  // waiting for the ball: on its spot (it moves a little to meet a ball that stops short)
  const sp = Math.hypot(b.vel.x, b.vel.z);
  const goal = P.phase === 'pass' && P.kicked && P.kicker === a && sp < 1.2 && f.distTo(b.pos) < 4 ? b.pos : f.mateSpot; // (it goes to meet a ball that stops short)
  if (f.distTo(goal) > 0.35) { f.target = f._reachable(goal); f.arriveR = 0.25; f.run = f.distTo(goal) > 1.5; }
  else { f.target = null; f.facePoint(b.pos); }
  void dt;
}

const _v = new V3(), _w = new V3(), _u = new V3(), _r = new V3(), _t = new V3();

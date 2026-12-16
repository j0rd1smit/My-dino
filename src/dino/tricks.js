// The body tricks of the close-up (#46, made big in #83): give a paw and sit. Each has a start
// (a wiggle or a hop), a held peak (long enough to be seen from across the room) and a finish
// (it lets go with a bounce). The poses themselves are per species and solved in model.js
// (spec.paw, spec.sit); this file only says what happens when. Pure: it writes pose targets and
// returns how high to hop, so the lab can show any moment of it (dev/lab.html?trick=paw&t=1.5).

/** Every trick there is, each a picture in the close-up's play row (#46, speak #71, roll and bow #83). */
export const TRICKS = ['paw', 'sit', 'spin', 'speak', 'roll', 'bow'];
/** The two body tricks a species does when spec.tricks does not say otherwise. */
const BODY = ['paw', 'sit'];

/** The tricks this species does, in the play row's order: its two body tricks (spec.tricks), spin and speak. */
export function tricksOf(spec) { return [...(spec?.tricks ?? BODY), 'spin', 'speak']; }

/** A trick this species does not do (a wish made elsewhere, a test) → the one it does in its place. */
export function trickFor(spec, kind) {
  const own = tricksOf(spec);
  if (own.includes(kind)) return kind;
  const i = BODY.indexOf(kind);
  return i >= 0 ? own[i] : own[0];
}

/** How long each trick takes (seconds of game time). */
export const TRICK_TIME = { paw: 4.4, sit: 4.4, spin: 2.4, speak: 3, roll: 4.6, bow: 4.4 };
/** When the pose is reached: the moment of the sparkle ("look, it did it!"). */
export const TRICK_PEAK = { paw: 1.0, sit: 1.35, roll: 1.5, bow: 1.2 };

const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/**
 * Pose targets for a body trick at time t (seconds since it began).
 * @param {object} P pose targets (model.pose)
 * @param {'paw'|'sit'|'roll'|'bow'} kind
 * @param {number} t
 * @param {{ five?: boolean, dur?: number, bow?: number }} o five: the child gave the high five; bow: how far it bows (radians, spec.bow)
 * @returns {number} hop height as a share of the actor's hop height (0 = on the ground)
 */
export function trickPose(P, kind, t, o = {}) {
  const dur = o.dur ?? TRICK_TIME[kind];
  const end = dur - t;
  if (kind === 'paw') {
    // ready (a little bounce on the spot) … paw up high, held out to the child with a small wave … down, a hop
    const up = ramp(t, 0.3, 0.75) * ramp(end, 0.75, 1.05);
    const hold = up * ramp(t, 0.9, 1.3);
    P.paw = up * (o.five ? 0.85 : 1 - 0.08 * hold * (0.5 + 0.5 * Math.sin(t * 6)));
    P.squash = t < 0.35 ? 0.07 * Math.sin((t / 0.35) * Math.PI) : 0;
    P.headTilt = 0.3 * up;
    P.lookPitch = -0.12 * up;
    P.jaw = 0.3 * up; P.lidL = 0.45 * up; P.tailWag = 1;
    return end < 0.7 && end > 0.15 ? Math.sin(((0.7 - end) / 0.55) * Math.PI) * 0.45 : 0; // (and done: a happy hop)
  }
  if (kind === 'sit') {
    // a hop … down on its bottom, a settling bounce, sitting up proud with the tail sweeping … up again
    const down = ramp(t, 0.45, 0.6) * ramp(end, 0.55, 0.85);
    P.sitUp = down;
    const settle = t > 1.05 && t < 1.45 ? Math.sin(((t - 1.05) / 0.4) * Math.PI) : 0;
    P.squash = -0.06 * settle;
    const proud = ramp(t, 1.1, 1.5) * ramp(end, 0.6, 0.9);
    P.lookPitch = -0.28 * proud; P.lidL = 0.55 * proud; P.jaw = 0.18 * proud; P.tailWag = 1;
    P.wiggle = t < 0.45 ? 0.6 : 0;
    return t > 0.08 && t < 0.45 ? Math.sin(((t - 0.08) / 0.37) * Math.PI) * 0.4 : 0; // (the hop before it sits)
  }
  if (kind === 'roll') {
    // a wiggle … over onto its back, legs pedalling in the air, belly up for a tickle … back onto its feet with a hop
    const over = ramp(t, 0.35, 0.5) * ramp(end, 0.7, 1.0);
    P.roll = over;
    P.squash = t < 0.35 ? 0.06 * Math.sin((t / 0.35) * Math.PI) : 0;
    P.wiggle = t < 0.35 ? 0.8 : 0;
    P.jaw = 0.35 * over; P.lidL = 0.6 * over; P.tailWag = 1;
    return end < 0.55 && end > 0.1 ? Math.sin(((0.55 - end) / 0.45) * Math.PI) * 0.4 : 0;
  }
  if (kind === 'bow') {
    // standing tall ("ahem") … a deep bow: chest down, tail up high, eyes on the child … up again, a hop
    const tall = ramp(t, 0, 0.3) * (1 - ramp(t, 0.4, 0.8));
    const down = ramp(t, 0.45, 1.0) * ramp(end, 0.75, 1.2);
    const k = down * down * (3 - 2 * down);
    P.bodyPitch = 0.1 * tall - (o.bow ?? 0.55) * k;
    P.tailLift = 1;
    P.lookPitch = -0.15 * tall - 0.6 * k;
    P.armWave = 0.35 * k; P.jaw = 0.2 * k; P.lidL = 0.55 * k; P.tailWag = 1 - 0.5 * k;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.35 : 0;
  }
  return 0;
}

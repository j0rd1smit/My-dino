// Species definitions: pure data describing each dinosaur's adult shape.
// build.js turns these into geometry; applyAge() below morphs them into
// baby / kid proportions.
//
// spine  : [z, y, halfWidth, halfHeightUp, halfHeightDown?] from tail tip → head joint
//          (design units: the hip joint is roughly 1 unit above the ground)
// hip / chest : index into `spine` where the pelvis / shoulders sit
// head.st: [t, halfWidth, top, bottom] along the skull (t = 0 back … 1 snout tip)
// limbs  : segs = [relative length, rest angle in degrees (+ = forward)] hip → foot
// See notes/dino-builder.md for the full parameter guide.

const meat = 'meat', plants = 'plants', fish = 'fish';

export const SPECIES = {
  trex: {
    id: 'trex',
    diet: meat,
    likes: ['meat', 'fish'],
    scale: 1.5,
    sq: 2.3,
    spine: [
      [-2.05, 0.97, 0.012, 0.015],
      [-1.62, 1.0, 0.04, 0.05],
      [-1.2, 1.03, 0.075, 0.095],
      [-0.8, 1.06, 0.115, 0.15],
      [-0.4, 1.08, 0.175, 0.22, 0.23],
      [0.0, 1.08, 0.245, 0.28, 0.33],
      [0.34, 1.05, 0.275, 0.29, 0.37],
      [0.66, 1.08, 0.25, 0.27, 0.34],
      [0.9, 1.17, 0.2, 0.22, 0.26],
      [1.04, 1.31, 0.165, 0.18, 0.2],
      [1.14, 1.42, 0.145, 0.15, 0.16],
      [1.24, 1.48, 0.13, 0.13, 0.14],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.68, pitch: 8, sq: 2.8,
      st: [
        [0.0, 0.14, 0.15, 0.15],
        [0.12, 0.178, 0.185, 0.2],
        [0.3, 0.19, 0.195, 0.23],
        [0.46, 0.158, 0.16, 0.215],
        [0.66, 0.135, 0.145, 0.19],
        [0.85, 0.125, 0.135, 0.165],
        [0.95, 0.105, 0.11, 0.13],
        [1.0, 0.06, 0.06, 0.075],
      ],
      mouth: { hinge: 0.2, y0: -0.04, y1: -0.035, corner: 0.1, smile: 0.035, narrow: 0.9 },
      eye: { t: 0.3, y: 0.55, r: 0.048, fwd: 28 },
      teeth: { n: 9, len: 0.045, t0: 0.38 },
    },
    hind: {
      at: 5, x: 0.62, y: -0.05,
      segs: [[0.46, 38], [0.5, -34], [0.3, 24]],
      r: [0.3, 0.14, 0.07, 0.065], flat: 0.6, bulge: [0.05, 0.28, 0],
      footX: 0.85,
      foot: { type: 'toes', n: 3, len: 0.26, claw: 0.075, h: 0.055, spread: 26 },
    },
    fore: {
      at: 7.1, x: 0.78, y: -0.62, ground: false,
      segs: [[0.13, -30], [0.12, 50]],
      r: [0.05, 0.036, 0.028], bend: -1,
      foot: { type: 'hand', n: 2, claw: 0.05 },
    },
    skin: {
      palettes: [
        { base: 0x6f7a4a, back: 0x3f4a2c, belly: 0xd9cfa3, mark: 0x2c3320 },
        { base: 0x8a6a4a, back: 0x4d3a2a, belly: 0xe2d2aa, mark: 0x33251c },
        { base: 0x7d8c8a, back: 0x3e4a50, belly: 0xdcd9c4, mark: 0x2a3238 },
      ],
      pattern: 'stripes',
    },
    voice: 'roar',
  },
};

for (const s of Object.values(SPECIES)) s._maxW = Math.max(...s.spine.map((r) => r[2]));

export const SPECIES_IDS = Object.keys(SPECIES);

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Morph an adult spec into a younger one. age 0 = hatchling, 1 = adult.
 * Babies get a bigger head and eyes, shorter snout/tail/neck, chubbier body,
 * stubbier horns – the classic "baby schema" that reads as cute.
 */
export function applyAge(spec, age) {
  const a = Math.min(1, Math.max(0, age));
  if (a >= 0.999) return spec;
  const k = 1 - a; // babyness
  const s = structuredClone(spec);
  const hipZ = spec.spine[spec.hip][0];
  const chest = spec.spine[spec.chest];
  const tailK = lerp(1, 0.68, k), neckK = lerp(1, 0.72, k), fat = lerp(1, 1.16, k);
  s.spine = spec.spine.map((r, i) => {
    const o = r.slice();
    if (i < spec.hip) o[0] = hipZ + (r[0] - hipZ) * tailK;
    if (i > spec.chest) { o[0] = chest[0] + (r[0] - chest[0]) * neckK; o[1] = chest[1] + (r[1] - chest[1]) * neckK; }
    const end = i === 0 ? 1 : fat;
    o[2] *= end; o[3] *= end; if (o[4] != null) o[4] *= end;
    return o;
  });
  const hk = lerp(1, 1.5, k); // head grows relative to body
  const snout = lerp(1, 0.8, k);
  s.head.len = spec.head.len * hk * snout;
  s.head.st = spec.head.st.map((r) => [r[0], r[1] * hk, r[2] * hk * lerp(1, 1.06, k), (r[3] ?? r[2]) * hk]);
  s.head.mouth.y0 *= hk; s.head.mouth.y1 *= hk;
  s.head.eye.r = spec.head.eye.r * hk * lerp(1, 1.35, k);
  if (s.head.teeth) { s.head.teeth.len *= lerp(1, 0.75, k) * hk; }
  for (const limb of [s.hind, s.fore]) {
    if (!limb) continue;
    limb.r = limb.r.map((r) => r * lerp(1, 1.22, k));
    if (limb.foot.claw) limb.foot.claw *= lerp(1, 0.8, k);
    if (limb.ground === false) limb.segs = limb.segs.map(([l, ang]) => [l * lerp(1, 1.1, k), ang]);
  }
  const ek = lerp(1, 0.4, k);
  s.extras = (spec.extras ?? []).map((e) => {
    const o = structuredClone(e);
    if (o.type === 'horns') o.list.forEach((h) => { h.len *= ek * hk; h.r *= lerp(1, 0.75, k) * hk; h.x *= hk; h.y *= hk; });
    if (o.type === 'frill') { o.r *= lerp(1, 0.62, k) * hk; o.inner *= hk; if (o.studs) o.studs *= hk * 0.8; }
    if (o.type === 'plates') o.size *= lerp(1, 0.5, k);
    if (o.type === 'tailSpikes') { o.len *= ek; o.r *= lerp(1, 0.7, k); }
    if (o.type === 'club') o.r *= lerp(1, 0.6, k);
    if (o.type === 'armor') { o.size *= lerp(1, 0.8, k); if (o.spikeLen) o.spikeLen *= lerp(1, 0.6, k); }
    if (o.type === 'sail') o.h *= lerp(1, 0.45, k);
    if (o.type === 'crest') { o.path = o.path.map(([z, y], i) => (i === 0 ? [z * hk * snout, y * hk] : [lerp(o.path[0][0] * snout, z, lerp(1, 0.45, k)) * hk, lerp(o.path[0][1], y, lerp(1, 0.45, k)) * hk])); o.r0 *= hk; o.r1 *= hk; }
    if (o.type === 'fins') o.list.forEach((f) => { f.h *= ek * hk; f.len *= hk * snout; f.x *= hk; f.y *= hk; });
    if (o.type === 'quills') o.len *= lerp(1, 0.7, k);
    return o;
  });
  s.scale = spec.scale * lerp(1, 0.4, k);
  s._maxW = spec._maxW * fat;
  return s;
}

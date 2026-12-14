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

  triceratops: {
    id: 'triceratops',
    diet: plants,
    likes: ['fern', 'fruit'],
    scale: 1.25,
    sq: 2.3,
    spine: [
      [-1.5, 0.6, 0.015, 0.02],
      [-1.18, 0.72, 0.06, 0.07],
      [-0.85, 0.86, 0.12, 0.14],
      [-0.5, 0.97, 0.2, 0.22, 0.24],
      [-0.2, 1.03, 0.29, 0.29, 0.34],
      [0.0, 1.05, 0.34, 0.32, 0.4],
      [0.4, 1.01, 0.4, 0.34, 0.46],
      [0.8, 0.95, 0.36, 0.31, 0.42],
      [1.04, 0.9, 0.27, 0.25, 0.3],
      [1.2, 0.87, 0.21, 0.2, 0.22],
    ],
    hip: 5, chest: 7,
    bones: { tail: 5, spine: 2, neck: 1 },
    head: {
      len: 0.66, pitch: 20, sq: 2.4,
      st: [
        [0.0, 0.17, 0.18, 0.18],
        [0.15, 0.215, 0.225, 0.215],
        [0.36, 0.2, 0.21, 0.21],
        [0.58, 0.14, 0.155, 0.175],
        [0.78, 0.095, 0.12, 0.145],
        [0.92, 0.058, 0.075, 0.115],
        [1.0, 0.02, 0.015, 0.06],
      ],
      mouth: { hinge: 0.46, y0: -0.07, y1: -0.05, corner: 0.08, smile: 0.03, narrow: 0.88 },
      eye: { t: 0.4, y: 0.42, r: 0.04, fwd: 12 },
      beak: { t: 0.9, color: 0x8f7f5a },
      nostril: { t: 0.82, v: 0.7 },
      hatT: 0.3,
    },
    hind: {
      at: 5, x: 0.6, y: -0.25,
      segs: [[0.5, 14], [0.5, -12]],
      r: [0.21, 0.14, 0.115], flat: 0.85, bulge: [0.1, 0.05],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    fore: {
      at: 7, x: 0.68, y: -0.35,
      segs: [[0.42, -10], [0.42, 8]],
      r: [0.16, 0.115, 0.105], flat: 0.85, bend: -1, bulge: [0.08, 0.04],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    extras: [
      { type: 'frill', t: 0.1, inner: 0.15, r: 0.54, span: 120, tilt: 46, wide: 1.05, notch: 0.12, scallop: 0.035, lobes: 12, rim: 0xff9a7a, studs: 0.022 },
      { type: 'horns', list: [
        { t: 0.34, x: 0.12, y: 0.185, dir: [0.3, 0.75, 0.75], bend: [0.15, 0.1, 1], curl: 0.55, len: 0.5, r: 0.05 },
        { t: 0.74, x: 0, y: 0.125, dir: [0, 1, 0.45], len: 0.15, r: 0.042, sym: false },
      ] },
    ],
    skin: {
      palettes: [
        { base: 0x8f8468, back: 0x5c543f, belly: 0xe0d6b4, mark: 0x3d382b },
        { base: 0xa3794f, back: 0x6a4a2e, belly: 0xe8d7b0, mark: 0x4a3320 },
        { base: 0x7f8f7a, back: 0x4d5c4c, belly: 0xdfe0c4, mark: 0x354035 },
      ],
      pattern: 'blotches', count: 12, depth: 0.42, speckle: 120,
    },
    lieNeck: 0.15,
    voice: 'bellow',
  },

  stegosaurus: {
    id: 'stegosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    scale: 1.2,
    sq: 2.2,
    spine: [
      [-1.9, 0.55, 0.012, 0.015],
      [-1.5, 0.66, 0.05, 0.06],
      [-1.1, 0.82, 0.1, 0.12],
      [-0.7, 1.0, 0.17, 0.2],
      [-0.3, 1.13, 0.26, 0.3, 0.3],
      [0.0, 1.17, 0.31, 0.36, 0.4],
      [0.4, 1.1, 0.34, 0.37, 0.46],
      [0.8, 0.9, 0.28, 0.29, 0.36],
      [1.05, 0.73, 0.17, 0.17, 0.19],
      [1.3, 0.62, 0.105, 0.105, 0.115],
      [1.5, 0.58, 0.08, 0.08, 0.085],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.34, pitch: 6, sq: 2.3,
      st: [
        [0.0, 0.07, 0.075, 0.075],
        [0.2, 0.085, 0.09, 0.085],
        [0.5, 0.07, 0.075, 0.075],
        [0.8, 0.052, 0.052, 0.06],
        [1.0, 0.02, 0.02, 0.032],
      ],
      mouth: { hinge: 0.42, y0: -0.018, y1: -0.014, corner: 0.08, smile: 0.03, narrow: 0.9 },
      eye: { t: 0.32, y: 0.5, r: 0.024, fwd: 12 },
      beak: { t: 0.9, color: 0x7a6c50 },
      nostril: { t: 0.86, v: 0.75 },
    },
    hind: {
      at: 5, x: 0.62, y: -0.3,
      segs: [[0.55, 10], [0.55, -8]],
      r: [0.2, 0.13, 0.11], flat: 0.85, bulge: [0.1, 0.05],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    fore: {
      at: 7, x: 0.7, y: -0.45,
      segs: [[0.3, -12], [0.3, 10]],
      r: [0.125, 0.095, 0.09], flat: 0.85, bend: -1,
      foot: { type: 'stump', h: 0.08, nails: 3 },
    },
    extras: [
      { type: 'plates', n: 17, f0: 9.6, f1: 1.6, size: 0.44, skew: 0.75, spread: 0.2, lean: 0.16, base: 0xb9a87a, tip: 0xe0623a },
      { type: 'tailSpikes', pairs: 2, f0: 0.25, f1: 0.75, len: 0.34, r: 0.035, up: 0.75, back: 0.6 },
    ],
    skin: {
      palettes: [
        { base: 0x7d8a55, back: 0x4c5a35, belly: 0xdcd6a8, mark: 0x3a4428 },
        { base: 0x9a7b52, back: 0x5f4730, belly: 0xe6d6ae, mark: 0x4a3524 },
        { base: 0x6f8f86, back: 0x3f5a55, belly: 0xd9dfc8, mark: 0x2f4440 },
      ],
      pattern: 'spots', count: 70, depth: 0.55, spotR: 8,
    },
    lieNeck: 0.1,
    voice: 'grunt',
  },

  brachiosaurus: {
    id: 'brachiosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    scale: 1.35,
    sq: 2.15,
    spine: [
      [-1.75, 0.5, 0.012, 0.015],
      [-1.35, 0.68, 0.05, 0.06],
      [-0.95, 0.84, 0.1, 0.12],
      [-0.55, 0.97, 0.17, 0.2],
      [-0.2, 1.05, 0.25, 0.28, 0.3],
      [0.0, 1.08, 0.3, 0.32, 0.36],
      [0.4, 1.15, 0.34, 0.34, 0.42],
      [0.8, 1.26, 0.32, 0.32, 0.4],
      [1.06, 1.5, 0.22, 0.24, 0.27],
      [1.3, 1.86, 0.155, 0.165, 0.175],
      [1.5, 2.26, 0.125, 0.125, 0.135],
      [1.66, 2.66, 0.105, 0.105, 0.11],
      [1.78, 2.98, 0.095, 0.095, 0.095],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 5 },
    head: {
      len: 0.4, pitch: 14, sq: 2.3,
      st: [
        [0.0, 0.085, 0.09, 0.09],
        [0.2, 0.105, 0.135, 0.1],
        [0.4, 0.1, 0.15, 0.1],
        [0.58, 0.092, 0.1, 0.092],
        [0.82, 0.09, 0.07, 0.085],
        [1.0, 0.045, 0.03, 0.045],
      ],
      mouth: { hinge: 0.5, y0: -0.035, y1: -0.03, corner: 0.08, smile: 0.035, narrow: 0.92 },
      eye: { t: 0.3, y: 0.3, r: 0.03, fwd: 12 },
      nostril: { t: 0.45, v: 0.93 },
      hatT: 0.36,
    },
    hind: {
      at: 5, x: 0.62, y: -0.3,
      segs: [[0.5, 10], [0.5, -8]],
      r: [0.21, 0.135, 0.12], flat: 0.88, bulge: [0.08, 0.04],
      foot: { type: 'stump', h: 0.11, nails: 3 },
    },
    fore: {
      at: 7, x: 0.62, y: -0.3,
      segs: [[0.62, -6], [0.6, 6]],
      r: [0.175, 0.125, 0.115], flat: 0.88, bend: -1, bulge: [0.06, 0.03],
      foot: { type: 'stump', h: 0.11, nails: 1, nail: 0.34 },
    },
    skin: {
      palettes: [
        { base: 0x8d9a6a, back: 0x566042, belly: 0xe2dcb6, mark: 0x424a32 },
        { base: 0xa08c6c, back: 0x6a5a44, belly: 0xe8dcc0, mark: 0x4f4333 },
        { base: 0x7f93a0, back: 0x4c5c68, belly: 0xdfe2d6, mark: 0x38454f },
      ],
      pattern: 'bands', gap: 44, depth: 0.4,
    },
    lieNeck: 0.55,
    gait: { f0: 0.6, lift: 0.14 },
    voice: 'rumble',
  },

  ankylosaurus: {
    id: 'ankylosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    scale: 1.25,
    sq: 2.7,
    spine: [
      [-1.62, 0.5, 0.05, 0.05],
      [-1.3, 0.52, 0.055, 0.055],
      [-0.9, 0.58, 0.1, 0.09],
      [-0.5, 0.66, 0.2, 0.15],
      [-0.2, 0.72, 0.36, 0.21, 0.24],
      [0.0, 0.74, 0.46, 0.24, 0.28],
      [0.4, 0.74, 0.56, 0.26, 0.32],
      [0.8, 0.7, 0.48, 0.23, 0.3],
      [1.05, 0.66, 0.3, 0.18, 0.2],
      [1.2, 0.64, 0.22, 0.15, 0.16],
    ],
    hip: 5, chest: 7,
    bones: { tail: 5, spine: 2, neck: 1 },
    head: {
      len: 0.42, pitch: 10, sq: 3,
      st: [
        [0.0, 0.18, 0.13, 0.13],
        [0.2, 0.235, 0.155, 0.15],
        [0.48, 0.2, 0.14, 0.14],
        [0.78, 0.15, 0.105, 0.12],
        [0.94, 0.11, 0.07, 0.09],
        [1.0, 0.05, 0.03, 0.05],
      ],
      mouth: { hinge: 0.42, y0: -0.035, y1: -0.03, corner: 0.08, smile: 0.03, narrow: 0.9 },
      eye: { t: 0.42, y: 0.32, r: 0.03, fwd: 14 },
      beak: { t: 0.92, color: 0x7a6c50 },
      nostril: { t: 0.88, v: 0.72 },
    },
    hind: {
      at: 5, x: 0.6, y: -0.4,
      segs: [[0.36, 12], [0.34, -10]],
      r: [0.17, 0.115, 0.105], flat: 0.9, bulge: [0.08, 0.04],
      foot: { type: 'stump', h: 0.08, nails: 3 },
    },
    fore: {
      at: 7, x: 0.62, y: -0.45,
      segs: [[0.32, -10], [0.3, 8]],
      r: [0.14, 0.105, 0.095], flat: 0.9, bend: -1,
      foot: { type: 'stump', h: 0.08, nails: 3 },
    },
    extras: [
      { type: 'armor', rows: 11, f0: 2.2, f1: 8.3, angles: [0.22, 0.66, 1.08], size: 0.062, height: 0.6, taper: true, color: 0xb5a47c, tipColor: 0xe9dfc0 },
      { type: 'armor', rows: 8, f0: 3.6, f1: 7.6, angles: [1.5], size: 0.055, spiky: true, spikeLen: 2.4, color: 0xb5a47c, tipColor: 0xf3ead2 },
      { type: 'club', f: 0.1, r: 0.17, color: 0xb5a47c },
      { type: 'horns', list: [
        { t: 0.12, x: 0.2, y: 0.11, dir: [1, 0.5, -0.5], len: 0.13, r: 0.055 },
        { t: 0.26, x: 0.22, y: -0.09, dir: [1, -0.35, -0.3], len: 0.11, r: 0.05 },
      ] },
    ],
    skin: {
      palettes: [
        { base: 0x8a7a58, back: 0x5c5038, belly: 0xdccfa6, mark: 0x40372a },
        { base: 0x74805e, back: 0x4a5540, belly: 0xd8d8b4, mark: 0x353d2c },
        { base: 0x9c6f52, back: 0x664534, belly: 0xe6d2b2, mark: 0x452e22 },
      ],
      pattern: 'none', speckle: 200,
    },
    lieNeck: 0.05,
    voice: 'grunt',
  },

  parasaurolophus: {
    id: 'parasaurolophus',
    diet: plants,
    likes: ['fern', 'fruit'],
    scale: 1.3,
    sq: 2.2,
    spine: [
      [-2.0, 0.85, 0.012, 0.02],
      [-1.6, 0.92, 0.04, 0.08],
      [-1.2, 1.0, 0.07, 0.14],
      [-0.8, 1.06, 0.1, 0.2],
      [-0.4, 1.1, 0.15, 0.25, 0.26],
      [0.0, 1.1, 0.21, 0.29, 0.34],
      [0.4, 1.04, 0.24, 0.29, 0.38],
      [0.8, 0.98, 0.21, 0.25, 0.33],
      [1.0, 1.06, 0.15, 0.19, 0.22],
      [1.14, 1.2, 0.115, 0.14, 0.15],
      [1.24, 1.34, 0.1, 0.115, 0.115],
      [1.34, 1.43, 0.095, 0.1, 0.1],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 3 },
    head: {
      len: 0.52, pitch: 22, sq: 2.3,
      st: [
        [0.0, 0.09, 0.1, 0.1],
        [0.2, 0.1, 0.118, 0.108],
        [0.45, 0.088, 0.1, 0.094],
        [0.68, 0.078, 0.075, 0.08],
        [0.88, 0.09, 0.05, 0.065],
        [1.0, 0.06, 0.02, 0.035],
      ],
      mouth: { hinge: 0.5, y0: -0.035, y1: -0.02, corner: 0.08, smile: 0.035, narrow: 0.9 },
      eye: { t: 0.32, y: 0.45, r: 0.032, fwd: 12 },
      beak: { t: 0.9, color: 0x857456 },
      nostril: { t: 0.8, v: 0.72 },
      hatT: 0.42,
    },
    hind: {
      at: 5, x: 0.62, y: -0.2,
      segs: [[0.44, 26], [0.46, -24], [0.24, 14]],
      r: [0.22, 0.115, 0.066, 0.062], flat: 0.62, bulge: [0.05, 0.22, 0],
      footX: 0.9,
      foot: { type: 'toes', n: 3, len: 0.17, claw: 0.03, h: 0.05, spread: 24 },
    },
    fore: {
      at: 7.1, x: 0.62, y: -0.5,
      segs: [[0.38, -8], [0.4, 6]],
      r: [0.075, 0.052, 0.05], flat: 0.9, bend: -1,
      foot: { type: 'stump', h: 0.05, nails: 2, nail: 0.4, flare: 1.25 },
    },
    extras: [
      { type: 'crest', path: [[0.2, 0.085], [-0.1, 0.33], [-0.5, 0.33]], r0: 0.06, r1: 0.036, flat: 0.7, tintEnd: 0xff8f6a },
    ],
    skin: {
      palettes: [
        { base: 0x7a9a5a, back: 0x48663a, belly: 0xe3dfb0, mark: 0x2f4a2a, },
        { base: 0xb08a4e, back: 0x74552c, belly: 0xeadbb0, mark: 0x4f3920 },
        { base: 0x6f97a0, back: 0x3d6068, belly: 0xdfe6d0, mark: 0x2b464d },
      ],
      pattern: 'stripes', gap: 34, stripeW: 12, depth: 0.42,
    },
    gait: { duty: 0.6 },
    voice: 'honk',
  },

  velociraptor: {
    id: 'velociraptor',
    diet: meat,
    likes: ['meat', 'fish'],
    scale: 0.7,
    sq: 2.2,
    spine: [
      [-2.0, 1.03, 0.008, 0.01],
      [-1.5, 1.04, 0.02, 0.025],
      [-1.0, 1.05, 0.04, 0.05],
      [-0.5, 1.05, 0.075, 0.09],
      [-0.2, 1.05, 0.12, 0.14],
      [0.0, 1.05, 0.15, 0.17, 0.19],
      [0.3, 1.04, 0.16, 0.18, 0.21],
      [0.55, 1.07, 0.14, 0.16, 0.19],
      [0.72, 1.19, 0.1, 0.115, 0.125],
      [0.8, 1.35, 0.08, 0.09, 0.095],
      [0.87, 1.5, 0.075, 0.08, 0.08],
      [0.97, 1.59, 0.072, 0.075, 0.075],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 3 },
    head: {
      len: 0.44, pitch: 6, sq: 2.3,
      st: [
        [0.0, 0.07, 0.075, 0.075],
        [0.15, 0.088, 0.093, 0.09],
        [0.35, 0.084, 0.088, 0.09],
        [0.6, 0.062, 0.062, 0.074],
        [0.85, 0.048, 0.05, 0.058],
        [1.0, 0.02, 0.02, 0.03],
      ],
      mouth: { hinge: 0.24, y0: -0.022, y1: -0.016, corner: 0.1, smile: 0.035, narrow: 0.9 },
      eye: { t: 0.3, y: 0.5, r: 0.036, fwd: 25 },
      teeth: { n: 8, len: 0.02, t0: 0.42 },
    },
    hind: {
      at: 5, x: 0.7, y: -0.15,
      segs: [[0.4, 40], [0.52, -36], [0.34, 22]],
      r: [0.17, 0.085, 0.042, 0.04], flat: 0.6, bulge: [0.05, 0.25, 0],
      footX: 0.85,
      foot: { type: 'toes', n: 3, len: 0.2, claw: 0.075, h: 0.04, spread: 24 },
    },
    fore: {
      at: 7.05, x: 0.8, y: -0.45, ground: false,
      segs: [[0.2, -35], [0.2, 40]],
      r: [0.042, 0.032, 0.024], bend: -1,
      foot: { type: 'hand', n: 3, claw: 0.065 },
    },
    extras: [
      { type: 'quills', n: 7, f0: 10.9, f1: 9.2, th: 0, len: 0.16, r: 0.03, back: 1, up: 0.7, out: 0.2, color: 0x5a3d2a, tip: 0xd9a05a },
      { type: 'quills', n: 6, f0: 0.05, f1: 1.4, th: 1.35, sym: true, len: 0.3, r: 0.05, back: 1, up: 0.05, out: 0.5, color: 0x5a3d2a, tip: 0xe8c890 },
    ],
    skin: {
      palettes: [
        { base: 0xa8804e, back: 0x5e4228, belly: 0xeadfbe, mark: 0x3f2c1c },
        { base: 0x8f8f76, back: 0x4f5144, belly: 0xe6e2cc, mark: 0x35372e },
        { base: 0xb06a48, back: 0x6a3a26, belly: 0xecd9b8, mark: 0x452418 },
      ],
      pattern: 'stripes', gap: 20, stripeW: 6, depth: 0.45,
    },
    gait: { f0: 1.3 },
    voice: 'chirp',
  },

  spinosaurus: {
    id: 'spinosaurus',
    diet: fish,
    likes: ['fish', 'meat'],
    scale: 1.5,
    sq: 2.2,
    spine: [
      [-2.3, 0.9, 0.01, 0.03],
      [-1.8, 0.93, 0.03, 0.1],
      [-1.3, 0.97, 0.06, 0.16],
      [-0.8, 1.0, 0.1, 0.2],
      [-0.4, 1.02, 0.16, 0.23, 0.24],
      [0.0, 1.02, 0.22, 0.27, 0.32],
      [0.4, 1.0, 0.25, 0.28, 0.36],
      [0.8, 1.02, 0.22, 0.25, 0.32],
      [1.05, 1.12, 0.165, 0.18, 0.21],
      [1.25, 1.28, 0.125, 0.135, 0.145],
      [1.4, 1.42, 0.11, 0.115, 0.12],
      [1.52, 1.5, 0.105, 0.105, 0.105],
    ],
    hip: 5, chest: 7,
    bones: { tail: 7, spine: 2, neck: 3 },
    head: {
      len: 0.8, pitch: 12, sq: 2.4,
      st: [
        [0.0, 0.09, 0.1, 0.1],
        [0.12, 0.112, 0.125, 0.122],
        [0.28, 0.105, 0.118, 0.12],
        [0.45, 0.076, 0.08, 0.095],
        [0.65, 0.06, 0.06, 0.08],
        [0.82, 0.056, 0.055, 0.074],
        [0.93, 0.066, 0.05, 0.07],
        [1.0, 0.03, 0.022, 0.035],
      ],
      mouth: { hinge: 0.22, y0: -0.03, y1: -0.02, corner: 0.1, smile: 0.03, narrow: 0.9 },
      eye: { t: 0.27, y: 0.5, r: 0.036, fwd: 20 },
      teeth: { n: 11, len: 0.028, t0: 0.36 },
      nostril: { t: 0.7, v: 0.86 },
    },
    hind: {
      at: 5, x: 0.68, y: -0.15,
      segs: [[0.38, 36], [0.42, -32], [0.25, 22]],
      r: [0.25, 0.125, 0.066, 0.062], flat: 0.62, bulge: [0.05, 0.25, 0],
      footX: 0.88,
      foot: { type: 'toes', n: 3, len: 0.24, claw: 0.065, h: 0.05, spread: 28 },
    },
    fore: {
      at: 7.1, x: 0.78, y: -0.55, ground: false,
      segs: [[0.23, -25], [0.23, 45]],
      r: [0.062, 0.046, 0.036], bend: -1,
      foot: { type: 'hand', n: 3, claw: 0.085 },
    },
    extras: [
      { type: 'sail', f0: 3.1, f1: 8.4, h: 0.72, thick: 0.03, pow: 0.55, skew: 0.85, tint: 0xffffff, tintTop: 0xffb48a },
      { type: 'fins', list: [{ t: 0.4, x: 0, y: 0.085, len: 0.13, h: 0.05, sym: false, color: 0xe07050 }] },
    ],
    skin: {
      palettes: [
        { base: 0x6d8a8c, back: 0x3a5258, belly: 0xe0dcc0, mark: 0x26393e },
        { base: 0x8f7a52, back: 0x5a4a30, belly: 0xe6d8b0, mark: 0x3e3220 },
        { base: 0x6a8560, back: 0x3c5238, belly: 0xdcdcb8, mark: 0x283a26 },
      ],
      pattern: 'bands', gap: 38, depth: 0.5,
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

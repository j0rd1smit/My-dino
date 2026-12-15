// Dress-up: hats, glasses and neck wear. Each piece is a small procedural
// Object3D built at "unit head" size and then fitted to a dinosaur using the
// anchors that build.js derives from its skull and neck shape, so every piece
// fits every species (yes, including the tiny Stegosaurus head).
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const mats = new Map();
function M(hex, o = {}) {
  const k = hex + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0, ...o }));
  return mats.get(k);
}
const mesh = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  m.castShadow = true;
  return m;
};

// Hats are built with their base at y = 0, sized for a head 1 unit wide.
const HATS = {
  party() {
    const g = new THREE.Group();
    const cone = new THREE.ConeGeometry(0.3, 0.72, 20, 6, true);
    const c = cone.attributes.position, colors = [];
    const a = new THREE.Color(0xff4f7a), b = new THREE.Color(0xffe14f), cc = new THREE.Color(0x4fc3ff);
    for (let i = 0; i < c.count; i++) {
      const k = Math.floor(((Math.atan2(c.getZ(i), c.getX(i)) / (Math.PI * 2)) * 6 + (c.getY(i) + 0.36) * 4 + 12)) % 3;
      const col = [a, b, cc][k]; colors.push(col.r, col.g, col.b);
    }
    cone.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.add(mesh(cone, M(0xffffff, { vertexColors: true }), [0, 0.36, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.085, 12, 8), M(0xffffff), [0, 0.75, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 20), M(0xffffff), [0, 0.02, 0], [Math.PI / 2, 0, 0]));
    return g;
  },
  cowboy() {
    const g = new THREE.Group();
    const brim = new THREE.CylinderGeometry(0.62, 0.62, 0.035, 24, 1);
    const p = brim.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) * p.getX(i) * 0.55); // curl the sides up
    brim.computeVertexNormals();
    g.add(mesh(brim, M(0x9a6a3c), [0, 0.03, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.34, 20), M(0x9a6a3c), [0, 0.2, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0x9a6a3c), [0, 0.36, 0], [0, 0, 0], [1, 0.35, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.325, 0.33, 0.07, 20), M(0x5a3a20), [0, 0.09, 0]));
    return g;
  },
  crown() {
    const g = new THREE.Group();
    const gold = M(0xffcf3f, { metalness: 0.6, roughness: 0.3 });
    g.add(mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.18, 24, 1, true), M(0xffcf3f, { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }), [0, 0.09, 0]));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(0.085, 0.24, 4), gold, [Math.cos(a) * 0.32, 0.29, Math.sin(a) * 0.32], [0, -a, 0]));
      g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), M([0xff4f6a, 0x4fb0ff, 0x6fe07a][i % 3], { roughness: 0.2 }), [Math.cos(a) * 0.335, 0.1, Math.sin(a) * 0.335]));
    }
    return g;
  },
  tophat() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 24), M(0x26262e), [0, 0.02, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.6, 24), M(0x26262e), [0, 0.32, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.1, 24), M(0xe8425a), [0, 0.1, 0]));
    return g;
  },
  cap() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x3f7fe0), [0, 0, 0], [0, 0, 0], [1, 0.8, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), M(0xe8425a), [0, 0.03, 0.22], [0.12, 0, 0], [1, 1, 1.2]));
    g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xffffff), [0, 0.29, 0]));
    return g;
  },
  flower() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.15, 12, 8), M(0xffd23f), [0, 0.1, 0], [0, 0, 0], [1, 0.7, 1]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(0.16, 10, 6), M(i % 2 ? 0xff8fc0 : 0xffb3d6), [Math.cos(a) * 0.27, 0.07, Math.sin(a) * 0.27], [0, -a, 0], [1.2, 0.3, 0.75]));
    }
    return g;
  },
  propeller() {
    const g = new THREE.Group();
    const cols = [0xff4f5e, 0xffd23f, 0x3f8fff, 0x4fd06a];
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.SphereGeometry(0.34, 8, 8, (i * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2), M(cols[i]), [0, 0, 0], [0, 0, 0], [1, 0.75, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), M(0x555555), [0, 0.32, 0]));
    const prop = new THREE.Group();
    prop.add(mesh(new THREE.BoxGeometry(0.62, 0.02, 0.1), M(0xff4f5e)));
    prop.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), M(0xffd23f)));
    prop.position.y = 0.41;
    prop.userData.spin = 14;
    g.add(prop);
    return g;
  },
  pirate() {
    const g = new THREE.Group();
    const black = M(0x22222a);
    const geo = new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.add(mesh(geo, black, [0, 0, 0], [0, 0, 0], [1.25, 0.8, 0.55]));
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.06, 20), black, [0, 0.03, 0], [0, 0, 0], [1.1, 1, 0.6]));
    g.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), M(0xffffff), [0, 0.16, 0.2], [0, 0, 0], [1, 1, 0.4]));
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), M(0xffffff), [0, 0.07, 0.21], [0, 0, 0.5]));
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), M(0xffffff), [0, 0.07, 0.21], [0, 0, -0.5]));
    return g;
  },
};

function ringAroundNeck(a, thick, hex, lift = 1.0) {
  // an elliptical torus that hugs the neck cross-section
  const g = new THREE.Group();
  const r = (a.w + (a.ht + a.hb) / 2) / 2;
  const t = mesh(new THREE.TorusGeometry(1, thick / r, 10, 28), M(hex));
  t.scale.set(a.w * lift + thick * 0.4, ((a.ht + a.hb) / 2) * lift + thick * 0.4, r);
  g.add(t);
  g.userData.centreY = (a.ht - a.hb) / 2;
  return g;
}

// Neck wear is sized from the *thin* side of the neck, and never bigger than suits the head.
// The half-width alone made a tyre of the scarf on a wide, flat neck (Ankylosaurus: twice as
// wide as high) and a horse collar on a neck that is nearly the body (Triceratops).
const pieceSize = (a) => Math.max(Math.min(a.w, (a.ht + a.hb) / 2, (a.head ?? 9) * 0.3), 0.06);

const NECK = {
  bow(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.14, 0xe8425a);
    const y = -a.hb - s * 0.05;
    const red = M(0xe8425a);
    for (const sd of [1, -1]) g.add(mesh(new THREE.ConeGeometry(s * 0.55, s * 0.9, 4), red, [sd * s * 0.5, y, s * 0.2], [0, 0, sd * Math.PI / 2], [1, 1, 0.5]));
    g.add(mesh(new THREE.SphereGeometry(s * 0.24, 10, 8), M(0xb82f45), [0, y, s * 0.2]));
    return g;
  },
  scarf(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.34, 0x3fa0e8, 1.02);
    g.add(mesh(new THREE.BoxGeometry(s * 0.5, s * 1.5, s * 0.16), M(0x3fa0e8), [s * 0.55, -a.hb - s * 0.55, s * 0.15], [0.2, 0, -0.25]));
    g.add(mesh(new THREE.BoxGeometry(s * 0.5, s * 0.22, s * 0.17), M(0xffffff), [s * 0.67, -a.hb - s * 1.0, s * 0.24], [0.2, 0, -0.25]));
    return g;
  },
  medal(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.1, 0x3f7fe0);
    g.add(mesh(new THREE.CylinderGeometry(s * 0.42, s * 0.42, s * 0.1, 20), M(0xffcf3f, { metalness: 0.6, roughness: 0.3 }), [0, -a.hb - s * 0.5, s * 0.15], [Math.PI / 2, 0, 0]));
    return g;
  },
  binocs(a) { // a pair of binoculars on a strap, for a dinosaur that likes to look far
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.07, 0x6b4a2e);
    const y = -a.hb - s * 0.55, z = s * 0.2;
    const body = M(0x2f3a4d, { roughness: 0.5 }), lens = M(0x7fd0ff, { roughness: 0.1, metalness: 0.2 }), rim = M(0xffcf3f, { metalness: 0.5, roughness: 0.35 });
    for (const sd of [1, -1]) {
      g.add(mesh(new THREE.CylinderGeometry(s * 0.27, s * 0.21, s * 0.72, 14), body, [sd * s * 0.3, y, z], [Math.PI / 2, 0, 0]));
      g.add(mesh(new THREE.CylinderGeometry(s * 0.29, s * 0.29, s * 0.09, 14), rim, [sd * s * 0.3, y, z + s * 0.36], [Math.PI / 2, 0, 0]));
      g.add(mesh(new THREE.CircleGeometry(s * 0.23, 14), lens, [sd * s * 0.3, y, z + s * 0.41]));
    }
    g.add(mesh(new THREE.BoxGeometry(s * 0.3, s * 0.2, s * 0.3), body, [0, y, z]));
    return g;
  },
  flowers(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.08, 0x4fa64a);
    const cols = [0xff8fc0, 0xffd23f, 0xffffff, 0xff7a5a, 0xc58bff];
    const rx = a.w + s * 0.05, ry = (a.ht + a.hb) / 2 + s * 0.05;
    // one flower every 0.55 s along the ring: a wide, flat neck takes more than twelve
    const N = 96, arc = [0];
    for (let i = 1; i <= N; i++) {
      const t0 = ((i - 1) / N) * Math.PI * 2, t1 = (i / N) * Math.PI * 2;
      arc.push(arc[i - 1] + Math.hypot((Math.cos(t1) - Math.cos(t0)) * rx, (Math.sin(t1) - Math.sin(t0)) * ry));
    }
    let n = Math.max(12, Math.round(arc[N] / (s * 0.55)));
    if (n % cols.length === 1) n++; // or the first and the last would have the same colour
    for (let i = 0, k = 0; i < n; i++) {
      while (k < N && arc[k + 1] < (i / n) * arc[N]) k++;
      const th = (k / N) * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(s * 0.26, 8, 6), M(cols[i % cols.length]), [Math.cos(th) * rx, Math.sin(th) * ry, 0], [0, 0, 0], [1, 1, 0.7]));
    }
    return g;
  },
};

function buildGlasses(model, tinted, frameHex, star = false) {
  const g = new THREE.Group();
  const eyes = model.built.eyes;
  const frame = M(frameHex, { roughness: 0.35 });
  const lens = tinted ? M(0x20242c, { roughness: 0.15, transparent: true, opacity: 0.82 }) : M(0xcfeaff, { roughness: 0.1, transparent: true, opacity: 0.25 });
  const tops = [];
  for (const e of eyes) {
    const r = e.r * 1.45;
    const grp = new THREE.Group();
    grp.position.copy(e.pos).addScaledVector(e.dir, e.r * 0.72);
    grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(e.dir, new V3(), new V3(0, 1, 0)));
    grp.add(mesh(new THREE.TorusGeometry(r, r * 0.16, 8, star ? 5 : 22), frame, [0, 0, 0], [0, 0, star ? Math.PI / 10 : 0]));
    grp.add(mesh(new THREE.CircleGeometry(r, star ? 5 : 22), lens, [0, 0, 0], [0, 0, star ? Math.PI / 10 : 0]));
    g.add(grp);
    tops.push(grp.position.clone().add(new V3(0, r * 0.9, 0)));
  }
  // bridge over the top of the head
  const mid = tops[0].clone().lerp(tops[1], 0.5);
  mid.y += Math.abs(tops[0].x - tops[1].x) * 0.38 + eyes[0].r * 0.4;
  const curve = new THREE.QuadraticBezierCurve3(tops[0], mid, tops[1]);
  g.add(mesh(new THREE.TubeGeometry(curve, 10, eyes[0].r * 0.2, 6), frame));
  return g;
}

/** Catalogue: id → { slot } (the UI order follows this list). */
export const OUTFITS = {
  party: { slot: 'hat' }, cowboy: { slot: 'hat' }, crown: { slot: 'hat' }, tophat: { slot: 'hat' },
  cap: { slot: 'hat' }, flower: { slot: 'hat' }, propeller: { slot: 'hat' }, pirate: { slot: 'hat' },
  glasses: { slot: 'eyes' }, shades: { slot: 'eyes' }, stars: { slot: 'eyes' },
  bow: { slot: 'neck' }, scarf: { slot: 'neck' }, medal: { slot: 'neck' }, binocs: { slot: 'neck' }, flowers: { slot: 'neck' },
};
export const OUTFIT_IDS = Object.keys(OUTFITS);
export const STARTER_OUTFITS = ['party', 'glasses', 'bow'];

/** Attach the given outfit ({hat, eyes, neck}) to a model, replacing what it wore. */
export function applyOutfit(model, outfit) {
  for (const o of model.attachments ?? []) o.parent?.remove(o);
  model.attachments = [];
  model.spinners = [];
  if (!outfit) return;
  const A = model.built.anchors;
  if (outfit.hat && HATS[outfit.hat]) {
    const h = HATS[outfit.hat]();
    const a = A.hat;
    h.position.copy(a.pos);
    const right = new V3().crossVectors(a.up, a.fwd).normalize();
    h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, a.up, a.fwd));
    h.scale.setScalar(a.size * 1.15);
    model.bones[a.bone].add(h);
    model.attachments.push(h);
  }
  if (outfit.eyes && OUTFITS[outfit.eyes]?.slot === 'eyes') {
    const g = outfit.eyes === 'shades' ? buildGlasses(model, true, 0x22222a) : outfit.eyes === 'stars' ? buildGlasses(model, true, 0xffcf3f, true) : buildGlasses(model, false, 0xe8425a);
    model.B.head.add(g);
    model.attachments.push(g);
  }
  if (outfit.neck && NECK[outfit.neck]) {
    const a = A.neck;
    const n = NECK[outfit.neck](a);
    // ring plane ⟂ neck direction; local +Y = dorsal side of the neck
    const tan = a.tan.clone().normalize();
    const right = new V3(1, 0, 0);
    const up = new V3().crossVectors(tan, right).normalize();
    n.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, tan));
    n.position.copy(a.pos).addScaledVector(up, n.userData.centreY ?? 0);
    model.bones[a.bone].add(n);
    model.attachments.push(n);
  }
  for (const o of model.attachments) o.traverse((c) => { if (c.userData.spin) model.spinners.push(c); });
}

/** Stand-alone preview object for the wardrobe thumbnails. */
export function outfitPreview(id) {
  const slot = OUTFITS[id]?.slot;
  if (slot === 'hat') return HATS[id]();
  if (slot === 'neck') return NECK[id]({ w: 0.3, ht: 0.3, hb: 0.3 });
  if (slot === 'eyes') {
    const fake = { built: { eyes: [1, -1].map((s) => ({ side: s, pos: new V3(s * 0.22, 0, 0), dir: new V3(s * 0.25, 0, 1).normalize(), r: 0.13 })) } };
    return id === 'shades' ? buildGlasses(fake, true, 0x22222a) : id === 'stars' ? buildGlasses(fake, true, 0xffcf3f, true) : buildGlasses(fake, false, 0xe8425a);
  }
  return new THREE.Group();
}

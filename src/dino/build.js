// Procedural dinosaur geometry.
//
// buildDino(spec) turns a species description (see species.js) into one skinned
// BufferGeometry plus a bone list and a bag of rig metadata (leg chains for IK,
// eye sockets, outfit anchors...). Nothing here knows about animation – that
// lives in model.js.
//
// Conventions (dino-local space): +Z forward (nose), +Y up, +X is the dino's left.
// Every bone is axis-aligned in the rest pose, so animating = writing small
// delta rotations; a pitch is always a rotation about X.
import * as THREE from '../three.js';
import { MeshBuilder, SKIN, HARD } from './meshbuilder.js';

const V3 = THREE.Vector3;
const DEG = Math.PI / 180;
export const U_BODY = 0.84; // texture U range [0,U_BODY] = tail→neck, [U_BODY,1] = head
const BUMP_DENSITY = 5.5; // scale-bump repeats per design unit

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const spow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
const WHITE = [1, 1, 1];
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const COL = {
  ivory: lin(0xf3ead2),
  horn: lin(0xd9c9a3),
  hornDark: lin(0x6b5a45),
  claw: lin(0x3a332d),
  mouth: lin(0xb8485a),
  mouthDark: lin(0x5a1f2c),
  tongue: lin(0xe8788a),
};
const LIP = lin(0x2a1a1c);

function catmull(p0, p1, p2, p3, t) {
  const out = new Array(p1.length);
  const t2 = t * t, t3 = t2 * t;
  for (let i = 0; i < p1.length; i++) {
    out[i] = 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t
      + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
      + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
  }
  return out;
}

/** Smoothly resample a list of equal-length number arrays. Appends the fractional index. */
function sampleCurve(st, sub) {
  const out = [];
  const n = st.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = st[Math.max(0, i - 1)], p1 = st[i], p2 = st[i + 1], p3 = st[Math.min(n - 1, i + 2)];
    for (let k = 0; k < sub; k++) out.push(catmull(p0, p1, p2, p3, k / sub).concat([i + k / sub]));
  }
  out.push(st[n - 1].concat([n - 1]));
  return out;
}

function makeSpine(spec) {
  const sub = 4;
  const st = spec.spine.map((s) => [s[0], s[1], s[2], s[3], s[4] ?? s[3]]);
  const rings = sampleCurve(st, sub).map((r) => ({
    z: r[0], y: r[1], w: Math.max(r[2], 0.004), ht: Math.max(r[3], 0.004), hb: Math.max(r[4], 0.004), f: r[5],
  }));
  let L = 0;
  rings[0].d = 0;
  for (let i = 1; i < rings.length; i++) {
    L += Math.hypot(rings[i].z - rings[i - 1].z, rings[i].y - rings[i - 1].y);
    rings[i].d = L;
  }
  for (let i = 0; i < rings.length; i++) {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)];
    const dz = b.z - a.z, dy = b.y - a.y, l = Math.hypot(dz, dy) || 1;
    rings[i].tz = dz / l; rings[i].ty = dy / l;
    rings[i].s = rings[i].d / L;
  }
  /** Interpolated ring at fractional station index f. */
  const atF = (f) => {
    const x = clamp(f * sub, 0, rings.length - 1);
    const i = Math.min(rings.length - 2, Math.floor(x)), t = x - i;
    const a = rings[i], b = rings[i + 1], o = {};
    for (const k of ['z', 'y', 'w', 'ht', 'hb', 'd', 's', 'tz', 'ty']) o[k] = lerp(a[k], b[k], t);
    const l = Math.hypot(o.tz, o.ty) || 1; o.tz /= l; o.ty /= l;
    return o;
  };
  /** Interpolated ring at normalised arc length s. */
  const atS = (s) => {
    let i = 0;
    while (i < rings.length - 2 && rings[i + 1].s < s) i++;
    const a = rings[i], b = rings[i + 1];
    const t = clamp((s - a.s) / ((b.s - a.s) || 1), 0, 1);
    return atF((i + t) / sub);
  };
  return { rings, L, atF, atS, sub };
}

/** Point on a (super)elliptic ring. theta=0 is the dorsal midline. */
function ringPoint(c, right, up, w, ht, hb, n, th, out) {
  const cx = Math.sin(th), cy = Math.cos(th);
  const x = w * spow(cx, 2 / n);
  const y = (cy >= 0 ? ht : hb) * spow(cy, 2 / n);
  return out.copy(c).addScaledVector(right, x).addScaledVector(up, y);
}

export function buildDino(spec) {
  const mb = new MeshBuilder();
  const spine = makeSpine(spec);
  const X = new V3(1, 0, 0);
  const tmp = new V3();

  // ------------------------------------------------------------------ bones
  const bones = [];
  const B = {};
  const addBone = (name, parent, pos) => {
    bones.push({ name, parent: parent == null ? -1 : B[parent], pos: pos.clone() });
    B[name] = bones.length - 1;
    return B[name];
  };
  const sHip = spine.atF(spec.hip).s;
  const sChest = spine.atF(spec.chest).s;
  const nT = spec.bones.tail, nS = spec.bones.spine, nN = spec.bones.neck;
  const P = (s) => { const r = spine.atS(s); return new V3(0, r.y, r.z); };

  addBone('root', null, new V3(0, 0, 0));
  addBone('hips', 'root', P(sHip));
  const segs = []; // ordered along s: which bone owns which stretch of the tube
  const tailS = [];
  for (let k = 1; k <= nT; k++) tailS.push(sHip - (k * sHip) / (nT + 1));
  for (let k = 1; k <= nT; k++) addBone('tail' + k, k === 1 ? 'hips' : 'tail' + (k - 1), P(tailS[k - 1]));
  for (let k = nT; k >= 1; k--) segs.push({ bone: B['tail' + k], a: k === nT ? 0 : tailS[k], b: tailS[k - 1] });
  const spineS = [];
  for (let i = 1; i <= nS; i++) spineS.push(sHip + (i * (sChest - sHip)) / (nS + 1));
  segs.push({ bone: B.hips, a: tailS[0] ?? 0, b: spineS[0] ?? sChest });
  let prev = 'hips';
  for (let i = 1; i <= nS; i++) {
    addBone('spine' + i, prev, P(spineS[i - 1]));
    segs.push({ bone: B['spine' + i], a: spineS[i - 1], b: spineS[i] ?? sChest });
    prev = 'spine' + i;
  }
  addBone('chest', prev, P(sChest));
  const neckS = [];
  for (let j = 1; j <= nN; j++) neckS.push(sChest + (j * (1 - sChest)) / (nN + 1));
  segs.push({ bone: B.chest, a: sChest, b: neckS[0] ?? 1 });
  prev = 'chest';
  for (let j = 1; j <= nN; j++) {
    addBone('neck' + j, prev, P(neckS[j - 1]));
    segs.push({ bone: B['neck' + j], a: neckS[j - 1], b: neckS[j] ?? 1 });
    prev = 'neck' + j;
  }
  const headJoint = P(1);
  addBone('head', prev, headJoint);
  segs.push({ bone: B.head, a: 1, b: 1 + (1 - sChest) / (nN + 1) });

  const tubeWeights = (s) => {
    let i = segs.findIndex((g) => s <= g.b);
    if (i < 0) i = segs.length - 1;
    const g = segs[i], mid = (g.a + g.b) / 2;
    const other = s >= mid ? segs[i + 1] : segs[i - 1];
    if (!other) return [[g.bone, 1]];
    const om = (other.a + other.b) / 2;
    const t = clamp((s - mid) / (om - mid), 0, 1);
    if (t < 0.001) return [[g.bone, 1]];
    return [[g.bone, 1 - t], [other.bone, t]];
  };

  // ------------------------------------------------------------- body tube
  const M = 18;
  const nSq = spec.sq ?? 2.2;
  let maxR = 0;
  for (const r of spine.rings) maxR = Math.max(maxR, r.w, (r.ht + r.hb) / 2);
  const reps = Math.max(6, Math.round(2 * Math.PI * maxR * BUMP_DENSITY));
  const bodyPart = mb.newPart('body');
  const c = new V3(), up = new V3();
  const bodyRows = [];
  const nRings = spine.rings.length;
  spine.rings.forEach((r, ri) => {
    c.set(0, r.y, r.z); up.set(0, r.tz, -r.ty);
    const w = tubeWeights(r.s);
    const row = [];
    // the last rings shrink so the end of the neck hides inside the skull
    const tuck = ri === nRings - 1 ? 0.5 : ri === nRings - 2 ? 0.85 : 1;
    for (let j = 0; j <= M; j++) {
      const th = (2 * Math.PI * j) / M;
      ringPoint(c, X, up, r.w * tuck, r.ht * tuck, r.hb * tuck, nSq, th, tmp);
      row.push(mb.v(tmp, [r.s * U_BODY, (1 + Math.cos(th)) / 2], [r.d * BUMP_DENSITY, (j / M) * reps], WHITE, w, bodyPart));
    }
    bodyRows.push(row);
  });
  mb.grid(bodyRows);
  {
    const r0 = spine.rings[0], r1 = spine.rings[spine.rings.length - 1];
    const tip = mb.v(new V3(0, r0.y - r0.ty * r0.w * 2, r0.z - r0.tz * r0.w * 2), [0, 0.5], [0, 0], WHITE, tubeWeights(0), bodyPart);
    mb.fan(tip, bodyRows[0], SKIN, true);
    const end = mb.v(new V3(0, r1.y, r1.z), [U_BODY, 0.5], [0, 0], WHITE, [[B.head, 1]], bodyPart);
    mb.fan(end, bodyRows[bodyRows.length - 1]);
  }

  // Helpers shared by the extras below --------------------------------------
  /** Point on the body surface at arc s and angle th (0 = top). */
  const surface = (s, th, lift = 0) => {
    const r = spine.atS(s);
    c.set(0, r.y, r.z); up.set(0, r.tz, -r.ty);
    const p = ringPoint(c, X, up, r.w + lift, r.ht + lift, r.hb + lift, nSq, th, new V3());
    const n = ringPoint(new V3(), X, up, 1 / r.w, 1 / (Math.cos(th) >= 0 ? r.ht : r.hb), 1 / r.hb, 2, th, new V3()).normalize();
    return { p, n, r, up: up.clone(), tan: new V3(0, r.ty, r.tz), w: tubeWeights(s) };
  };

  /** Rigid ellipsoid. basis = [right, up, fwd] unit vectors (optional). */
  const ellipsoid = (center, rx, ry, rz, skin, col, group = HARD, basis = null, uv = [0.5, 0.5], seg = 8, rows = 5) => {
    const part = mb.newPart('ellipsoid');
    const bx = basis ? basis[0] : X, by = basis ? basis[1] : new V3(0, 1, 0), bz = basis ? basis[2] : new V3(0, 0, 1);
    const grid = [];
    for (let i = 0; i <= rows; i++) {
      const ph = (Math.PI * i) / rows;
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const th = (2 * Math.PI * j) / seg;
        tmp.copy(center)
          .addScaledVector(bx, rx * Math.sin(ph) * Math.sin(th))
          .addScaledVector(by, ry * Math.cos(ph))
          .addScaledVector(bz, rz * Math.sin(ph) * Math.cos(th));
        const cc = typeof col === 'function' ? col(i / rows) : col;
        row.push(mb.v(tmp, uv, [j / seg * 2, i / rows * 2], cc, skin, part));
      }
      grid.push(row);
    }
    mb.grid(grid, group);
  };

  /**
   * Tapered, optionally curved spike/horn/claw/tooth.
   * dir = initial direction, bend = vector the tip curls towards.
   */
  const spike = (base, dir, len, rad, skin, colBase, colTip, { bend = null, curl = 0, seg = 6, rings = 4, group = HARD, flat = 1, side = null, uv = [0.5, 0.5], name = 'spike' } = {}) => {
    const part = mb.newPart(name);
    const d = dir.clone().normalize();
    // ring frame: right = sideV, up = d × sideV, so that right × up = d (outward faces)
    let sideV = side ? side.clone() : new V3().crossVectors(Math.abs(d.y) > 0.9 ? X : new V3(0, 1, 0), d);
    sideV.addScaledVector(d, -sideV.dot(d)).normalize();
    const upV = new V3();
    const pos = base.clone();
    const grid = [];
    const step = len / rings;
    for (let i = 0; i < rings; i++) {
      const t = i / rings;
      const r = rad * (1 - t * 0.92) * (i === 0 ? 1.05 : 1);
      upV.crossVectors(d, sideV).normalize();
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const th = (2 * Math.PI * j) / seg;
        tmp.copy(pos).addScaledVector(sideV, Math.sin(th) * r * flat).addScaledVector(upV, Math.cos(th) * r);
        row.push(mb.v(tmp, uv, [j / seg, t], mixc(colBase, colTip, t), skin, part));
      }
      grid.push(row);
      pos.addScaledVector(d, step);
      if (bend && curl) { d.lerp(bend, curl / rings).normalize(); sideV.crossVectors(upV, d).normalize(); }
    }
    mb.grid(grid, group);
    const tip = mb.v(pos, uv, [0.5, 1], colTip, skin, part);
    mb.fan(tip, grid[grid.length - 1], group);
    return pos.clone();
  };

  // ------------------------------------------------------------------ head
  const H = spec.head;
  const headPitch = (H.pitch ?? 0) * DEG; // + = nose down
  const hf = new V3(0, -Math.sin(headPitch), Math.cos(headPitch)); // skull forward
  const hu = new V3(0, Math.cos(headPitch), Math.sin(headPitch)); // skull up
  const hl = (x, y, z, out = new V3()) => out.copy(headJoint).addScaledVector(X, x).addScaledVector(hu, y).addScaledVector(hf, z);
  const headSkin = [[B.head, 1]];
  const hs = sampleCurve(H.st.map((s) => [s[0], s[1], s[2], s[3] ?? s[2]]), 4)
    .map((r) => ({ t: r[0], w: Math.max(r[1], 0.003), top: Math.max(r[2], 0.003), bot: Math.max(r[3], 0.003) }));
  const hn = H.sq ?? 2.4;
  const hinge = H.mouth.hinge;
  const mouthY = (t) => {
    const k = clamp((t - hinge) / (1 - hinge), 0, 1);
    return lerp(H.mouth.y0, H.mouth.y1, k) - (H.mouth.smile ?? 0.02) * Math.sin(Math.PI * k) * H.len;
  };
  const cutY = (r) => {
    if (r.t <= hinge) return -r.bot;
    const blend = sstep(0, H.mouth.corner ?? 0.1, r.t - hinge);
    return Math.max(-r.bot, lerp(-r.bot, Math.min(mouthY(r.t), r.top * 0.6), blend));
  };
  const cutTheta = (r, y) => {
    const cth = y >= 0 ? Math.pow(Math.min(1, y / r.top), hn / 2) : -Math.pow(Math.min(1, -y / r.bot), hn / 2);
    return Math.acos(clamp(cth, -1, 1));
  };
  const secPoint = (r, th, wScale = 1) => {
    const cx = Math.sin(th), cy = Math.cos(th);
    return [r.w * wScale * spow(cx, 2 / hn), (cy >= 0 ? r.top : r.bot) * spow(cy, 2 / hn)];
  };
  const headU = (t) => U_BODY + (1 - U_BODY) * clamp(t, 0, 1);
  const K = 14, J = 4;
  const headPart = mb.newPart('head'), palatePart = mb.newPart('palate');
  const jawPart = headPart, floorPart = mb.newPart('mouthfloor'); // jaw shares the skull's smoothing group so the cheek seam vanishes
  const upperRows = [], palateRows = [], jawRows = [], floorRows = [];
  const jawHinge = hl(0, H.mouth.y0, hinge * H.len);
  addBone('jaw', 'head', jawHinge);
  const jawSkin = [[B.jaw, 1]];
  const jawEnd = H.mouth.jawEnd ?? 1;
  const jawNarrowAt = (t) => lerp(1, H.mouth.narrow ?? 0.9, sstep(hinge + 0.02, hinge + (H.mouth.corner ?? 0.1) + 0.16, t));
  const lipPts = []; // for teeth: [{t, x, y}]
  for (const r of hs) {
    const z = r.t * H.len;
    const yc = cutY(r);
    const thm = cutTheta(r, yc);
    // upper skull arc
    const row = [];
    for (let j = 0; j <= K; j++) {
      const th = -thm + (2 * thm * j) / K;
      const [x, y] = secPoint(r, th);
      row.push(mb.v(hl(x, y, z, tmp), [headU(r.t), (1 + Math.cos(th)) / 2], [z * BUMP_DENSITY, (th / (2 * Math.PI)) * reps], WHITE, headSkin, headPart));
    }
    upperRows.push(row);
    if (r.t >= hinge) {
      const [xc] = secPoint(r, thm);
      const back = 1 - sstep(hinge, hinge + 0.5, r.t);
      const mcol = mixc(COL.mouth, COL.mouthDark, back);
      const prow = [];
      const vault = Math.min(r.top * 0.35, Math.abs(xc) * 0.6);
      for (let j = 0; j <= J; j++) {
        const u = 1 - (2 * j) / J; // +1 → -1
        prow.push(mb.v(hl(xc * u, yc + vault * (1 - u * u), z, tmp), [0.5, 0.5], [0, 0], Math.abs(u) > 0.99 ? LIP : mcol, headSkin, palatePart));
      }
      palateRows.push(prow);
      lipPts.push({ t: r.t, x: Math.abs(xc), y: yc, z });
      // lower jaw
      if (r.t <= jawEnd + 1e-6) {
        const jrow = [], frow = [];
        const nrw = jawNarrowAt(r.t);
        const yj = yc - 0.003 * (1 - nrw) / (1 - (H.mouth.narrow ?? 0.9) + 1e-6);
        for (let j = 0; j <= K; j++) {
          const th = thm + ((2 * Math.PI - 2 * thm) * j) / K;
          const [x, y] = secPoint(r, th, nrw);
          jrow.push(mb.v(hl(x, Math.min(y, yj), z, tmp), [headU(r.t), (1 + Math.cos(th)) / 2], [z * BUMP_DENSITY, (th / (2 * Math.PI)) * reps], WHITE, jawSkin, jawPart));
        }
        const xj = Math.abs(xc) * nrw;
        for (let j = 0; j <= J; j++) {
          const u = -1 + (2 * j) / J;
          frow.push(mb.v(hl(xj * u, yj - vault * 0.5 * (1 - u * u), z, tmp), [0.5, 0.5], [0, 0], Math.abs(u) > 0.99 ? LIP : mixc(mcol, COL.mouthDark, 0.6), jawSkin, floorPart));
        }
        jawRows.push(jrow); floorRows.push(frow);
      }
    }
  }
  mb.grid(upperRows);
  mb.grid(palateRows, HARD);
  mb.grid(jawRows);
  mb.grid(floorRows, HARD);
  { // close the snout tip, the back of the skull and both ends of the jaw
    const last = hs[hs.length - 1];
    const yc = cutY(last);
    const tipC = mb.v(hl(0, (yc + last.top) / 2, H.len + last.w * 0.35, tmp), [1, 0.7], [0, 0], WHITE, headSkin, headPart);
    mb.fan(tipC, upperRows[upperRows.length - 1]);
    { const lr = upperRows[upperRows.length - 1]; mb.tri(tipC, lr[0], lr[K]); }
    const backC = mb.v(hl(0, 0, -hs[0].w * 0.2, tmp), [U_BODY, 0.5], [0, 0], WHITE, headSkin, headPart);
    mb.fan(backC, upperRows[0], SKIN, true);
    const jl = jawRows.length - 1;
    const jr = hs.filter((r) => r.t >= hinge && r.t <= jawEnd + 1e-6)[jl];
    const jc = mb.v(hl(0, (cutY(jr) - jr.bot) / 2, jr.t * H.len + jr.w * 0.3, tmp), [1, 0.2], [0, 0], WHITE, jawSkin, jawPart);
    mb.fan(jc, jawRows[jl]);
    mb.tri(jc, jawRows[jl][0], jawRows[jl][K]);
  }
  // tongue
  {
    const k = hs.filter((r) => r.t >= hinge);
    const mid = k[Math.floor(k.length * 0.55)];
    const [xc] = secPoint(mid, cutTheta(mid, cutY(mid)));
    const tl = (jawEnd - hinge) * H.len * 0.36;
    ellipsoid(hl(0, cutY(mid) - Math.min(mid.top * 0.35, xc * 0.6) * 0.42, lerp(hinge, jawEnd, 0.52) * H.len), Math.abs(xc) * jawNarrowAt(0.7) * 0.55, Math.abs(xc) * 0.16, tl,
      jawSkin, COL.tongue, HARD, [X, hu, hf]);
  }
  // teeth
  if (H.teeth) {
    const T = H.teeth;
    const pts = lipPts.filter((p) => p.t >= (T.t0 ?? hinge + 0.12) && p.t <= (T.t1 ?? 0.98));
    for (let i = 0; i < T.n; i++) {
      const f = (i + 0.5) / T.n;
      const x = f * (pts.length - 1), i0 = Math.floor(x), tt = x - i0;
      const a = pts[i0], b = pts[Math.min(pts.length - 1, i0 + 1)];
      const px = lerp(a.x, b.x, tt) * 0.93, py = lerp(a.y, b.y, tt), pz = lerp(a.z, b.z, tt);
      const len = T.len * (0.65 + 0.5 * Math.sin(Math.PI * f)) * (i % 2 ? 0.8 : 1);
      for (const sd of [-1, 1]) {
        spike(hl(sd * px, py + len * 0.15, pz), hu.clone().negate().addScaledVector(X, sd * 0.12), len, T.r ?? len * 0.3, headSkin, COL.ivory, COL.ivory, { seg: 5, rings: 2, name: 'tooth' });
      }
    }
  }

  // ----------------------------------------------------------------- limbs
  const legs = [];
  const torsoRings = spine.rings.filter((r) => r.s >= sHip * 0.5 && r.s <= sChest + (1 - sChest) * 0.3);
  const projRing = (z) => torsoRings.reduce((best, r) => (Math.abs(r.z - z) < Math.abs(best.z - z) ? r : best), torsoRings[0]);
  const addLimb = (kind, side, cfg) => {
    const parent = kind === 'hind' ? 'hips' : 'chest';
    const at = spine.atF(cfg.at);
    const jx = side * cfg.x * at.w;
    const jy = at.y + cfg.y * (cfg.y < 0 ? at.hb : at.ht);
    const jz = at.z + (cfg.dz ?? 0);
    const n = cfg.segs.length;
    const footH = cfg.foot.h ?? 0.05;
    let k = 1;
    if (cfg.ground !== false) {
      const drop = cfg.segs.reduce((a, s) => a + s[0] * Math.cos(s[1] * DEG), 0);
      k = (jy - footH) / drop;
    }
    const L = cfg.segs.map((s) => s[0] * k);
    const A = cfg.segs.map((s) => s[1] * DEG);
    const footX = cfg.footX ?? 1;
    const pts = [new V3(jx, jy, jz)];
    for (let i = 0; i < n; i++) {
      const p = pts[i].clone();
      p.y -= L[i] * Math.cos(A[i]); p.z += L[i] * Math.sin(A[i]);
      p.x = jx * lerp(1, footX, (i + 1) / n);
      pts.push(p);
    }
    const sideName = side > 0 ? 'L' : 'R';
    const names = [];
    for (let i = 0; i < n; i++) {
      const nm = `${kind}${sideName}${i}`;
      addBone(nm, i === 0 ? parent : names[i - 1], pts[i]);
      names.push(nm);
    }
    const footName = `${kind}${sideName}F`;
    addBone(footName, names[n - 1], pts[n]);

    // skin tube
    const part = mb.newPart('limb');
    const rows = [];
    const subL = 4, Ml = 10;
    const flat = cfg.flat ?? 0.8;
    const dirs = L.map((_, i) => pts[i + 1].clone().sub(pts[i]).normalize());
    const total = L.reduce((a, b) => a + b, 0);
    const limbW = (i, u) => {
      // midpoint blending between limb segment bones
      if (u >= 0.5) { if (i === n - 1) return [[B[names[i]], 1]]; return [[B[names[i]], 1.5 - u], [B[names[i + 1]], u - 0.5]]; }
      if (i === 0) return [[B[names[0]], 1]];
      return [[B[names[i]], 0.5 + u], [B[names[i - 1]], 0.5 - u]];
    };
    const uBase = at.s * U_BODY;
    // limbs stay out of the belly gradient: a pale top of a leg reads as a sticking plaster
    const vMin = 1 - (spec.skin?.bellyStart ?? 0.5) + 0.02;
    const [vTop, vBot] = cfg.v ?? [vMin + 0.1, vMin];
    let dist = 0;
    const pushRing = (center, dir, rf, rs, w, frac) => {
      const fwd = new V3().crossVectors(dir, X).normalize(); // "up" of the ring = forward side of the limb
      // need dir = right × up  →  with right = X: X × fwd must equal dir
      const row = [];
      const own = sstep(0.2, 0.55, frac); // 0 = borrow the body's pattern, 1 = the limb's own colour
      for (let j = 0; j <= Ml; j++) {
        const th = (2 * Math.PI * j) / Ml;
        tmp.copy(center).addScaledVector(X, Math.sin(th) * rs).addScaledVector(fwd, Math.cos(th) * rf);
        // project the body's side pattern onto the upper limb so stripes flow across the thigh
        const br = projRing(tmp.z);
        const rel = clamp((tmp.y - br.y) / (tmp.y > br.y ? br.ht : br.hb), -0.2, 1);
        const pu = br.s * U_BODY, pv = Math.max(vMin, (1 + rel) / 2);
        row.push(mb.v(tmp, [lerp(pu, uBase + 0.015 * Math.cos(th), own), lerp(pv, lerp(vTop, vBot, frac), own)], [dist * BUMP_DENSITY, (j / Ml) * Math.max(3, Math.round(reps * 0.4))], WHITE, w, part));
      }
      rows.push(row);
    };
    // buried top ring
    dist = -cfg.r[0] * 0.7;
    pushRing(pts[0].clone().addScaledVector(dirs[0], -cfg.r[0] * 0.7).setX(jx * 0.8), dirs[0], cfg.r[0] * 0.75, cfg.r[0] * flat * 0.75, [[B[names[0]], 0.5], [B[parent], 0.5]], 0);
    for (let i = 0; i < n; i++) {
      for (let q = 0; q < subL; q++) {
        const u = q / subL;
        const center = pts[i].clone().lerp(pts[i + 1], u);
        let dir = dirs[i];
        if (q === 0 && i > 0) dir = dirs[i - 1].clone().add(dirs[i]).normalize();
        const bulge = 1 + (cfg.bulge?.[i] ?? 0) * Math.sin(Math.PI * u);
        const rf = lerp(cfg.r[i], cfg.r[i + 1], u) * bulge;
        dist = (L.slice(0, i).reduce((a, b) => a + b, 0) + L[i] * u);
        const w = (i === 0 && q === 0) ? [[B[names[0]], 0.75], [B[parent], 0.25]] : limbW(i, u);
        pushRing(center, dir, rf, rf * flat, w, dist / total);
      }
    }
    dist = total;
    pushRing(pts[n], dirs[n - 1], cfg.r[n], cfg.r[n] * flat, [[B[names[n - 1]], 0.5], [B[footName], 0.5]], 1);
    mb.grid(rows, SKIN);
    const topC = mb.v(pts[0].clone().addScaledVector(dirs[0], -cfg.r[0] * 0.9).setX(jx * 0.7), [uBase, vTop], [0, 0], WHITE, [[B[parent], 1]], part);
    mb.fan(topC, rows[0], SKIN, true);

    // foot
    const F = cfg.foot;
    const fs = [[B[footName], 1]];
    const end = pts[n];
    const rEnd = cfg.r[n];
    const uvFoot = [uBase, vBot];
    if (F.type === 'toes') {
      const nToe = F.n ?? 3;
      const spread = (F.spread ?? 24) * DEG;
      for (let tI = 0; tI < nToe; tI++) {
        const a = nToe === 1 ? 0 : lerp(-spread, spread, tI / (nToe - 1));
        const len = F.len * k * (1 - 0.22 * Math.abs(a / (spread || 1)));
        const rt = rEnd * 0.5;
        const dirT = new V3(Math.sin(a), 0, Math.cos(a));
        const start = end.clone().addScaledVector(dirT, -rEnd * 0.3);
        const tipP = new V3(end.x + dirT.x * len, rt * 0.75, end.z + dirT.z * len);
        const toeRows = [];
        const tp = mb.newPart('toe');
        const sideV = new V3().crossVectors(new V3(0, 1, 0), dirT).normalize();
        for (let q = 0; q <= 3; q++) {
          const u = q / 3;
          const cc = start.clone().lerp(tipP, u);
          const rr = lerp(rEnd * 0.8, rt, u) * (q === 3 ? 0.85 : 1);
          const row = [];
          for (let j = 0; j <= 6; j++) {
            const th = (2 * Math.PI * j) / 6;
            tmp.copy(cc).addScaledVector(sideV, Math.sin(th) * rr).addScaledVector(new V3(0, 1, 0), Math.cos(th) * rr * 0.8);
            row.push(mb.v(tmp, uvFoot, [u * 2, j / 6 * 2], WHITE, fs, tp));
          }
          toeRows.push(row);
        }
        mb.grid(toeRows, SKIN);
        { const tc = mb.v(tipP, uvFoot, [2, 0], WHITE, fs, tp); mb.fan(tc, toeRows[3]); }
        const cl = F.claw * k;
        spike(tipP.clone().setY(rt * 0.8), new V3(dirT.x, 0.25, dirT.z), cl, rt * 0.8, fs, COL.claw, COL.claw, { bend: new V3(dirT.x, -1.2, dirT.z).normalize(), curl: 1.4, seg: 5, rings: 3, name: 'claw' });
      }
    } else if (F.type === 'stump') {
      const rows2 = [];
      const fl = F.flare ?? 1.15;
      const ringsY = [[end.y * 0.45, fl, rEnd * 0.1], [0.012, fl * 0.96, rEnd * 0.12]];
      rows2.push(rows[rows.length - 1]);
      for (const [y, s, fz] of ringsY) {
        const row = [];
        for (let j = 0; j <= Ml; j++) {
          const th = (2 * Math.PI * j) / Ml;
          tmp.set(end.x + Math.sin(th) * rEnd * flat * s, y, end.z + fz + Math.cos(th) * rEnd * s);
          row.push(mb.v(tmp, uvFoot, [y * BUMP_DENSITY, j / Ml * 3], WHITE, fs, part));
        }
        rows2.push(row);
      }
      mb.grid(rows2, SKIN);
      const bc = mb.v(new V3(end.x, 0.004, end.z), uvFoot, [0, 0], WHITE, fs, part);
      mb.fan(bc, rows2[2]);
      const nails = F.nails ?? 3;
      for (let q = 0; q < nails; q++) {
        const a = lerp(-0.7, 0.7, nails === 1 ? 0.5 : q / (nails - 1));
        const nr = rEnd * (F.nail ?? 0.28);
        ellipsoid(new V3(end.x + Math.sin(a) * rEnd * flat * fl * 0.95, nr * 0.75, end.z + rEnd * 0.12 + Math.cos(a) * rEnd * fl * 0.95), nr, nr * 0.9, nr * 0.8, fs, COL.horn, HARD, null, [0.5, 0.5], 6, 4);
      }
    } else if (F.type === 'hand') {
      const nF = F.n ?? 2;
      const d = dirs[n - 1];
      ellipsoid(end.clone().addScaledVector(d, rEnd * 0.4), rEnd * 0.9, rEnd * 0.9, rEnd * 0.9, fs, WHITE, SKIN, null, uvFoot, 6, 4);
      for (let q = 0; q < nF; q++) {
        const off = nF === 1 ? 0 : lerp(-1, 1, q / (nF - 1));
        const dd = d.clone().addScaledVector(X, off * 0.35 * 1).normalize();
        spike(end.clone().addScaledVector(X, off * rEnd * 0.5).addScaledVector(d, rEnd * 0.5), dd, F.claw * k, rEnd * 0.42, fs, COL.claw, COL.claw, { bend: new V3(0, -0.3, -1), curl: 0.8, seg: 5, rings: 3 });
      }
    }
    legs.push({
      kind, side, bones: names.map((nm) => B[nm]), foot: B[footName], parent: B[parent],
      L, restAng: A, joint: pts[0].clone(), restFoot: pts[n].clone(), bend: cfg.bend ?? 1,
      ground: cfg.ground !== false, footH,
    });
  };
  for (const side of [1, -1]) {
    addLimb('hind', side, spec.hind);
    if (spec.fore) addLimb('fore', side, spec.fore);
  }

  // ---------------------------------------------------------------- extras
  const sOf = (f) => spine.atF(f).s;
  /** Extras address the spine by station index (f0/f1) so they survive age morphing. */
  const span = (cfg) => [cfg.f0 != null ? sOf(cfg.f0) : cfg.s0, cfg.f1 != null ? sOf(cfg.f1) : cfg.s1];
  const ctx = { sOf, span, mb, spine, surface, spike, ellipsoid, hl, hu, hf, X, B, headSkin, tubeWeights, COL, H, hs, secPoint, headU, spec, lin, mixc, reps };
  for (const ex of spec.extras ?? []) EXTRAS[ex.type](ctx, ex);

  // ----------------------------------------------------- eyes and anchors
  const E = H.eye;
  const er = hs.reduce((best, r) => (Math.abs(r.t - E.t) < Math.abs(best.t - E.t) ? r : best), hs[0]);
  const eth = Math.acos(clamp(Math.pow(clamp(E.y, 0, 1), hn / 2), -1, 1));
  const [ex, ey] = secPoint(er, eth);
  const eyes = [1, -1].map((sd) => {
    const out = new V3().addScaledVector(X, sd * Math.cos((E.fwd ?? 20) * DEG)).addScaledVector(hf, Math.sin((E.fwd ?? 20) * DEG)).addScaledVector(hu, E.upTilt ?? 0.12).normalize();
    const pos = hl(sd * (ex - E.r * (E.sink ?? 0.55)), ey, E.t * H.len);
    return { side: sd, pos: pos.sub(headJoint), dir: out, r: E.r };
  });
  const topAt = (t) => hs.reduce((best, r) => (Math.abs(r.t - t) < Math.abs(best.t - t) ? r : best), hs[0]);
  const hatT = H.hatT ?? Math.max(0.12, E.t - 0.12);
  const hatR = topAt(hatT);
  const neckEnd = spine.rings[spine.rings.length - 3];
  const anchors = {
    hat: { bone: B.head, pos: hl(0, hatR.top * 0.92, hatT * H.len).sub(headJoint), size: Math.min(hatR.w * 1.5, hatR.top * 2.2), up: hu.clone(), fwd: hf.clone() },
    glasses: { bone: B.head, pos: hl(0, ey, E.t * H.len).sub(headJoint), halfWidth: ex, eyeR: E.r, up: hu.clone(), fwd: hf.clone() },
    neck: (() => { const r = spine.atS(lerp(sChest, 1, spec.scarfAt ?? 0.72)); return { bone: tubeWeights(r.s)[0][0], pos: new V3(0, r.y, r.z), w: r.w, ht: r.ht, hb: r.hb, tan: new V3(0, r.ty, r.tz) }; })(),
    back: (() => { const r = spine.atS(lerp(sHip, sChest, 0.7)); return { bone: tubeWeights(r.s)[0][0], pos: new V3(0, r.y + r.ht, r.z), w: r.w, tan: new V3(0, r.ty, r.tz) }; })(),
  };
  for (const k of ['neck', 'back']) anchors[k].pos.sub(bones[anchors[k].bone].pos);

  const geometry = mb.build();
  geometry.userData.mb = mb;
  const bb = geometry.boundingBox;
  return {
    geometry, bones, B, legs, eyes, anchors,
    chains: {
      tail: Array.from({ length: nT }, (_, i) => B['tail' + (i + 1)]),
      spine: Array.from({ length: nS }, (_, i) => B['spine' + (i + 1)]),
      neck: Array.from({ length: nN }, (_, i) => B['neck' + (i + 1)]),
    },
    dims: {
      length: bb.max.z - bb.min.z, height: bb.max.y, front: bb.max.z, back: bb.min.z, width: bb.max.x * 2,
      hipY: bones[B.hips].pos.y, headJoint: headJoint.clone(), headLen: H.len, headPitch,
      snout: hl(0, 0, H.len), mouth: hl(0, H.mouth.y1, H.len * 0.85),
      chin: (() => { const r = hs.reduce((b, q) => (Math.abs(q.t - 0.88) < Math.abs(b.t - 0.88) ? q : b), hs[0]); return hl(0, -r.bot, H.len * 0.9); })(),
      bodyR: Math.max(...spine.rings.map((r) => r.w)),
    },
    jawHinge,
    // rest-pose measurements the rig needs to lay the animal down or bring its mouth to the ground
    rest: {
      // underside of the head, relative to the head joint (sagittal plane): [{y, z}]
      headBottom: hs.filter((_, i) => i % 2 === 0 || i === hs.length - 1).map((r) => { const q = hl(0, -r.bot, r.t * H.len).sub(headJoint); return { y: q.y, z: q.z }; }),
      // half thickness of the tail at each tail bone, base → tip
      tailR: tailS.map((ts) => spine.atS(ts).hb).concat([spine.rings[0].hb]),
      tailTip: new V3(0, spine.rings[0].y, spine.rings[0].z),
      // half thickness of the neck below each neck bone
      neckR: neckS.map((ns) => spine.atS(ns).hb),
    },
  };
}

// --------------------------------------------------------------------------
// Species-specific decorations. Each takes the shared build context + config.
// --------------------------------------------------------------------------
const EXTRAS = {
  /** Horns / bumps on the head. cfg.list = [{t, y, x, dir:[x,y,z] head-local, len, r, curl, sym}] */
  horns(c, cfg) {
    for (const h of cfg.list) {
      for (const sd of h.sym === false ? [0] : [1, -1]) {
        const base = c.hl((sd || 0) * h.x, h.y, h.t * c.H.len);
        const dir = new V3().addScaledVector(c.X, (sd || 0) * h.dir[0]).addScaledVector(c.hu, h.dir[1]).addScaledVector(c.hf, h.dir[2]);
        const bend = h.bend ? new V3().addScaledVector(c.X, (sd || 0) * h.bend[0]).addScaledVector(c.hu, h.bend[1]).addScaledVector(c.hf, h.bend[2]).normalize() : null;
        c.spike(base, dir, h.len, h.r, c.headSkin, h.dark ? c.COL.hornDark : c.COL.horn, c.COL.ivory, { bend, curl: h.curl ?? 0, seg: 7, rings: 5 });
      }
    }
  },

  /** Ceratopsian neck frill: a dished fan rising from the back of the skull. */
  frill(c, cfg) {
    const { mb, hl, headSkin } = c;
    const N = 16, Rn = 4;
    const part = mb.newPart(), partB = mb.newPart();
    const front = [], back = [];
    const tint = c.lin(cfg.tint ?? 0xffffff), rim = c.lin(cfg.rim ?? 0xffb0a0);
    const z0 = cfg.t * c.H.len;
    const tilt = (cfg.tilt ?? 40) * DEG;
    for (let i = 0; i <= Rn; i++) {
      const u = i / Rn;
      const rowF = [], rowB = [];
      for (let j = 0; j <= N; j++) {
        const f = j / N;
        const phi = lerp(-cfg.span, cfg.span, f) * DEG;
        const scallop = 1 + (cfg.scallop ?? 0.04) * Math.cos(f * Math.PI * (cfg.lobes ?? 10));
        const R = cfg.r * (1 - (cfg.notch ?? 0.1) * Math.pow(Math.abs(Math.sin(phi * 0.5)), 2)) * (u === 1 ? scallop : 1);
        const rr = lerp(cfg.inner, R, u);
        const dish = Math.sin(u * Math.PI * 0.5);
        const x = Math.sin(phi) * rr * (cfg.wide ?? 1), y = Math.cos(phi) * rr * Math.cos(tilt * dish) + (cfg.y ?? 0);
        const z = z0 - rr * Math.sin(tilt * dish) * (0.6 + 0.4 * Math.cos(phi));
        const col = mixc(tint, rim, Math.pow(u, 2.5));
        const uv = [c.headU(0.02 + 0.1 * (1 - u)), (1 + Math.cos(phi)) / 2];
        rowF.push(mb.v(hl(x, y, z + 0.012 * (1 - u)), uv, [f * 6, u * 2], col, headSkin, part));
        rowB.push(mb.v(hl(x, y, z - 0.03 * (1 - u) - 0.004), uv, [f * 6, u * 2], col, headSkin, u === 1 ? part : partB));
      }
      front.push(rowF); back.push(rowB);
    }
    mb.grid(front, SKIN, true);
    mb.grid(back, SKIN, false);
    if (cfg.studs) {
      for (let j = 0; j <= N; j += 2) {
        const f = j / N, phi = lerp(-cfg.span, cfg.span, f) * DEG;
        const R = cfg.r * (1 - (cfg.notch ?? 0.1) * Math.pow(Math.abs(Math.sin(phi * 0.5)), 2));
        const x = Math.sin(phi) * R * (cfg.wide ?? 1), y = Math.cos(phi) * R * Math.cos(tilt) + (cfg.y ?? 0);
        const z = z0 - R * Math.sin(tilt) * (0.6 + 0.4 * Math.cos(phi));
        c.ellipsoid(hl(x, y, z), cfg.studs, cfg.studs, cfg.studs * 0.7, headSkin, c.COL.horn, HARD, null, [0.5, 0.5], 6, 4);
      }
    }
  },

  /** Stegosaur plates: two staggered rows of kite-shaped plates along the back. */
  plates(c, cfg) {
    const { mb } = c;
    const tintA = c.lin(cfg.base ?? 0xffffff), tintB = c.lin(cfg.tip ?? 0xff8855);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.n; i++) {
      const f = i / (cfg.n - 1);
      const s = lerp(s0, s1, f);
      const size = cfg.size * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * Math.pow(f, cfg.skew ?? 0.8)), 0.8));
      const sd = i % 2 ? 1 : -1;
      const sf = c.surface(s, sd * (cfg.spread ?? 0.22));
      const upV = sf.up.clone().addScaledVector(c.X, sd * (cfg.lean ?? 0.18)).normalize();
      const along = sf.tan;
      const thick = new V3().crossVectors(along, upV).normalize();
      const base = sf.p.clone().addScaledVector(upV, -size * 0.12);
      const outline = [[-0.42, 0], [-0.52, 0.42], [-0.3, 0.8], [0, 1], [0.3, 0.8], [0.52, 0.42], [0.42, 0]];
      const part = mb.newPart();
      const ring = outline.map(([a, h]) => mb.v(base.clone().addScaledVector(along, a * size * (cfg.wide ?? 0.9)).addScaledVector(upV, h * size), [0.5, 0.5], [a, h], mixc(tintA, tintB, h), sf.w, part));
      for (const q of [1, -1]) {
        const cen = mb.v(base.clone().addScaledVector(upV, size * 0.42).addScaledVector(thick, q * size * 0.07), [0.5, 0.5], [0, 0.4], mixc(tintA, tintB, 0.35), sf.w, part);
        mb.fan(cen, ring, HARD, q < 0);
      }
    }
  },

  /** Thagomizer / tail spikes: pairs of spikes near the tail tip. */
  tailSpikes(c, cfg) {
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.pairs; i++) {
      const s = lerp(s0, s1, cfg.pairs === 1 ? 0 : i / (cfg.pairs - 1));
      for (const sd of [1, -1]) {
        const sf = c.surface(s, sd * (cfg.th ?? 1.0));
        const dir = new V3().addScaledVector(c.X, sd).addScaledVector(sf.up, cfg.up ?? 0.9).addScaledVector(sf.tan, -(cfg.back ?? 0.5)).normalize();
        c.spike(sf.p.clone().addScaledVector(dir, -cfg.r), dir, cfg.len, cfg.r, sf.w, c.COL.horn, c.COL.ivory, { seg: 6, rings: 3 });
      }
    }
  },

  /** Ankylosaur tail club. */
  club(c, cfg) {
    const sf = c.surface(cfg.f != null ? c.sOf(cfg.f) : (cfg.s ?? 0.02), 0);
    const cen = new V3(0, sf.r.y, sf.r.z);
    const col = c.lin(cfg.color ?? 0xcbbd9a);
    for (const sd of [1, -1]) {
      c.ellipsoid(cen.clone().addScaledVector(c.X, sd * cfg.r * 0.55), cfg.r * 0.8, cfg.r * 0.62, cfg.r, sf.w, col, HARD, null, [0.5, 0.5], 8, 6);
    }
    c.ellipsoid(cen.clone().addScaledVector(sf.tan, -cfg.r * 0.5), cfg.r * 0.6, cfg.r * 0.5, cfg.r * 0.7, sf.w, col, HARD, null, [0.5, 0.5], 8, 6);
  },

  /** Rows of armour: bumps or spikes laid out on the back. */
  armor(c, cfg) {
    const col = c.lin(cfg.color ?? 0xd6c9a8), tipCol = c.lin(cfg.tipColor ?? 0xf3ead2);
    const rowsN = cfg.rows;
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < rowsN; i++) {
      const f = i / (rowsN - 1);
      const s = lerp(s0, s1, f);
      const r = c.spine.atS(s);
      const scale = (cfg.taper ? Math.max(0.35, Math.min(1, r.w / c.spec._maxW * 1.15)) : 1);
      for (const th of cfg.angles) {
        for (const sd of th === 0 ? [1] : [1, -1]) {
          const a = sd * th + ((i % 2) ? (cfg.stagger ?? 0) : 0) * sd;
          const sf = c.surface(s, a);
          const size = cfg.size * scale * (th > 1.2 ? (cfg.edgeScale ?? 1) : 1);
          if (cfg.spiky || (cfg.edgeSpikes && th > 1.2)) {
            const dir = sf.n.clone().addScaledVector(sf.up, 0.25).normalize();
            c.spike(sf.p.clone().addScaledVector(sf.n, -size * 0.3), dir, size * (cfg.spikeLen ?? 2.2), size * 0.75, sf.w, col, tipCol, { seg: 6, rings: 3 });
          } else {
            const side = new V3().crossVectors(sf.tan, sf.n).normalize();
            c.ellipsoid(sf.p.clone().addScaledVector(sf.n, -size * 0.15), size, size * (cfg.height ?? 0.55), size * 1.15, sf.w, (t) => mixc(tipCol, col, Math.min(1, t * 1.6)), HARD, [side, sf.n, sf.tan], [0.5, 0.5], 6, 4);
          }
        }
      }
    }
  },

  /** Spinosaur sail / dorsal ridge: thin fin following the spine. */
  sail(c, cfg) {
    const { mb } = c;
    const N = cfg.n ?? 22, Hn = 4;
    const left = [], right = [];
    const part = mb.newPart();
    const tint = c.lin(cfg.tint ?? 0xffffff), tintTop = c.lin(cfg.tintTop ?? 0xffc9a0);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const s = lerp(s0, s1, f);
      const sf = c.surface(s, 0);
      const prof = Math.pow(Math.sin(Math.PI * Math.pow(f, cfg.skew ?? 1)), cfg.pow ?? 0.6);
      const h = cfg.h * prof * (1 + (cfg.ripple ?? 0.04) * Math.cos(i * Math.PI));
      const rowL = [], rowR = [];
      for (let k = 0; k <= Hn; k++) {
        const u = k / Hn;
        const th = cfg.thick * (1 - u) * (0.4 + 0.6 * prof);
        const p = sf.p.clone().addScaledVector(sf.up, -0.02 + h * u);
        const col = mixc(tint, tintTop, u * u);
        const stripe = (i % 2 === 0) ? 1 : 0.9;
        const cc = [col[0] * stripe, col[1] * stripe, col[2] * stripe];
        const uv = [sf.r.s * U_BODY, lerp(0.97, cfg.vTop ?? 0.62, Math.min(1, u * 2.5))];
        rowL.push(mb.v(p.clone().addScaledVector(c.X, th), uv, [s * 20, u * 3], cc, sf.w, part));
        rowR.push(mb.v(p.clone().addScaledVector(c.X, -th), uv, [s * 20, u * 3], cc, sf.w, part));
      }
      left.push(rowL); right.push(rowR);
    }
    mb.grid(left, SKIN, true);
    mb.grid(right, SKIN, false);
  },

  /** Hadrosaur tube crest (Parasaurolophus) or any curved lump on the skull. */
  crest(c, cfg) {
    const { mb, hl, headSkin } = c;
    const part = mb.newPart();
    const N = 9, Mr = 8;
    const rows = [];
    const tint = c.lin(cfg.tint ?? 0xffffff), tintEnd = c.lin(cfg.tintEnd ?? 0xff9a7a);
    // quadratic bezier in the head's sagittal plane: [z, y] head-local
    const [p0, p1, p2] = cfg.path;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const z = (1 - t) * (1 - t) * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0];
      const y = (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1];
      const dz = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
      const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
      const l = Math.hypot(dz, dy) || 1;
      const ny = dz / l, nz = -dy / l; // perpendicular in plane
      const rr = lerp(cfg.r0, cfg.r1, t) * (i === N ? 0.6 : 1);
      const row = [];
      for (let j = 0; j <= Mr; j++) {
        const th = (2 * Math.PI * j) / Mr;
        const ox = Math.sin(th) * rr * (cfg.flat ?? 0.7), on = Math.cos(th) * rr;
        row.push(mb.v(hl(ox, y + ny * on, z + nz * on), [c.headU(0.3), lerp(0.9, 0.62, Math.min(1, t * 3))], [t * 4, j / Mr * 3], mixc(tint, tintEnd, t), headSkin, part));
      }
      rows.push(row);
    }
    mb.grid(rows, SKIN);
    const end = mb.v(hl(0, p2[1] + (p2[1] - p1[1]) * 0.08, p2[0] + (p2[0] - p1[0]) * 0.08), [c.headU(0.3), 0.95], [0, 0], tintEnd, headSkin, part);
    mb.fan(end, rows[N], SKIN);
  },

  /** Flat bony crests in pairs (Dilophosaurus) or a single midline fin. */
  fins(c, cfg) {
    for (const f of cfg.list) {
      for (const sd of f.sym === false ? [0] : [1, -1]) {
        const base = c.hl((sd || 0) * f.x, f.y, f.t * c.H.len);
        const part = c.mb.newPart();
        const along = c.hf, upV = c.hu.clone().addScaledVector(c.X, (sd || 0) * (f.lean ?? 0.2)).normalize();
        const col = c.lin(f.color ?? 0xff8a5c), colB = c.lin(f.base ?? 0xffffff);
        const outline = [[-0.5, 0], [-0.45, 0.6], [-0.1, 1], [0.3, 0.75], [0.5, 0]];
        const ring = outline.map(([a, h]) => c.mb.v(base.clone().addScaledVector(along, a * f.len).addScaledVector(upV, h * f.h), [0.5, 0.5], [a, h], mixc(colB, col, h), c.headSkin, part));
        for (const q of [1, -1]) {
          const cen = c.mb.v(base.clone().addScaledVector(upV, f.h * 0.4).addScaledVector(c.X, q * f.h * 0.08), [0.5, 0.5], [0, 0.4], mixc(colB, col, 0.4), c.headSkin, part);
          c.mb.fan(cen, ring, HARD, q > 0);
        }
      }
    }
  },

  /** Simple feather tufts: flat quills fanned from a point on the body. */
  quills(c, cfg) {
    const col = c.lin(cfg.color ?? 0xffffff), tipCol = c.lin(cfg.tip ?? 0xffffff);
    const [s0, s1] = c.span(cfg);
    for (let i = 0; i < cfg.n; i++) {
      const f = cfg.n === 1 ? 0.5 : i / (cfg.n - 1);
      const s = lerp(s0, s1, f);
      for (const sd of cfg.sym ? [1, -1] : [1]) {
        const sf = c.surface(s, sd * (cfg.th ?? 0));
        const dir = sf.n.clone().multiplyScalar(cfg.out ?? 0.6).addScaledVector(sf.tan, -(cfg.back ?? 1)).addScaledVector(sf.up, cfg.up ?? 0.3).normalize();
        const len = cfg.len * (0.6 + 0.4 * Math.sin(Math.PI * f));
        c.spike(sf.p.clone().addScaledVector(dir, -len * 0.1), dir, len, cfg.r, sf.w, col, tipCol, { seg: 4, rings: 2, flat: 0.25, side: new V3().crossVectors(dir, sf.n.lengthSq() ? sf.n : c.X).normalize() });
      }
    }
  },
};

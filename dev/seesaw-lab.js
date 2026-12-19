// Seesaw lab (feasibility spike): two dinosaurs sitting in round padded tubs on a plank, facing the child.
//   /dev/seesaw-lab.html?grid=1&stage=2          every species on its own seesaw (two of it), drawn the same size
//        &norm=0                                 …at true relative size instead
//        &cols=5 &rot=0 &pitch=20 &ids=trex,…    columns, turn angle of each seesaw (0 = the game camera's front), which species
//   /dev/seesaw-lab.html?pair=trex:2,velociraptor:1   one seesaw, two riders (species:stage; "-" = an empty seat)
//   &tilt=14                                     the plank's tilt in degrees (the right end up)
//   &counter=0.5                                 share of the tilt each rider leans back against (bodyRoll)
//   &sit={"tail":0.5} &seat={"drop":0.4}         JSON merged over every species' spec.sit / the seat pose (model.seatAt)
//   &look=-0.12                                  lookPitch of the riders
//   &sitpitch=1.35                               the body's pitch in the seat (0 = each species' own sit-up trick)
// The seat pose is the sit-up trick body (P.sitUp) plus model.js `seat`: hind feet hang over the tub's front rim, front feet
// rest on it. The tub is sized to the rider from its own posed mesh (see seatFor). window.labReady when drawn;
// window.seatInfo has the numbers.
// (The game itself does not use this page's sit-up + seat mix: it poses a rider with P.seat alone, which blends to model.seatUp, a
// sit-up solved at pitch 1.35 (species.js `seat` overrides it, the Stegosaurus 1.6), and world/seesaw.js sizes the tubs.)
import * as THREE from '../src/three.js';
import { DinoModel } from '../src/dino/model.js';
import { SPECIES, SPECIES_IDS } from '../src/dino/species.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.get(k) != null && q.get(k) !== '' ? Number(q.get(k)) : d);
const DEG = Math.PI / 180;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d0ee);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x6b7a4a, 1.5));
const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
sun.position.set(4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 0.1, far: 80 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x7db557, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// sitting in a tub the body is more upright than the sit-up trick (pitch ≈ 1.35 rad, not 0.75–1.0): leaning at the trick's
// angle a four-legged one hung out over the front rim (in the real toy: a seat variant solved next to spec.sit, model.js)
// The Stegosaurus' back slopes down to its short front legs: at 1.35 it still hunched forward over the rim, 1.6 sits it up
// (1.9 sank it: rim too low, legs through the wall).
const SEAT_PITCH = num('sitpitch', 1.35), SEAT_PITCH_OF = { stegosaurus: 1.6 };
for (const [id, sp] of Object.entries(SPECIES)) {
  const p = q.get('sitpitch') != null ? SEAT_PITCH : SEAT_PITCH_OF[id] ?? SEAT_PITCH;
  sp.sit = { ...(sp.sit ?? {}), ...(p ? { pitch: p } : {}), ...(q.get('sit') ? JSON.parse(q.get('sit')) : {}) };
}
const seatOv = q.get('seat') ? JSON.parse(q.get('seat')) : {};
const tilt = num('tilt', 14) * DEG, counter = num('counter', 0.5), look = num('look', -0.12);

const mat = (c, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const M = {
  plank: mat(0xf2b84b, 0.7), pivot: mat(0x4f8fd8), wallA: mat(0xe8544e), wallB: mat(0x3f8fe0), pad: mat(0xfff0c8, 0.9), floor: mat(0xd9c89c, 0.9),
};

/** Pose a rider: the sit-up trick's body, in the seat (legs over the rim), a happy face. */
function pose(m, roll = 0) {
  const P = m.pose;
  for (const k in P) P[k] = 0;
  P.sitUp = 1; P.seat = m.seatAt ? 1 : 0; P.lookPitch = look; P.lidL = 0.5; P.jaw = 0.3; P.bodyRoll = roll;
  m.blinkT = 1e9;
  for (let i = 0; i < 240; i++) m.update(1 / 60);
}

const _v = new THREE.Vector3();
/**
 * Size the tub to the rider: pose it sitting up (rump on y = 0), then take the hull of its body (no legs, no tail past the
 * first bone) below the rim. The rim is a little below the hip joint (minus the thigh's radius), so the thighs go over it.
 * All in design units of the rider (× m.scale for metres).
 */
function seatFor(m) {
  m.seatAt = null;
  pose(m);
  m.group.updateMatrixWorld(true);
  const hind = m.legs.find((l) => l.kind === 'hind');
  const legBones = new Set(m.legs.flatMap((l) => [...l.bones, l.footBone]).map((b) => m.bones.indexOf(b)));
  const tailBones = new Set(m.tail.slice(1).map((b) => m.bones.indexOf(b)));
  // the hind hip joint, in design units (root space)
  const hj = hind.bones[0].getWorldPosition(new THREE.Vector3()).sub(m.group.position).divideScalar(m.scale);
  const thighR = (m.spec.hind.r?.[0] ?? 0.2);
  const rimY = hj.y - thighR * (seatOv.rimK ?? 0);
  const geo = m.mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, n = geo.attributes.position.count;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = 0;
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (legBones.has(best) || tailBones.has(best)) continue;
    m.mesh.getVertexPosition(i, _v);
    top = Math.max(top, _v.y);
    if (_v.y > rimY + hj.y * (seatOv.band ?? 0.5)) continue; // (the belly just above the rim too: the rim goes round the body, not under it)
    x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); z0 = Math.min(z0, _v.z); z1 = Math.max(z1, _v.z);
  }
  const cz = (z0 + z1) / 2, rx = (x1 - x0) / 2, rz = (z1 - z0) / 2;
  const R = Math.max(rx, rz) * (seatOv.pad ?? 1.1);
  return { R, rimY, cz, rx, rz, hipJ: hj.y, thighR, top, bodyR: m.dims.bodyR, hipW: m.spec.spine[m.spec.hip][2], scale: m.scale };
}

/**
 * Clipping probe of a seated rider (counts of skinned vertices): `wall` legs or tail inside the tub's wall, `out` body below
 * the rim outside the tub, `under` anything below the grass (m, how deep), `rimTop` of the tail over the back rim.
 */
function probe(m, tub, r, h) {
  tub.parent.parent.updateMatrixWorld(true); // (the seesaw, not placed yet: its space is the park's, the grass at y = 0)
  const legBones = new Set(m.legs.flatMap((l) => [...l.bones, l.footBone]).map((b) => m.bones.indexOf(b)));
  const tailBones = new Set(m.tail.map((b) => m.bones.indexOf(b)));
  const geo = m.mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, n = geo.attributes.position.count;
  const { wall: wt, base } = tub.userData;
  let wall = 0, out = 0, under = 0, deep = 0, tailWall = 0;
  const w = new THREE.Vector3(), l = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > bw) { bw = x; best = si.getComponent(i, k); } }
    m.mesh.getVertexPosition(i, w);
    w.applyMatrix4(m.mesh.matrixWorld);
    if (w.y < -0.01) { under++; deep = Math.max(deep, -w.y); }
    l.copy(w); tub.worldToLocal(l);
    const rr = Math.hypot(l.x, l.z), inWall = rr > r && rr < r + wt * 1.9 && l.y > -base && l.y < h + wt * 0.9;
    if (legBones.has(best)) { if (inWall) wall++; }
    else if (tailBones.has(best)) { if (inWall) tailWall++; }
    else if (l.y < h && rr > r + wt) out++;
  }
  return { wall, tailWall, out, under, deep: Math.round(deep * 100) / 100 };
}

/** A round padded tub (origin: the middle of its floor, where the rump sits), r / h in metres. */
function makeTub(r, h, wallMat) {
  const g = new THREE.Group(), wall = Math.max(0.05, r * 0.12), base = Math.max(0.05, r * 0.14);
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(r + wall, (r + wall) * 0.92, h + base, 40, 1, true), wallMat);
  outer.position.y = (h - base) / 2;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, h, 40, 1, true), M.pad);
  inner.material = M.pad.clone(); inner.material.side = THREE.BackSide; inner.position.y = h / 2;
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, (r + wall) * 0.92, base, 40), M.floor);
  floor.position.y = -base / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r + wall / 2, wall * 0.95, 14, 48), M.pad);
  rim.rotation.x = Math.PI / 2; rim.position.y = h;
  for (const o of [outer, inner, floor, rim]) { o.castShadow = true; o.receiveShadow = true; g.add(o); }
  g.userData = { base, wall };
  return g;
}

/**
 * One seesaw with riders [left, right] (DinoModel or null). The right end is up by `tilt`.
 * Returns { group, width, height } in metres.
 */
function makeSeesaw(riders) {
  const seats = riders.map((m) => (m ? seatFor(m) : null));
  const R = seats.map((s) => (s ? s.R * s.scale : 0));
  const Rm = Math.max(0.3, ...R);
  const H = seats.map((s) => (s ? Math.max(0.12, s.rimY * s.scale) : Rm * 0.6));
  const legM = Math.max(0.3, ...riders.map((m) => (m ? m.legs.find((l) => l.kind === 'hind').L.reduce((a, b) => a + b, 0) * m.scale : 0)));
  const d = Math.max(Rm * 1.55 + 0.25, legM * num('dk', 1.6)); // pivot → tub centre: long enough that the up end's feet dangle
  const t = Math.max(0.08, Rm * 0.16), ext = Rm * 0.9;
  const hp = (d + ext) * Math.sin(tilt) + t / 2 + 0.03; // the down end's plank just touches the grass
  const group = new THREE.Group(), plank = new THREE.Group();
  plank.position.y = hp; plank.rotation.z = tilt;
  group.add(plank);
  const board = new THREE.Mesh(new THREE.BoxGeometry(2 * (d + ext), t, Math.max(0.25, Rm * 0.7)), M.plank);
  board.castShadow = board.receiveShadow = true;
  plank.add(board);
  const piv = new THREE.Mesh(new THREE.CylinderGeometry(0.02, hp * 0.75, hp, 4), M.pivot);
  piv.rotation.y = Math.PI / 4; piv.position.y = hp / 2; piv.castShadow = true;
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.7, t * 0.7, Math.max(0.3, Rm * 0.8), 16), M.pivot);
  axle.rotation.x = Math.PI / 2; axle.position.y = hp;
  group.add(piv, axle);
  const info = [];
  riders.forEach((m, i) => {
    const side = i === 0 ? -1 : 1, r = R[i] || Rm * 0.8, h = H[i];
    const tub = makeTub(r, h, i === 0 ? M.wallA : M.wallB);
    tub.position.set(side * d, t / 2 + tub.userData.base, 0);
    plank.add(tub);
    if (!m) return;
    const s = seats[i];
    // where the grass is under its feet, in the rider's root space (design units): the low end kicks off the ground
    const footX = side * d, tubFloorY = hp + Math.sin(tilt) * footX + (t / 2 + tub.userData.base) * Math.cos(tilt);
    m.seatAt = {
      rimY: s.rimY, rimZ: s.cz + s.R + tub.userData.wall / s.scale, drop: 0.35, out: 0.25, toe: 0.4, meta: 0.25, foreUp: 0.05, tail: 0.7, tailDown: 0.3,
      ...seatOv,
    };
    m.seatAt.floorY = -tubFloorY / s.scale / Math.cos(tilt);
    if (side < 0) m.seatAt.tailDown *= seatOv.tailLow ?? 0.25; // (the low end: the tail lies out behind on the grass instead of hanging into it)
    m.group.position.set(0, 0, -s.cz * s.scale);
    tub.add(m.group);
    pose(m, -tilt * counter * 1);
    const clip = probe(m, tub, r, h);
    info.push({ ...clip, len: Math.round(m.dims.length * m.scale * 100) / 100, sp: m.speciesId, stage: m.stage, ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(v * 1000) / 1000])), Rm: Math.round(r * 100) / 100 });
  });
  const width = 2 * (d + ext + Rm * 0.2);
  const height = hp + (d + ext) * Math.sin(tilt) + Math.max(...riders.map((m, i) => (m ? seats[i].top * m.scale : 0)));
  return { group, width, height, info };
}

const make = (id, stage, seed) => { const m = new DinoModel(id, { seed }, stage); return m; };
const stage = num('stage', 2), seed = num('seed', 7);
const all = [];
let camera;
const aspect = innerWidth / innerHeight, pitch = num('pitch', 20) * DEG;
const labels = [];
if (q.get('pair')) {
  const riders = q.get('pair').split(',').map((p, i) => { if (p === '-') return null; const [id, st] = p.split(':'); return make(id, st != null ? Number(st) : stage, seed + i); });
  const S = makeSeesaw(riders);
  S.group.rotation.y = num('rot', 0) * DEG;
  scene.add(S.group);
  all.push(S);
  camera = new THREE.PerspectiveCamera(num('fov', 43), aspect, 0.1, 400);
  const tanH = Math.tan((camera.fov * DEG) / 2);
  const dist = Math.max((S.width * 0.62) / tanH / aspect, (S.height * 0.62) / tanH) * num('zoom', 1.3);
  const lookY = S.height * 0.45;
  camera.position.set(0, lookY + dist * Math.sin(pitch), dist * Math.cos(pitch));
  camera.lookAt(0, lookY, 0);
} else {
  const ids = (q.get('ids') ?? SPECIES_IDS.join(',')).split(',');
  const cols = num('cols', 5), rows = Math.ceil(ids.length / cols), norm = q.get('norm') !== '0';
  const list = ids.map((id, i) => {
    const S = makeSeesaw([make(id, stage, seed + 2 * i), make(id, stage, seed + 2 * i + 1)]);
    S.id = id;
    S.group.rotation.y = num('rot', 0) * DEG;
    scene.add(S.group);
    all.push(S);
    return S;
  });
  const big = Math.max(...list.map((S) => Math.max(S.width, S.height * 1.3)));
  const cell = norm ? 1 : big;
  let maxH = 0;
  list.forEach((S, i) => {
    const k = norm ? 1 / Math.max(S.width, S.height * 1.3) : 1;
    S.group.scale.setScalar(k);
    maxH = Math.max(maxH, S.height * k);
    S.cell = [(i % cols - (cols - 1) / 2) * cell * 1.2, Math.floor(i / cols)];
  });
  const cellH = maxH * 1.15;
  const rowGap = cellH / Math.sin(pitch);
  list.forEach((S) => S.group.position.set(S.cell[0], 0, (S.cell[1] - (rows - 1) / 2) * rowGap));
  const hw = (cols * cell * 1.2) / 2, hh = Math.max(hw / aspect, rows * cellH * 0.55);
  camera = new THREE.OrthographicCamera(-hh * aspect, hh * aspect, hh, -hh, 0.1, 2000);
  const lift = maxH * 0.45 / Math.cos(pitch);
  camera.position.set(0, lift + 500 * Math.sin(pitch), 500 * Math.cos(pitch));
  camera.lookAt(0, lift, 0);
  if (q.get('labels') !== '0') for (const S of list) labels.push([S, S.id]);
}
window.seatInfo = all.map((S) => S.info);
console.log('SEESAW ' + JSON.stringify(window.seatInfo.flat().map((o) => [o.sp, o.stage, o.len, o.wall, o.tailWall, o.out, o.under, o.deep, o.R, o.rimY])));
scene.updateMatrixWorld(true);
for (const [S, text] of labels) {
  const el = document.createElement('div');
  el.className = 'lbl'; el.textContent = text;
  const p = S.group.position.clone().project(camera);
  el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
  el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight + 8}px`;
  document.body.appendChild(el);
}
let frames = 0;
function frame() {
  renderer.render(scene, camera);
  if (++frames >= 2) window.labReady = true;
  requestAnimationFrame(frame);
}
frame();

// DinoModel: a built dinosaur ready to put in a scene.
// Owns the skinned mesh, skeleton, eyes and the procedural animation.
// It knows nothing about game rules – actor.js drives it by writing targets
// into `model.pose`; update() smooths them and poses the skeleton.
//
// All animation is procedural (no clips): leg IK in the sagittal plane, a
// travelling wave down the tail, look-at distributed over the neck, springs
// everywhere. See notes/dino-builder.md.
import * as THREE from '../three.js';
import { buildDino } from './build.js';
import { SPECIES, applyAge } from './species.js';
import { makeSkinTexture, getScaleBump, getEyeTexture } from './skin.js';

const V3 = THREE.Vector3;
export const STAGE_AGE = [0, 0.5, 1]; // baby, kid, adult
/** Global size of dinosaurs in the park: specs are authored at 1.0, the paddock wants them smaller. */
export const WORLD_SCALE = 0.72;
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const sstep = THREE.MathUtils.smoothstep;
const TAU = Math.PI * 2;

const BROW_TILT = 0.62; // radians of lid slant at brow = ±1
const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const hiGeo = new THREE.SphereGeometry(1, 8, 6);

/** How quickly each pose channel follows its target (1/seconds). */
const RATE = {
  speed: 8, turn: 6, crouch: 3.2, lookYaw: 7, lookPitch: 7, headTilt: 6, headDown: 4.5, jaw: 16,
  tailWag: 5, tailLift: 4, bodyPitch: 7, bodyRoll: 6, squash: 14, lidU: 14, lidL: 10, shake: 10,
  nod: 10, wiggle: 6, armWave: 6, sideLie: 2.5, sit: 3.5, brow: 9,
};

export class DinoModel {
  /**
   * @param {string} speciesId
   * @param {{seed:number}} genes
   * @param {number} stage 0 baby · 1 kid · 2 adult
   */
  constructor(speciesId, genes, stage = 2) {
    this.speciesId = speciesId;
    this.genes = genes;
    this.stage = stage;
    this.group = new THREE.Group();
    this.inner = new THREE.Group(); // scaled to species size
    this.group.add(this.inner);
    this.pose = {};
    this.cur = {};
    for (const k of Object.keys(RATE)) { this.pose[k] = 0; this.cur[k] = 0; }
    this.time = Math.random() * 10;
    this.phase = Math.random();
    this.blinkT = 1 + Math.random() * 3;
    this.blink = 0;
    this.breath = Math.random() * TAU;
    this.eyeLook = new THREE.Vector2();
    this._build();
  }

  _build() {
    const base = SPECIES[this.speciesId];
    const spec = applyAge(base, STAGE_AGE[this.stage]);
    this.spec = spec;
    const built = buildDino(spec);
    this.built = built;
    this.dims = built.dims;
    this.scale = spec.scale * WORLD_SCALE;

    const tex = makeSkinTexture(spec, this.genes);
    this.palette = tex.userData.palette;
    this.skinMat = new THREE.MeshStandardMaterial({
      map: tex, bumpMap: getScaleBump(), bumpScale: 1.4, roughness: 0.82, metalness: 0, vertexColors: true,
    });
    this.hardMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, vertexColors: true });

    this.bones = built.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; o.rotation.order = 'YXZ'; return o; });
    built.bones.forEach((b, i) => {
      const o = this.bones[i];
      if (b.parent >= 0) { o.position.copy(b.pos).sub(built.bones[b.parent].pos); this.bones[b.parent].add(o); }
      else o.position.copy(b.pos);
    });
    this.B = {};
    for (const [name, i] of Object.entries(built.B)) this.B[name] = this.bones[i];

    this.mesh = new THREE.SkinnedMesh(built.geometry, [this.skinMat, this.hardMat]);
    this.mesh.add(this.bones[0]);
    this.bones[0].updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.inner.add(this.mesh);
    this.inner.scale.setScalar(this.scale);

    this._buildEyes();
    this._prepareRig();
  }

  _buildEyes() {
    const irisHex = this.spec.eyeColor ?? 0xc98a2b;
    const lidCol = new THREE.Color(this.palette.base).multiplyScalar(0.8);
    const eyeMat = new THREE.MeshStandardMaterial({ map: getEyeTexture(irisHex), roughness: 0.12, metalness: 0 });
    const lidMat = new THREE.MeshStandardMaterial({ color: lidCol, roughness: 0.8 });
    this.eyeMats = [eyeMat, lidMat];
    this.eyes = this.built.eyes.map((e) => {
      const socket = new THREE.Group();
      socket.position.copy(e.pos);
      // orient socket: +Z = gaze direction out of the head, +Y ≈ up
      const m = new THREE.Matrix4().lookAt(e.dir, new V3(0, 0, 0), new V3(0, 1, 0));
      socket.quaternion.setFromRotationMatrix(m);
      const ballGeo = new THREE.SphereGeometry(e.r, 18, 14);
      ballGeo.rotateX(Math.PI / 2);
      const ball = new THREE.Mesh(ballGeo, eyeMat);
      const hi = new THREE.Mesh(hiGeo, hiMat);
      hi.scale.setScalar(e.r * 0.2);
      hi.position.set(-e.side * e.r * 0.28, e.r * 0.42, e.r * 0.82);
      const lidGeo = new THREE.SphereGeometry(e.r * 1.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      const upper = new THREE.Mesh(lidGeo, lidMat);
      upper.rotation.order = 'ZYX'; // close (x) first, then tilt the lid line (z) = the "eyebrow"
      const lower = new THREE.Mesh(lidGeo, lidMat);
      lower.scale.y = -1;
      socket.add(ball, hi, upper, lower);
      this.B.head.add(socket);
      return { socket, ball, hi, upper, lower, side: e.side, r: e.r };
    });
    this.setLids(0, 0);
  }

  /**
   * upper/lower: 0 = wide open … 1 = closed.
   * brow: tilt of the upper lid line. +1 = frown (lid low over the front of the eye: cross),
   * -1 = the opposite slant (lid low over the back of the eye: sad, sorry, ouch).
   */
  setLids(upper, lower, brow = 0) {
    for (const e of this.eyes) {
      e.upper.rotation.x = lerp(-1.05, 1.5, Math.max(upper, Math.abs(brow) * 0.3));
      e.upper.rotation.z = brow * e.side * BROW_TILT;
      e.lower.rotation.x = lerp(1.25, -0.2, lower);
      e.hi.visible = upper < 0.6;
    }
  }

  // ------------------------------------------------------------------ rig
  _prepareRig() {
    const { built } = this;
    const bp = (i) => built.bones[i].pos;
    const names = ['hips', ...built.chains.spine.map((_, i) => 'spine' + (i + 1)), 'chest', ...built.chains.neck.map((_, i) => 'neck' + (i + 1)), 'head'];
    this.fwd = names.map((n) => ({ name: n, bone: this.B[n], rest: bp(built.B[n]) }));
    this.iChest = names.indexOf('chest');
    this.iHead = names.length - 1;
    this.tail = built.chains.tail.map((i) => this.bones[i]);
    this.restHipY = bp(built.B.hips).y;
    this.restHipZ = bp(built.B.hips).z;
    const quad = !!this.spec.fore && this.spec.fore.ground !== false;
    this.quad = quad;
    const g = this.spec.gait ?? {};
    const legLen = this.restHipY;
    this.gait = {
      f0: (g.f0 ?? (quad ? 0.75 : 0.95)) * [1.9, 1.4, 1][this.stage],
      strideMax: (g.stride ?? (quad ? 0.75 : 0.95)) * legLen,
      lift: (g.lift ?? 0.2) * legLen,
      bob: (g.bob ?? (quad ? 0.02 : 0.045)) * legLen,
      roll: g.roll ?? (quad ? 0.03 : 0.05),
      yaw: g.yaw ?? 0.06,
      duty: g.duty ?? (quad ? 0.64 : 0.58),
    };
    this.legs = built.legs.map((l) => {
      let offset;
      if (!quad) offset = l.side > 0 ? 0 : 0.5;
      else if (l.kind === 'hind') offset = l.side > 0 ? 0 : 0.5;
      else offset = l.side > 0 ? 0.75 : 0.25; // lateral-sequence walk
      return {
        ...l,
        bones: l.bones.map((i) => this.bones[i]),
        footBone: this.bones[l.foot],
        parentIsChest: l.kind === 'fore',
        jointRest: l.joint,
        offset,
      };
    });
    // reach weights: how much each forward-chain bone pitches when the head goes down
    const nN = built.chains.neck.length, nS = built.chains.spine.length;
    const w = names.map((n) => {
      if (n === 'hips') return quad ? 0.02 : 0.5;
      if (n.startsWith('spine')) return (quad ? 0.08 : 0.12) / Math.max(1, nS);
      if (n === 'chest') return quad ? 0.12 : 0.1;
      if (n.startsWith('neck')) return (quad ? 0.6 : 0.38) / Math.max(1, nN);
      return quad ? 0.16 : -0.1;
    });
    const sum = w.reduce((a, b) => a + b, 0);
    this.reachW = w.map((x) => x / sum);
    // lying height: belly resting on the ground
    const belly = Math.max(...this.spec.spine.slice(this.spec.hip, this.spec.chest + 1).map((r) => (r[4] ?? r[3])));
    this.lieDrop = Math.max(0, this.restHipY - belly * 1.02);
    // find the pitch that brings the mouth to the ground
    this.mouthRest = this.dims.chin.clone();
    let lo = 0, hi = 2.6;
    this.reachCrouch = quad ? 0.05 : 0.3;
    const mouthY = (a) => this._fk(this.reachW.map((x) => x * a), this.restHipY - this.lieDrop * this.reachCrouch, this.restHipZ).mouth.y;
    if (mouthY(hi) > 0.05) lo = hi;
    else for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (mouthY(mid) > 0.03) lo = mid; else hi = mid; }
    this.reachAngle = lo;
    this._fkOut = null;
  }

  /**
   * 2-D forward kinematics of hips → spine → chest → neck → head in the
   * sagittal plane. pitches[i] is the local rot.x of chain bone i.
   */
  _fk(pitches, hipY, hipZ) {
    const n = this.fwd.length;
    const pos = new Array(n), acc = new Array(n);
    let a = 0, y = hipY, z = hipZ;
    for (let i = 0; i < n; i++) {
      a += pitches[i];
      pos[i] = { y, z }; acc[i] = a;
      if (i < n - 1) {
        const dy = this.fwd[i + 1].rest.y - this.fwd[i].rest.y, dz = this.fwd[i + 1].rest.z - this.fwd[i].rest.z;
        const c = Math.cos(a), s = Math.sin(a);
        y += dy * c - dz * s; z += dy * s + dz * c;
      }
    }
    const h = this.fwd[n - 1].rest;
    const my = this.mouthRest.y - h.y, mz = this.mouthRest.z - h.z;
    const c = Math.cos(a), s = Math.sin(a);
    return { pos, acc, mouth: { y: y + my * c - mz * s, z: z + my * s + mz * c } };
  }

  /** Advance animation. dt in seconds. */
  update(dt) {
    const P = this.pose, C = this.cur, G = this.gait;
    this.time += dt;
    const t = this.time;
    if (this.spinners) for (const o of this.spinners) o.rotation.y += dt * o.userData.spin;
    for (const k in RATE) C[k] += (P[k] - C[k]) * (1 - Math.exp(-RATE[k] * dt));

    // ---- gait ----
    const vd = C.speed / this.scale; // design units / s
    const veff = Math.abs(vd) + Math.abs(C.turn) * this.dims.length * 0.16;
    const f = Math.max(G.f0, (veff * G.duty) / G.strideMax);
    const stride = (veff * G.duty) / f * Math.sign(vd || 1);
    const amp = sstep(Math.abs(stride), 0, G.strideMax * 0.25);
    this.phase = (this.phase + f * dt * (veff > 0.01 ? 1 : 0)) % 1;
    const ph = this.phase;
    const lie = C.crouch;
    const stand = 1 - lie;

    // ---- breathing ----
    this.breath += dt * lerp(2.2, 1.1, lie) * [1.5, 1.2, 1][this.stage];
    const br = Math.sin(this.breath);

    // ---- body ----
    const reach = C.headDown;
    const bobN = this.quad ? 2 : 2;
    const bob = -G.bob * amp * (0.5 - 0.5 * Math.cos(TAU * ph * bobN));
    const sitDrop = C.sit * this.lieDrop * (this.quad ? 0.55 : 0.5);
    const hipY = this.restHipY - this.lieDrop * Math.max(lie, reach * this.reachCrouch) - sitDrop + bob * stand + br * 0.004;
    const hipZ = this.restHipZ;
    const n = this.fwd.length;
    const pit = new Array(n).fill(0);
    const ra = reach * this.reachAngle;
    for (let i = 0; i < n; i++) pit[i] = this.reachW[i] * ra;
    pit[0] += -C.bodyPitch - C.sit * (this.quad ? 0.42 : 0.3) + amp * 0.02 * Math.sin(TAU * ph * 2);
    // sitting: keep the chest and head upright by counter-rotating the spine
    const sitBack = C.sit * (this.quad ? 0.42 : 0.3);
    const lookP = clamp(C.lookPitch, -0.9, 0.9) * (1 - reach * 0.8);
    const nNeck = n - this.iChest - 2;
    for (let i = 1; i < n; i++) {
      const isNeck = i > this.iChest && i < n - 1;
      if (i <= this.iChest) pit[i] += sitBack / this.iChest;
      if (isNeck) pit[i] += (lookP * 0.55) / Math.max(1, nNeck) + lie * (this.spec.lieNeck ?? 0.5) / Math.max(1, nNeck) * (1 - C.sideLie * 0);
      if (i === n - 1) pit[i] += lookP * (nNeck ? 0.45 : 1) + C.nod * 0.35 * Math.sin(t * 9) - lie * (this.spec.lieNeck ?? 0.5) * 0.6 + br * 0.008;
    }
    pit[this.iChest] += br * 0.006;
    const fk = this._fk(pit, hipY, hipZ);
    this._fkOut = fk;

    const hips = this.B.hips;
    hips.position.set(0, hipY, hipZ);
    const swayRoll = G.roll * amp * Math.sin(TAU * ph) * stand;
    const swayYaw = G.yaw * amp * Math.sin(TAU * ph + Math.PI / 2) * stand;
    const wig = C.wiggle * Math.sin(t * 7.5) * 0.14;
    hips.rotation.set(pit[0], swayYaw + wig, swayRoll + C.bodyRoll - clamp(C.turn, -2, 2) * 0.05 * amp + C.sideLie * 0, 'YXZ');

    const lookY = clamp(C.lookYaw, -1.5, 1.5);
    const shake = C.shake * Math.sin(t * 13) * 0.4;
    for (let i = 1; i < n; i++) {
      const b = this.fwd[i].bone;
      const isNeck = i > this.iChest && i < n - 1;
      let yaw = 0, roll = 0;
      if (i <= this.iChest) yaw = -swayYaw * 0.5 / this.iChest - wig * 0.6 / this.iChest + lookY * 0.12 / this.iChest;
      if (isNeck) yaw = (lookY * 0.5 + shake * 0.4) / Math.max(1, nNeck);
      if (i === n - 1) { yaw = lookY * (nNeck ? 0.38 : 0.88) + shake * 0.6; roll = C.headTilt + wig * 0.5; }
      b.rotation.set(pit[i], yaw, roll, 'YXZ');
    }
    const cs = 1 + br * 0.012;
    this.B.chest.scale.set(cs, cs, 1);

    // ---- jaw ----
    this.B.jaw.rotation.x = C.jaw * (this.spec.head.jawOpen ?? 0.62);

    // ---- tail ----
    const nT = this.tail.length;
    const wagF = [9, 7.5, 6][this.stage];
    for (let i = 0; i < nT; i++) {
      const u = (i + 1) / nT;
      const idle = 0.05 * u * Math.sin(t * 1.3 - i * 0.7);
      const walk = -swayYaw * 0.9 * u * 1.2 + amp * 0.06 * u * Math.sin(TAU * ph - i * 0.6);
      const wag = C.tailWag * 0.3 * (0.4 + u) * Math.sin(t * wagF - i * 0.55);
      const follow = -clamp(C.turn, -2.5, 2.5) * 0.09 * u;
      const curl = lie * 0.32 * (this.spec.tailCurl ?? 1);
      this.tail[i].rotation.set(
        C.tailLift * 0.12 + (i === 0 ? -pit[0] * 0.7 : 0) + lie * (this.spec.lieTail ?? 0.02) + amp * 0.02 * Math.sin(TAU * ph * 2 - i * 0.5) + br * 0.004,
        idle + walk + wag + follow + curl + wig * 0.8 * u,
        0, 'YXZ');
    }

    // ---- legs ----
    const chestPos = fk.pos[this.iChest], chestAcc = fk.acc[this.iChest];
    const chestRest = this.fwd[this.iChest].rest, hipsRest = this.fwd[0].rest;
    for (const L of this.legs) {
      const par = L.parentIsChest ? chestPos : fk.pos[0];
      const parAcc = L.parentIsChest ? chestAcc : fk.acc[0];
      const parRest = L.parentIsChest ? chestRest : hipsRest;
      const oy = L.jointRest.y - parRest.y, oz = L.jointRest.z - parRest.z;
      const c = Math.cos(parAcc), s = Math.sin(parAcc);
      const jy = par.y + oy * c - oz * s, jz = par.z + oy * s + oz * c;
      const nSeg = L.L.length;
      if (!L.ground) {
        // free limbs (little theropod arms): gentle idle sway + wave
        const wave = C.armWave * (0.5 + 0.5 * Math.sin(t * 10 + L.side)) * 0.9;
        L.bones[0].rotation.x = -wave * 0.8 + Math.sin(t * 1.7 + L.side) * 0.05 + amp * 0.12 * Math.sin(TAU * ph + (L.side > 0 ? 0 : Math.PI)) + lie * 0.3;
        if (L.bones[1]) L.bones[1].rotation.x = -wave * 0.5 - C.jaw * 0.15;
        continue;
      }
      // foot target in root space
      const lp = (ph + L.offset) % 1;
      let fz = L.restFoot.z, fy = L.restFoot.y, footPitch = 0, swingU = -1;
      if (lp < G.duty) fz += stride * (0.5 - lp / G.duty);
      else {
        swingU = (lp - G.duty) / (1 - G.duty);
        const e = swingU * swingU * (3 - 2 * swingU);
        fz += stride * (-0.5 + e);
        fy += G.lift * amp * Math.sin(Math.PI * swingU) * (1 - lie);
        footPitch = amp * 0.5 * Math.sin(TAU * swingU) * (stride >= 0 ? 1 : -1);
      }
      // lying: tuck the feet under the body; sitting: hind feet slide forward
      fz += lie * (L.kind === 'hind' ? (this.spec.lieHindZ ?? 0.12) : (this.spec.lieForeZ ?? 0.25)) * this.restHipY;
      if (L.kind === 'hind') fz += C.sit * 0.12 * this.restHipY;
      let ay = fy, az = fz, th3 = 0;
      if (nSeg === 3) {
        th3 = L.restAng[2] + (swingU >= 0 ? amp * 0.6 * Math.sin(Math.PI * swingU) : -amp * 0.35 * (0.5 - lp / G.duty)) + Math.max(lie, C.sit * 0.9) * (1.35 - L.restAng[2]);
        ay = fy + L.L[2] * Math.cos(th3); az = fz - L.L[2] * Math.sin(th3);
      }
      const l1 = L.L[0], l2 = L.L[1];
      let dy = ay - jy, dz = az - jz;
      let d = Math.hypot(dy, dz);
      const dmax = (l1 + l2) * 0.999, dmin = Math.abs(l1 - l2) + 0.02;
      const dd = clamp(d, dmin, dmax);
      const base = Math.atan2(dz, -dy);
      const cosA = clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1);
      const th1 = base + L.bend * Math.acos(cosA);
      const ky = jy - l1 * Math.cos(th1), kz = jz + l1 * Math.sin(th1);
      // aim the shin at the (possibly clamped) ankle
      const ty = jy + (dy / (d || 1)) * dd, tz = jz + (dz / (d || 1)) * dd;
      const th2 = Math.atan2(tz - kz, -(ty - ky));
      const a1 = -(th1 - L.restAng[0]);
      const a2 = -(th2 - L.restAng[1]);
      L.bones[0].rotation.x = a1 - parAcc;
      L.bones[1].rotation.x = a2 - a1;
      let last = a2;
      if (nSeg === 3) { const a3 = -(th3 - L.restAng[2]); L.bones[2].rotation.x = a3 - a2; last = a3; }
      L.footBone.rotation.x = footPitch - last;
    }

    // ---- eyes ----
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blinkT = 1.8 + Math.random() * 4; this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt * 7);
    const bl = this.blink > 0.5 ? 1 : this.blink * 2;
    this.setLids(Math.max(C.lidU, bl), C.lidL, C.brow * (1 - bl));
    for (const e of this.eyes) {
      e.ball.rotation.y = clamp(this.eyeLook.x * e.side * -1, -0.35, 0.35);
      e.ball.rotation.x = clamp(-this.eyeLook.y, -0.3, 0.3);
    }

    // ---- squash & stretch ----
    const q = C.squash;
    this.inner.scale.set(this.scale * (1 - q * 0.35), this.scale * (1 + q), this.scale * (1 - q * 0.35));
  }

  /** Snap all smoothed channels to their targets (after teleporting / rebuilding). */
  snap() { for (const k in RATE) this.cur[k] = this.pose[k]; }

  /** World position of a named bone (after the scene graph has updated). */
  boneWorld(name, out = new V3()) { return this.B[name].getWorldPosition(out); }

  /** Approximate world-space height of the top of the head, for bubbles. */
  topY() { return this.boneWorld('head', _v).y + this.dims.headLen * 0.5 * this.scale; }

  /** Hit spheres in world space for touch picking. */
  hitSpheres() {
    const s = this.scale;
    const out = [];
    this.boneWorld('hips', _v); out.push({ x: _v.x, y: _v.y, z: _v.z, r: this.dims.bodyR * 2.1 * s });
    this.boneWorld('chest', _v); out.push({ x: _v.x, y: _v.y, z: _v.z, r: this.dims.bodyR * 2 * s });
    this.boneWorld('jaw', _v); out.push({ x: _v.x, y: _v.y, z: _v.z, r: this.dims.headLen * 0.85 * s });
    return out;
  }

  /** Lab helper: canned test poses. */
  labUpdate(pose, t, dt) {
    const P = this.pose;
    for (const k in P) P[k] = 0;
    if (pose === 'walk') P.speed = this.scale * 1.2;
    if (pose === 'run') P.speed = this.scale * 3.2;
    if (pose === 'roar') { P.jaw = 1; P.bodyPitch = 0.12; P.lookPitch = -0.35; P.tailLift = 1; }
    if (pose === 'sleep') { P.crouch = 1; P.lidU = 1; }
    if (pose === 'lie') { P.crouch = 1; }
    if (pose === 'sit') { P.sit = 1; P.tailWag = 1; }
    if (pose === 'eat') { P.headDown = 1; P.jaw = 0.5 + 0.5 * Math.sin(t * 10); }
    if (pose === 'look') { P.lookYaw = Math.sin(t) * 1.2; P.lookPitch = Math.cos(t * 0.7) * 0.4; }
    if (pose === 'happy') { P.tailWag = 1; P.lidL = 0.7; P.jaw = 0.35; P.wiggle = 1; }
    if (pose === 'turn') { P.turn = 1.5; P.speed = this.scale * 0.6; }
    if (pose === 'cross') { P.brow = 1; P.lidL = 0.25; P.jaw = 0.12; P.lookPitch = 0.16; P.bodyPitch = -0.05; P.tailLift = 0.8; }
    if (pose === 'sad') { P.brow = -1; P.lookPitch = 0.3; P.headDown = 0.12; P.tailLift = -0.6; }
    if (pose === 'ouch') { P.brow = -1; P.lidL = 0.5; P.jaw = 0.3; P.lookPitch = -0.1; P.headTilt = 0.22; P.tailLift = -0.4; }
    if (pose === 'sleepy') { P.lidU = 0.4; P.lookPitch = 0.15; P.jaw = 0.5 + 0.4 * Math.sin(t * 1.5); }
    this.update(dt);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.skinMat.map.dispose();
    this.skinMat.dispose();
    this.hardMat.dispose();
    for (const m of this.eyeMats) m.dispose();
    for (const e of this.eyes) { e.ball.geometry.dispose(); e.upper.geometry.dispose(); }
  }
}

const _v = new V3();

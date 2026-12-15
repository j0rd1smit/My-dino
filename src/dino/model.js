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
const LID_OPEN = -1.0, LID_SHUT = 0.22; // upper lid rot.x: tucked back … rim across the lower half of the eye
const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const hiGeo = new THREE.SphereGeometry(1, 8, 6);

/** How quickly each pose channel follows its target (1/seconds). */
const RATE = {
  speed: 8, turn: 6, crouch: 3.2, lookYaw: 7, lookPitch: 7, headTilt: 6, headDown: 4.5, jaw: 16,
  tailWag: 5, tailLift: 4, bodyPitch: 7, bodyRoll: 6, squash: 14, lidU: 14, lidL: 10, shake: 10,
  nod: 10, wiggle: 6, armWave: 6, sideLie: 2.5, sit: 3.5, brow: 9,
  paw: 6, // give a paw (#46): one front foot (or arm) up and forward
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
    const eyeMat = new THREE.MeshStandardMaterial({ map: getEyeTexture(irisHex), roughness: 0.12, metalness: 0 });
    const lidMat = new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true });
    this.eyeMats = [eyeMat, lidMat];
    // Lids are half spheres whose rim is painted dark: open it is an eyeliner / brow line over
    // the eye, shut the two rims meet in one dark curved lash line (not a skin-coloured bulge).
    const r0 = this.built.eyes[0].r;
    const lidGeo = (rad, hex) => {
      const g = new THREE.SphereGeometry(rad, 16, 8, 0, TAU, 0, Math.PI / 2);
      const skin = new THREE.Color(hex), lash = new THREE.Color(0x1d1210), c = new THREE.Color();
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) c.copy(skin).lerp(lash, 1 - sstep(p.getY(i) / rad, 0.26, 0.42)).toArray(col, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    // lids take the colour of the face, so a shut eye is a lash line on the head and not a ball stuck on it
    const upperGeo = lidGeo(r0 * 1.13, new THREE.Color(this.palette.base).lerp(new THREE.Color(this.palette.back), 0.25).getHex());
    const lowerGeo = lidGeo(r0 * 1.08, this.palette.base);
    this.lidGeos = [upperGeo, lowerGeo];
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
      hi.scale.setScalar(e.r * 0.22);
      hi.position.set(-e.side * e.r * 0.3, e.r * 0.42, e.r * 0.82);
      const upper = new THREE.Mesh(upperGeo, lidMat);
      upper.rotation.order = 'ZYX'; // close (x) first, then tilt the lid line (z) = the "eyebrow"
      const lower = new THREE.Mesh(lowerGeo, lidMat);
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
   * A shut eye is a "⌣" lash line: the upper lid stops below the middle and the lower lid
   * comes up to meet it. A raised lower lid alone gives the happy "⌒" squint.
   */
  setLids(upper, lower, brow = 0) {
    const up = lerp(LID_OPEN, LID_SHUT, Math.max(upper, Math.abs(brow) * 0.42));
    const meet = sstep(upper, 0.35, 1);
    const low = Math.min(lerp(1.25, -0.2, lower), lerp(1.25, LID_SHUT - 0.1, meet));
    const flat = 1 - 0.42 * meet; // a shut eye lies flatter in its socket
    for (const e of this.eyes) {
      e.upper.rotation.x = up;
      e.upper.rotation.z = brow * e.side * BROW_TILT;
      e.lower.rotation.x = low;
      e.hi.visible = upper < 0.6;
      e.socket.scale.z = flat;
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
      // [from, to] speed (design units / s) over which a four-legged walker rears up and runs
      // on its hind legs (Parasaurolophus), and how far the body tips up (radians)
      runUp: quad && g.runUp ? g.runUp : null,
      runPitch: g.runPitch ?? 0.34,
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
        fold: (l.kind === 'fore' ? this.spec.fore.fold : null) ?? [1.0, -1.75],
      };
    });
    const n = names.length;
    this._pit = new Array(n).fill(0);
    this._fkBuf = { pos: names.map(() => ({ y: 0, z: 0 })), acc: new Array(n).fill(0), mouth: { y: 0, z: 0 } };
    this.mouthRest = this.dims.chin.clone();
    // how freely each tail bone swings (1 = supple … ~0 = a stiff rod, e.g. the back half of an Ankylosaurus tail)
    const nT = this.tail.length, stiff = this.spec.tailStiff ?? 0;
    this.tailFlex = this.tail.map((_, i) => 1 - (stiff > 0 ? 0.88 * sstep((i + 0.5) / nT, 1 - stiff - 0.12, 1 - stiff + 0.12) : 0));
    this._solveLie();
    this._solveEat();
  }

  /**
   * 2-D forward kinematics of hips → spine → chest → neck → head in the
   * sagittal plane. pitches[i] is the local rot.x of chain bone i.
   * Writes into a shared buffer (no garbage per frame): use the result before the next call.
   */
  _fk(pitches, hipY, hipZ) {
    const n = this.fwd.length, out = this._fkBuf;
    const pos = out.pos, acc = out.acc;
    let a = 0, y = hipY, z = hipZ;
    for (let i = 0; i < n; i++) {
      a += pitches[i];
      pos[i].y = y; pos[i].z = z; acc[i] = a;
      if (i < n - 1) {
        const dy = this.fwd[i + 1].rest.y - this.fwd[i].rest.y, dz = this.fwd[i + 1].rest.z - this.fwd[i].rest.z;
        const c = Math.cos(a), s = Math.sin(a);
        y += dy * c - dz * s; z += dy * s + dz * c;
      }
    }
    const h = this.fwd[n - 1].rest;
    const my = this.mouthRest.y - h.y, mz = this.mouthRest.z - h.z;
    const c = Math.cos(a), s = Math.sin(a);
    out.mouth.y = y + my * c - mz * s; out.mouth.z = z + my * s + mz * c;
    return out;
  }

  /** Lowest point of the underside of the head for an _fk result (sagittal plane). */
  _headLow(fk, out = _low) {
    const n = this.fwd.length, p = fk.pos[n - 1];
    const c = Math.cos(fk.acc[n - 1]), s = Math.sin(fk.acc[n - 1]);
    out.y = 1e9;
    for (const q of this.built.rest.headBottom) {
      const y = p.y + q.y * c - q.z * s;
      if (y < out.y) { out.y = y; out.z = p.z + q.y * s + q.z * c; }
    }
    return out;
  }

  /** The same, but through the real bones (so it also counts the sideways curl of the neck). */
  _headLow3(pit, yaw, hipY, hipZ) {
    const f = this.fwd;
    _m.identity();
    for (let i = 0; i < f.length; i++) {
      const b = f[i].bone;
      if (i === 0) b.position.set(0, hipY, hipZ);
      b.rotation.set(pit[i], yaw[i], 0, 'YXZ');
      b.updateMatrix();
      _m.multiply(b.matrix);
    }
    let low = 1e9;
    for (const q of this.built.rest.headBottom) low = Math.min(low, _v.set(0, q.y, q.z).applyMatrix4(_m).y);
    return low;
  }

  /**
   * The lying pose (pose.crouch = 1), solved once per build: belly on the ground under hips
   * and shoulders, neck curled to one side until the chin rests on the ground, tail laid
   * down and curled the same way. Species can tune it with spec.lie = { yaw, head, tail, … }.
   */
  _solveLie() {
    const sp = this.spec, st = sp.spine, R = this.built.rest, L = sp.lie ?? {};
    const n = this.fwd.length, iC = this.iChest, nNeck = n - iC - 2;
    const bot = (r) => r[1] - (r[4] ?? r[3]);
    const hipS = st[sp.hip], chS = st[sp.chest];
    const bp = Math.atan2(bot(chS) - bot(hipS), chS[0] - hipS[0]) * (L.level ?? 1);
    let low = 1e9;
    for (let i = sp.hip; i <= sp.chest; i++) {
      const dy = bot(st[i]) - hipS[1], dz = st[i][0] - hipS[0];
      low = Math.min(low, dy * Math.cos(bp) - dz * Math.sin(bp));
    }
    const hipY = -low * (L.sink ?? 0.94); // a soft belly flattens a little
    this.lieDrop = Math.max(0, this.restHipY - hipY);

    // head: lay the underside of the jaw flat
    const hb = R.headBottom;
    let deep = hb[0];
    for (const q of hb) if (q.y < deep.y) deep = q;
    const chin = hb[hb.length - 2];
    const flat = chin.z > deep.z + 1e-3 ? Math.atan2(chin.y - deep.y, chin.z - deep.z) : 0;
    const headAbs = flat * (L.flat ?? 0.85) + (L.head ?? 0);
    const side = (this.genes.seed & 1) ? 1 : -1; // every individual has its own favourite side
    const yawTot = (L.yaw ?? (nNeck >= 2 ? 0.7 : 0.34)) * side;
    const pit = new Array(n).fill(0), yaw = new Array(n).fill(0);
    for (let j = 1; j <= nNeck; j++) yaw[iC + j] = (yawTot * 0.75) / nNeck;
    yaw[n - 1] = yawTot * 0.25;
    // neck: like a rope laid down from the shoulders. Each joint sinks towards the ground as
    // far as it can bend, the last one sets the head down flat.
    let headRest = -1e9;
    for (const q of hb) headRest = Math.max(headRest, -(q.y * Math.cos(headAbs) - q.z * Math.sin(headAbs)));
    pit[0] = bp;
    const fk0 = this._fk(pit, hipY, this.restHipZ);
    let acc = fk0.acc[iC - 1] ?? bp, y = fk0.pos[iC].y;
    for (let i = iC; i < n - 1; i++) {
      const a0 = this.fwd[i].rest, a1 = this.fwd[i + 1].rest;
      const dy = a1.y - a0.y, dz = a1.z - a0.z, len = Math.hypot(dy, dz), phi = Math.atan2(dz, dy);
      const target = i + 1 === n - 1 ? headRest + (L.ground ?? -0.005) : R.neckR[i - iC] * 0.9 + 0.012;
      const A = Math.acos(clamp((target - y) / len, -1, 1)) - phi;
      const cap = i === iC ? (L.chest ?? 0.3) : (L.joint ?? 0.65);
      pit[i] = clamp(A - acc, -cap, cap);
      acc += pit[i];
      y += dy * Math.cos(acc) - dz * Math.sin(acc);
    }
    pit[n - 1] = headAbs - acc;
    // the sideways curl lifts or lowers the head a little: settle it through the real bones
    const base = pit[iC + 1], hBase = pit[n - 1];
    const f = (d) => { pit[iC + 1] = base + d; pit[n - 1] = hBase - d; return this._headLow3(pit, yaw, hipY, this.restHipZ) - (L.ground ?? -0.005); };
    let lo = -0.4, hi = 0.4;
    if (f(lo) > 0 && f(hi) < 0) for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
    else hi = f(lo) <= 0 ? lo : hi;
    f(hi);
    this.lie = { pit: pit.slice(), yaw: yaw.slice(), side, hipY };

    // tail: each joint comes to rest on the ground, then it curls round the body
    const B = this.built, nT = this.tail.length;
    const tb = B.chains.tail.map((i) => B.bones[i].pos);
    const hips = this.fwd[0].rest;
    acc = bp;
    y = hipY + (tb[0].y - hips.y) * Math.cos(bp) - (tb[0].z - hips.z) * Math.sin(bp);
    const tp = [], ty = [];
    const curl = (L.tail ?? 2.3) * (sp.tailCurl ?? 1);
    const fsum = this.tailFlex.reduce((x, q) => x + q, 0) || 1;
    for (let k = 0; k < nT; k++) {
      const nx = k < nT - 1 ? tb[k + 1] : R.tailTip;
      const dy = nx.y - tb[k].y, dz = nx.z - tb[k].z;
      const len = Math.hypot(dy, dz), phi = Math.atan2(dz, dy);
      const target = R.tailR[k + 1] * 0.9 + 0.012;
      const A = -Math.acos(clamp((target - y) / len, -1, 1)) - phi;
      const r = clamp(A - acc, -0.5, 0.5);
      acc += r;
      y += dy * Math.cos(acc) - dz * Math.sin(acc);
      tp.push(r);
      ty.push((-side * curl * this.tailFlex[k]) / fsum);
    }
    this.lieTail = { pit: tp, yaw: ty };
    // back to the rest pose: update() owns these bones from here on
    for (const o of this.fwd) o.bone.rotation.set(0, 0, 0, 'YXZ');
    this.fwd[0].bone.position.set(0, this.restHipY, this.restHipZ);
  }

  /**
   * The eating pose (pose.headDown = 1), solved once per build. The mouth has to reach the
   * ground where the food lies WITHOUT the head tucking under the chest: the snout never
   * points further down than `nose`, so short-necked animals dip their shoulders (the front
   * legs bend) and long-necked ones lower the neck in an even arc. Species can tune it with
   * spec.eat = { nose, body, crouch, lean, joint }.
   */
  _solveEat() {
    const sp = this.spec, E = sp.eat ?? {};
    const n = this.fwd.length, iC = this.iChest, nNeck = n - iC - 2, quad = this.quad;
    const nose = (E.nose ?? (quad ? 46 : 50)) * DEG;
    const headAbs = nose - this.dims.headPitch;
    const capB = E.body ?? (quad ? 0.36 : 0.85);
    this.reachCrouch = E.crouch ?? (quad ? 0.1 : 0.4);
    const leanMax = (E.lean ?? (quad ? 0.2 : 0)) * this.restHipY;
    const hipY = this.restHipY - this.lieDrop * this.reachCrouch;
    const zT = (this.dims.front - 0.1) * 0.92; // where actor.js puts the food
    const ground = 0.02, jointCap = E.joint ?? 0.5, zTol = this.dims.headLen * 0.5;
    const pit = this._pit, w = new Array(n).fill(0);
    let best = null, bestCost = 1e9, lowest = null, lowestY = 1e9;
    for (const e of [0, 0.7, 1.6]) { // 0 = an even arc … larger = swing from the base of the neck
      w.fill(0);
      for (let i = 1; i < iC; i++) w[i] = 0.08;
      w[iC] = quad ? 0.3 : 0.2;
      for (let j = 1; j <= nNeck; j++) w[iC + j] = Math.pow(1 - (j - 1) / nNeck, e);
      const ws = w.reduce((x, q) => x + q, 0), wMax = Math.max(...w) / ws;
      const nMax = jointCap / wMax;
      for (let il = 0; il <= 2; il++) {
        const lean = (leanMax * il) / 2;
        for (let ib = 0; ib <= 10; ib++) {
          const Bp = (capB * ib) / 10;
          const f = (N) => {
            pit[0] = Bp;
            for (let i = 1; i < n - 1; i++) pit[i] = (N * w[i]) / ws;
            pit[n - 1] = headAbs - Bp - N;
            return this._headLow(this._fk(pit, hipY, this.restHipZ - lean));
          };
          let lo = -0.5, hi = lo, found = f(lo).y <= ground;
          while (!found && hi < nMax) { lo = hi; hi = Math.min(nMax, hi + 0.07); found = f(hi).y <= ground; }
          if (!found) { const q = f(nMax); if (q.y < lowestY) { lowestY = q.y; lowest = { pit: pit.slice(), lean }; } continue; }
          for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (f(mid).y > ground) lo = mid; else hi = mid; }
          const q = f(hi);
          const joint = (hi * wMax) / jointCap, head = Math.max(0, Math.abs(pit[n - 1]) - 0.5);
          const dz = (q.z - zT) / zTol;
          const cost = (quad ? 1.1 : 0.45) * (ib / 10) ** 2 + joint * joint + 0.5 * dz * dz + 0.35 * (il / 2) ** 2 + 6 * head * head;
          if (cost < bestCost) { bestCost = cost; best = { pit: pit.slice(), lean }; }
        }
      }
    }
    this.eat = best ?? lowest ?? { pit: new Array(n).fill(0), lean: 0 };
    pit.fill(0);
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
    const LIE = this.lie, EAT = this.eat;
    const bobN = this.quad ? 2 : 2;
    const bob = -G.bob * amp * (0.5 - 0.5 * Math.cos(TAU * ph * bobN));
    const sitDrop = C.sit * this.lieDrop * (this.quad ? 0.55 : 0.5);
    const hipY = this.restHipY - this.lieDrop * Math.max(lie, reach * this.reachCrouch) - sitDrop + bob * stand + br * 0.004;
    const hipZ = this.restHipZ - reach * EAT.lean * stand;
    const n = this.fwd.length;
    const pit = this._pit;
    // eating and lying are whole poses that were solved when the model was built
    for (let i = 0; i < n; i++) pit[i] = reach * EAT.pit[i] * stand + lie * LIE.pit[i];
    // running on two legs: the front comes up, the neck bends back down so the head stays level
    const up = G.runUp ? sstep(Math.abs(vd), G.runUp[0], G.runUp[1]) * stand * (1 - reach) * (1 - C.sit) : 0;
    const upP = up * G.runPitch;
    const poseP = -C.bodyPitch - C.sit * (this.quad ? 0.42 : 0.3) - upP + amp * 0.02 * Math.sin(TAU * ph * 2);
    pit[0] += poseP;
    // sitting: keep the chest and head upright by counter-rotating the spine
    const sitBack = C.sit * (this.quad ? 0.42 : 0.3);
    const lookP = clamp(C.lookPitch, -0.9, 0.9) * (1 - reach * 0.8) * (1 - lie * 0.7);
    const nNeck = n - this.iChest - 2;
    for (let i = 1; i < n; i++) {
      const isNeck = i > this.iChest && i < n - 1;
      if (i <= this.iChest) pit[i] += sitBack / this.iChest;
      if (isNeck) pit[i] += (lookP * 0.55 + upP * 0.75) / Math.max(1, nNeck);
      if (i === n - 1) pit[i] += lookP * (nNeck ? 0.45 : 1) + C.nod * 0.35 * Math.sin(t * 9) + br * 0.008 * stand;
    }
    pit[this.iChest] += br * 0.006 * stand;
    const fk = this._fk(pit, hipY, hipZ);
    this._fkOut = fk;

    const hips = this.B.hips;
    hips.position.set(0, hipY, hipZ);
    const swayRoll = G.roll * amp * Math.sin(TAU * ph) * stand;
    const swayYaw = G.yaw * amp * Math.sin(TAU * ph + Math.PI / 2) * stand;
    const wig = C.wiggle * Math.sin(t * 7.5) * 0.14;
    hips.rotation.set(pit[0], swayYaw + wig, swayRoll + C.bodyRoll - clamp(C.turn, -2, 2) * 0.05 * amp + C.sideLie * 0, 'YXZ');

    const lookY = clamp(C.lookYaw, -1.5, 1.5) * (1 - lie * 0.7);
    const shake = C.shake * Math.sin(t * 13) * 0.4;
    for (let i = 1; i < n; i++) {
      const b = this.fwd[i].bone;
      const isNeck = i > this.iChest && i < n - 1;
      let yaw = lie * LIE.yaw[i], roll = 0;
      if (i <= this.iChest) yaw += -swayYaw * 0.5 / this.iChest - wig * 0.6 / this.iChest + lookY * 0.12 / this.iChest;
      if (isNeck) yaw += (lookY * 0.5 + shake * 0.4) / Math.max(1, nNeck);
      if (i === n - 1) { yaw += lookY * (nNeck ? 0.38 : 0.88) + shake * 0.6; roll = C.headTilt + wig * 0.5; }
      b.rotation.set(pit[i], yaw, roll, 'YXZ');
    }
    // breathing: deeper and slower when asleep, so a sleeping animal visibly breathes
    const cs = 1 + br * (0.012 + lie * 0.022);
    this.B.chest.scale.set(cs, cs, 1);

    // ---- jaw ----
    this.B.jaw.rotation.x = C.jaw * (this.spec.head.jawOpen ?? 0.56); // ~32° at most: a yawn, not a threat

    // ---- tail ----
    const nT = this.tail.length;
    const wagF = [9, 7.5, 6][this.stage];
    const TL = this.lieTail, flex = this.tailFlex, liftK = this.spec.tailLiftK ?? 1;
    for (let i = 0; i < nT; i++) {
      const u = (i + 1) / nT, fx = flex[i];
      const idle = 0.05 * u * Math.sin(t * 1.3 - i * 0.7) * stand;
      const walk = -swayYaw * 0.9 * u * 1.2 + amp * 0.06 * u * Math.sin(TAU * ph - i * 0.6);
      const wag = C.tailWag * 0.3 * (0.4 + u) * Math.sin(t * wagF - i * 0.55) * (1 - lie * 0.75);
      const follow = -clamp(C.turn, -2.5, 2.5) * 0.09 * u;
      this.tail[i].rotation.set(
        C.tailLift * 0.12 * liftK * fx * stand + (i === 0 ? -(pit[0] - lie * LIE.pit[0]) * 0.7 : 0) + lie * TL.pit[i] + amp * 0.02 * Math.sin(TAU * ph * 2 - i * 0.5) * fx + br * 0.004 * stand,
        (idle + walk + wag + follow + wig * 0.8 * u) * (i === 0 ? 1 : fx) + lie * TL.yaw[i],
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
        // lying down they fold against the chest (upper arm back, forearm forward) instead of hanging
        const paw = C.paw * (L.side > 0 ? 1 : 0.2); // a tiny arm held out for a high five
        L.bones[0].rotation.x = -wave * 0.8 - paw * 1.1 + Math.sin(t * 1.7 + L.side) * 0.05 * stand + amp * 0.12 * Math.sin(TAU * ph + (L.side > 0 ? 0 : Math.PI)) + lie * L.fold[0];
        if (L.bones[1]) L.bones[1].rotation.x = -wave * 0.5 - paw * 0.5 - C.jaw * 0.15 * stand + lie * L.fold[1];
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
      if (up > 0 && L.kind === 'fore') {
        // carried under the chest, swinging a little with the stride
        const len = L.L[0] + L.L[1];
        fy = lerp(fy, jy - len * 0.6, up);
        fz = lerp(fz, jz + len * (0.42 + 0.1 * Math.sin(TAU * lp)), up);
        footPitch = lerp(footPitch, 0.5, up);
      }
      if (C.paw > 0.001 && L.kind === 'fore' && L.side > 0) { // give a paw: this front foot up and forward
        const len = L.L[0] + L.L[1];
        fy = lerp(fy, jy - len * 0.45, C.paw);
        fz = lerp(fz, jz + len * 0.7, C.paw);
        footPitch = lerp(footPitch, -0.7, C.paw);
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
    for (const e of this.eyes) e.ball.geometry.dispose();
    for (const g of this.lidGeos) g.dispose();
  }
}

const _v = new V3();
const _m = new THREE.Matrix4();
const _low = { y: 0, z: 0 };
const DEG = Math.PI / 180;

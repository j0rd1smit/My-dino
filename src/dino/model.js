// DinoModel: a built dinosaur ready to put in a scene.
// Owns the skinned mesh, skeleton, eyes and the procedural animation pose.
// It knows nothing about game rules – actor.js drives it.
import * as THREE from '../three.js';
import { buildDino } from './build.js';
import { SPECIES, applyAge } from './species.js';
import { makeSkinTexture, getScaleBump, getEyeTexture } from './skin.js';

const V3 = THREE.Vector3;
export const STAGE_AGE = [0, 0.5, 1]; // baby, kid, adult

const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const hiGeo = new THREE.SphereGeometry(1, 8, 6);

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
    this._build();
  }

  _build() {
    const base = SPECIES[this.speciesId];
    const spec = applyAge(base, STAGE_AGE[this.stage]);
    this.spec = spec;
    const built = buildDino(spec);
    this.built = built;
    this.dims = built.dims;
    this.scale = spec.scale;

    const tex = makeSkinTexture(spec, this.genes);
    this.palette = tex.userData.palette;
    this.skinMat = new THREE.MeshStandardMaterial({
      map: tex, bumpMap: getScaleBump(), bumpScale: 1.6, roughness: 0.82, metalness: 0, vertexColors: true,
    });
    this.hardMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, vertexColors: true });

    this.bones = built.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
    built.bones.forEach((b, i) => {
      const o = this.bones[i];
      if (b.parent >= 0) { o.position.copy(b.pos).sub(built.bones[b.parent].pos); this.bones[b.parent].add(o); }
      else o.position.copy(b.pos);
    });
    this.B = {};
    for (const [name, i] of Object.entries(built.B)) this.B[name] = this.bones[i];
    this.restPos = this.bones.map((b) => b.position.clone());

    this.mesh = new THREE.SkinnedMesh(built.geometry, [this.skinMat, this.hardMat]);
    this.mesh.add(this.bones[0]);
    this.bones[0].updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.inner.add(this.mesh);
    this.inner.scale.setScalar(this.scale);

    this._buildEyes();
  }

  _buildEyes() {
    const irisHex = this.spec.eyeColor ?? 0xc98a2b;
    const lidCol = new THREE.Color(this.palette.base).multiplyScalar(0.8);
    const eyeMat = new THREE.MeshStandardMaterial({ map: getEyeTexture(irisHex), roughness: 0.12, metalness: 0 });
    const lidMat = new THREE.MeshStandardMaterial({ color: lidCol, roughness: 0.8 });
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
      const lower = new THREE.Mesh(lidGeo, lidMat);
      lower.scale.y = -1;
      socket.add(ball, hi, upper, lower);
      this.B.head.add(socket);
      return { socket, ball, hi, upper, lower, side: e.side, r: e.r };
    });
    this.setLids(0, 0);
  }

  /** upper/lower: 0 = wide open … 1 = closed. */
  setLids(upper, lower) {
    for (const e of this.eyes) {
      e.upper.rotation.x = THREE.MathUtils.lerp(-1.05, 1.5, upper);
      e.lower.rotation.x = THREE.MathUtils.lerp(1.25, -0.2, lower);
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.skinMat.map.dispose();
    this.skinMat.dispose();
    this.hardMat.dispose();
    for (const e of this.eyes) { e.ball.geometry.dispose(); e.upper.geometry.dispose(); }
  }
}

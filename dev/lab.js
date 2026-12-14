// Dino lab: a bare viewer for iterating on species shapes.
//   /dev/lab.html?s=trex&stage=2&seed=7          one species: side, 3/4 and front views
//   /dev/lab.html?all=1&stage=0                  every species in a row
//   &pose=walk|roar|sleep|eat  &t=1.3            freeze an animation at time t (if model supports it)
//   &cam=x,y,z &look=x,y,z                       override the camera
import * as THREE from '../src/three.js';
import { DinoModel } from '../src/dino/model.js';
import { SPECIES_IDS } from '../src/dino/species.js';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d0ee);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x6b7a4a, 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
sun.position.set(4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.1, far: 40 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x7fae5d, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const stage = Number(q.get('stage') ?? 2);
const seed = Number(q.get('seed') ?? 7);
const models = [];
let span = 6;
if (q.get('all')) {
  const ids = (q.get('ids') ?? SPECIES_IDS.join(',')).split(',');
  let x = 0;
  const gap = Number(q.get('gap') ?? 0.5);
  const rot = Number(q.get('rot') ?? 55) * Math.PI / 180;
  for (const id of ids) {
    const m = new DinoModel(id, { seed: seed + models.length }, stage);
    const w = Math.max(m.dims.length * Math.abs(Math.sin(rot)), m.dims.width * 1.6) * m.scale;
    x += w / 2;
    m.group.position.set(x, 0, 0);
    m.group.rotation.y = rot;
    x += w / 2 + gap;
    scene.add(m.group); models.push(m);
  }
  span = x;
  for (const m of models) m.group.position.x -= span / 2;
} else {
  const id = q.get('s') ?? 'trex';
  const rots = [Math.PI / 2, Math.PI / 4, 0];
  const m0 = new DinoModel(id, { seed }, stage);
  const L = m0.dims.length * m0.scale;
  span = L * 2.6;
  rots.forEach((r, i) => {
    const m = i === 0 ? m0 : new DinoModel(id, { seed }, stage);
    m.group.position.set((i - 1) * L * 0.95, 0, 0);
    m.group.rotation.y = r;
    scene.add(m.group); models.push(m);
  });
}
window.models = models;

const maxH = Math.max(...models.map((m) => m.dims.height * m.scale));
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 200);
const dist = (span * 0.56) / Math.tan((camera.fov * Math.PI / 180) / 2) / Math.max(1, innerWidth / innerHeight);
let cam = [0, maxH * 0.9, Math.max(dist, maxH * 2.6)], look = [0, maxH * 0.48, 0];
if (q.get('cam')) cam = q.get('cam').split(',').map(Number);
if (q.get('look')) look = q.get('look').split(',').map(Number);
camera.position.set(...cam);
camera.lookAt(...look);

const pose = q.get('pose');
const tFreeze = q.get('t') != null ? Number(q.get('t')) : null;
// pre-roll so smoothed pose channels have settled before the first frame
if (pose) for (const m of models) for (let i = 0; i < Math.round((tFreeze ?? 3) * 60); i++) m.labUpdate(pose, i / 60, 1 / 60);
const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  if (tFreeze == null) for (const m of models) m.labUpdate(pose, time, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

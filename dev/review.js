// Review sheet: still pictures of every species, age, pose and face, drawn
// from the game's own models. For humans (and reviewer agents) to judge
// correctness and readability without playing.
//   /dev/review.html            everything
//   /dev/review.html?s=trex     one species
//   &seed=7                     another colour variation
import * as THREE from '../src/three.js';
import { DinoModel } from '../src/dino/model.js';
import { SPECIES, SPECIES_IDS } from '../src/dino/species.js';
import { setLang, dinoText } from '../src/engine/i18n.js';

const V3 = THREE.Vector3;
const q = new URLSearchParams(location.search);
const seed = Number(q.get('seed') ?? 7);
const ids = q.get('s') ? q.get('s').split(',') : SPECIES_IDS;
const SCALE = Math.min(2, Math.max(1, Number(q.get('px') ?? Math.min(2, devicePixelRatio || 1))));

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xe8f2ff, 0x8d9a78, 1.7));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.22 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const holder = new THREE.Group();
scene.add(holder);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

/** Draw whatever is in `holder`, framed on `box`, seen from `dir`. Returns a canvas. */
function shot(box, dir, w, h, margin = 1.1) {
  const W = Math.round(w * SCALE), H = Math.round(h * SCALE);
  renderer.setSize(W, H, false);
  const c = box.getCenter(new V3());
  const d = new V3(...dir).normalize();
  cam.position.copy(c).addScaledVector(d, 120);
  cam.up.set(0, 1, 0);
  cam.lookAt(c);
  cam.updateMatrixWorld(true);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const p = new V3();
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse);
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const half = Math.max((x1 - x0) / 2 / (W / H), (y1 - y0) / 2) * margin;
  const ox = (x0 + x1) / 2, oy = (y0 + y1) / 2;
  cam.left = ox - half * (W / H); cam.right = ox + half * (W / H); cam.top = oy + half; cam.bottom = oy - half;
  cam.updateProjectionMatrix();
  // light from the upper front-left of the picture, shadow box around the subject
  const size = box.getSize(new V3()).length();
  sun.position.copy(c).add(new V3(-0.5, 1.5, 0.9).normalize().multiplyScalar(60));
  sun.target.position.copy(c);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 140 });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.render(scene, cam);
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return out;
}

function pose(m, name, t = 2.2) {
  m.blinkT = 1e9; m.blink = 0; m.time = 0; m.phase = 0.1;
  for (let i = 0; i < Math.round(t * 60); i++) m.labUpdate(name, i / 60, 1 / 60);
  m.group.updateMatrixWorld(true);
}
const bodyBox = (m) => new THREE.Box3().setFromObject(m.mesh).expandByScalar(0.02);
function headBox(m) {
  const h = m.boneWorld('head', new V3()), j = m.boneWorld('jaw', new V3());
  const r = m.dims.headLen * m.scale;
  const fwd = new V3(0, 0, 1).applyQuaternion(m.B.head.getWorldQuaternion(new THREE.Quaternion()));
  const c = h.clone().lerp(j, 0.5).addScaledVector(fwd, r * 0.32);
  return new THREE.Box3().setFromCenterAndSize(c, new V3(r * 1.05, r * 1.05, r * 1.05));
}

function tile(parent, canvas, caption, cls = '') {
  const f = document.createElement('figure');
  if (cls) f.className = cls;
  const cap = document.createElement('figcaption');
  cap.textContent = caption;
  f.append(canvas, cap);
  parent.append(f);
}
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.innerHTML = text; if (cls) e.className = cls; return e; };
const FOOD = { fern: 'ferns', fruit: 'fruit (melon)', meat: 'meat', fish: 'fish' };
const VIEW = { side: [-1, 0.05, 0], three: [-0.72, 0.22, 0.7], front: [0, 0.06, 1], back: [0.5, 0.3, -0.8], top: [0, 1, 0.001] };
const BODY = [['walk', 'walking'], ['run', 'running'], ['sit', 'sitting'], ['sleep', 'sleeping'], ['eat', 'eating'], ['roar', 'roaring']];
const FACE = [[null, 'calm'], ['happy', 'happy'], ['sleepy', 'sleepy (yawn)'], ['roar', 'roar'], ['cross', 'cross'], ['sad', 'sad'], ['ouch', 'ouch']];

function lineup(main, stage, title) {
  const sec = el('section');
  sec.id = 'lineup' + stage;
  sec.append(el('h2', title), el('p', 'Sizes as in the game (compressed on purpose: a real Brachiosaurus next to a Velociraptor would not fit on a tablet).', 'meta'));
  const models = [];
  let x = 0;
  for (const id of SPECIES_IDS) {
    const m = new DinoModel(id, { seed: seed + models.length }, stage);
    pose(m, null, 0.4);
    const len = m.dims.length * m.scale;
    x += len / 2;
    m.group.position.set(0, 0, x);
    x += len / 2 + 0.35;
    holder.add(m.group); models.push(m);
  }
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of models) box.union(bodyBox(m));
  const tiles = el('div', '', 'tiles');
  tile(tiles, shot(box, [-1, 0.08, 0.02], 1400, 260, 1.04), SPECIES_IDS.map((id) => dinoText(id).name).reverse().join(' · '), 'full');
  sec.append(tiles);
  main.append(sec);
  for (const m of models) { holder.remove(m.group); m.dispose(); }
}

function species(main, id) {
  const txt = dinoText(id), sp = SPECIES[id];
  const sec = el('section');
  sec.id = id;
  sec.append(el('h2', txt.name));
  sec.append(el('p', `Eats: <b>${sp.likes.map((f) => FOOD[f] ?? f).join(', ')}</b> · spoken name: “${txt.say}”`, 'meta'));

  const adult = new DinoModel(id, { seed }, 2);
  holder.add(adult.group);
  pose(adult, null, 0.6);
  sec.append(el('h3', 'Grown-up, standing'));
  let tiles = el('div', '', 'tiles wide');
  for (const [v, cap] of [['side', 'side'], ['three', 'three-quarter'], ['front', 'front'], ['back', 'from behind'], ['top', 'from above']]) tile(tiles, shot(bodyBox(adult), VIEW[v], 440, 300), cap);
  sec.append(tiles);

  sec.append(el('h3', 'Faces (grown-up)'));
  tiles = el('div', '', 'tiles');
  for (const [p, cap] of FACE) { pose(adult, p, 1.6); tile(tiles, shot(headBox(adult), [-0.62, 0.12, 0.78], 300, 260, 1.0), cap); }
  sec.append(tiles);

  sec.append(el('h3', 'What it does (grown-up)'));
  tiles = el('div', '', 'tiles wide');
  for (const [p, cap] of BODY) { pose(adult, p, p === 'walk' || p === 'run' ? 1.37 : 2.4); tile(tiles, shot(bodyBox(adult), VIEW.three, 360, 250), cap); }
  sec.append(tiles);
  holder.remove(adult.group);

  // the three ages next to each other, true relative size
  sec.append(el('h3', 'Baby · child · grown-up (same scale)'));
  const ages = [0, 1, 2].map((st) => (st === 2 ? adult : new DinoModel(id, { seed }, st)));
  let x = 0;
  const box = new THREE.Box3();
  ages.forEach((m) => {
    pose(m, null, 0.5);
    const wdt = Math.max(m.dims.length * 0.62, m.dims.width * 2) * m.scale;
    x += wdt / 2;
    m.group.position.set(x, 0, 0);
    m.group.rotation.y = -0.75;
    x += wdt / 2 + 0.2;
    holder.add(m.group);
  });
  holder.updateMatrixWorld(true);
  ages.forEach((m) => box.union(bodyBox(m)));
  tiles = el('div', '', 'tiles wide');
  tile(tiles, shot(box, [-0.15, 0.16, 1], 900, 330, 1.06), 'baby · child · grown-up', 'full');
  // baby faces: the first thing the child meets
  ages.forEach((m) => { holder.remove(m.group); m.group.position.set(0, 0, 0); m.group.rotation.y = 0; });
  const baby = ages[0];
  holder.add(baby.group);
  for (const [p, cap] of [[null, 'baby, calm'], ['happy', 'baby, happy'], ['sad', 'baby, sad'], ['cross', 'baby, cross'], ['sleep', 'baby, asleep']]) {
    pose(baby, p, 1.8);
    tile(tiles, shot(bodyBox(baby), VIEW.three, 300, 230, 1.12), cap);
  }
  holder.remove(baby.group);
  sec.append(tiles);

  const facts = el('ul', '', 'facts');
  setLang('en'); for (const f of dinoText(id).facts) facts.append(el('li', f));
  setLang('nl'); for (const f of dinoText(id).facts) facts.append(el('li', `<i>${f}</i>`));
  setLang('en');
  sec.append(el('h3', 'Facts the game says out loud (English · Dutch)'), facts);
  main.append(sec);
  for (const m of ages) m.dispose();
}

const main = document.getElementById('main'), nav = document.getElementById('nav'), status = document.getElementById('status');
setLang('en');
const jobs = [];
if (!q.get('s')) { jobs.push(() => lineup(main, 2, 'Line-up: grown-ups'), () => lineup(main, 0, 'Line-up: babies')); }
for (const id of ids) {
  if (!SPECIES[id]) continue;
  const a = el('a', dinoText(id).name); a.href = '#' + id; nav.append(a);
  jobs.push(() => species(main, id));
}
const total = jobs.length;
(function next() {
  const job = jobs.shift();
  if (!job) { status.className = 'done'; window.reviewReady = true; return; }
  status.textContent = `drawing ${total - jobs.length} / ${total}…`;
  // one section per frame keeps the page responsive while it fills in
  requestAnimationFrame(() => { try { job(); } catch (e) { console.error(e); main.append(el('pre', String(e.stack ?? e))); } next(); });
})();

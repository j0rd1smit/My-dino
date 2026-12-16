// Weather: now and then a short rain shower (issues #9 and #10).
//
// A grey cloud drifts over the park, it rains for a quarter of a minute (light: a few hundred
// streaks and some rings on the lawn), and a rainbow comes out afterwards. What it leaves:
//  - a PUDDLE on the lawn for a few minutes. The dinosaurs love it: one by one they go and
//    wallow in it (the Ankylosaurus' mud act, dino/favourites.js) and come out muddy
//    (dino/mud.js) – happy, funny, and in need of a wash;
//  - WATER for flowers that hang their heads (world/garden.js): nobody watered them, so the
//    rain does (no star).
// Nothing here is asked of the child and nothing is saved: a shower is something to watch.
// The shower comes by itself every five to eight minutes of play (not in the first minutes of
// a new game), or sooner when a thirsty flower bed has waited long enough (Garden).
import * as THREE from '../three.js';
import { fxTexture } from './fx.js';
import { makeDecor } from './decor.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
/** Raindrops: a modest number, they are reused as they reach the ground. */
const DROPS = 240;
/** Seconds: the cloud drifts in, it rains, the cloud drifts on. */
const IN = 3, RAIN = 15, OUT = 3.5;
/** Seconds a puddle lies on the lawn (with ?care=N a little shorter). */
export const PUDDLE_TIME = 170;
/** Seconds of play between two showers that come by themselves. */
const EVERY = [300, 480];

let cloudTex = null;
/** One soft rain cloud, drawn in a single picture (overlapping see-through sprites showed every circle's edge). */
function cloudTexture() {
  if (cloudTex) return cloudTex;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 224;
  const g = cv.getContext('2d');
  const blob = (x, y, r, c0, c1) => {
    const gr = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
    gr.addColorStop(0, c0); gr.addColorStop(0.8, c1); gr.addColorStop(1, c1.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  // the heavy grey belly first, the puffy white-grey top over it
  for (const [x, y, r] of [[120, 150, 62], [200, 160, 70], [290, 160, 70], [372, 150, 62], [250, 170, 60]]) blob(x, y, r, 'rgba(150,160,178,1)', 'rgba(132,142,160,0.95)');
  for (const [x, y, r] of [[96, 128, 54], [170, 98, 70], [256, 82, 84], [340, 100, 70], [414, 128, 52], [214, 130, 60], [300, 132, 60]]) blob(x, y, r, 'rgba(246,248,252,1)', 'rgba(196,204,218,0.97)');
  cloudTex = new THREE.CanvasTexture(cv); cloudTex.colorSpace = THREE.SRGBColorSpace;
  return cloudTex;
}

export class Weather {
  constructor(game) {
    this.game = game;
    this.shower = null; // { t, phase: 'in' | 'rain' | 'out', y, why, watered, puddled }
    this.puddles = []; // { id: 'puddle', puddle: true, obj, pos, user, pop, wob, held: false, age, k, rolled: Set }
    this.rainbow = null;
    this.rainT = rand(160, 280) / this.K; // the first shower of a visit: not at once
    this.showers = 0; // (tests count them)
  }

  get K() { return Math.min(this.game.careK ?? 1, 6); }
  get raining() { return this.shower?.phase === 'rain'; }

  /** May a shower start now? Only in the park, by day, with nothing else on the stage. */
  _can() {
    const G = this.game;
    return G.started && G.mode === 'play' && !G.night && !G.rewards.active && !G.growShow && G.actors.some((a) => !a.removed);
  }

  /** A shower comes over (why: 'time' | 'thirst' | a test). Returns false when it cannot now. */
  start(why = 'time') {
    if (this.shower || !this._can()) return false;
    const G = this.game, W = G.world, b = W.bounds;
    this._build();
    // the cloud floats over the back half of the park, as high as the overview camera still shows all of it
    const cam = G.camera.clone();
    cam.position.copy(W.camBase); cam.lookAt(W.camLook); cam.fov = W.baseFov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const zc = -b.rz * 0.45;
    let lo = 1.8, hi = 12; // its middle a quarter from the top of the screen…
    for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (_v.set(0, m, zc).project(cam).y > 0.5) hi = m; else lo = m; }
    const tall = Math.max(1, ...G.actors.map((a) => a.model.dims.height * a.model.scale));
    let lo2 = 1.8, hi2 = 12; // (the highest it may go and still be on the screen: its middle at 3/4 up)
    for (let i = 0; i < 16; i++) { const m = (lo2 + hi2) / 2; if (_v.set(0, m, zc).project(cam).y > 0.75) hi2 = m; else lo2 = m; }
    const y = Math.min(Math.max(lo, tall + 0.9), lo2); // …over the tallest head if it can; a Brachiosaurus may have its head in it (review: it went off the top)
    // as big as a third of the screen's height (and at most 60% of its width), all of it on the screen
    const mid = _v.set(0, y, zc).project(cam).y, vh = 2 * cam.position.distanceTo(_v.set(0, y, zc)) * Math.tan(cam.fov * Math.PI / 360);
    const sc = Math.max(0.3, Math.min(0.3 * vh / 3.5, 0.6 * vh * cam.aspect / 8, (0.98 - mid) * vh / 2 / 1.6));
    this.shower = { t: 0, phase: 'in', y, zc, why, watered: false, puddled: false, rippleT: 0, soundT: 0 };
    if (why !== 'time') this.rainT = Math.max(this.rainT, rand(...EVERY) / this.K); // any shower (a thirsty one too) resets the clock: not two in a row (review)
    this.cloud.position.set(-b.rx * 2.8, y, zc);
    this.cloud.scale.setScalar(sc);
    this.cloud.visible = true;
    const p = this.rain.geometry.attributes.position;
    for (let i = 0; i < DROPS; i++) { this._drop(i, p); p.setY(i, rand(0, y)); }
    p.needsUpdate = true;
    this.rain.material.opacity = 0;
    this.rain.visible = true;
    W.gloomTarget = 1;
    this.showers++;
    // "what is that?" – they look up
    for (const a of G.actors) if (!a.busy && !a.asleep && !a.removed) { a.lookTarget = this.cloud.position; a.lookTime = 3; }
    return true;
  }

  /** The cloud, the rain (made once, hidden between showers). */
  _build() {
    if (this.cloud) return;
    const G = this.game;
    this.cloud = new THREE.Group();
    const tex = cloudTexture();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xaab3c2, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(8, 3.5, 1);
    this.cloud.add(sp);
    this.cloud.visible = false;
    G.scene.add(this.cloud);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.speed = Float32Array.from({ length: DROPS }, () => rand(7, 9.5));
    this.rain = new THREE.Points(geo, new THREE.PointsMaterial({ map: fxTexture('drop'), color: 0xd8ecff, size: 0.62, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    G.scene.add(this.rain);
  }

  /** A raindrop starts again at the top, somewhere over the park (and a little beyond it). */
  _drop(i, p) {
    const b = this.game.world.bounds, S = this.shower;
    p.setXYZ(i, (this.cloud?.position.x ?? 0) + rand(-1.1, 1.1) * b.rx, S.y - rand(0.2, 0.8), rand(-1.15, 0.95) * b.rz);
  }

  update(dt) {
    const G = this.game, W = G.world, K = this.K;
    // the next shower comes by itself after a while of play (not in a brand-new game's first minutes)
    if (!this.shower && this._can() && !G.still && (G.save.wishes ?? 0) >= 4 && G.opened('visit')) { // (still: nobody has touched the screen for a minute, Game.still)
      this.rainT -= dt * K;
      if (this.rainT <= 0) { if (this.start('time')) this.rainT = rand(...EVERY) / K; else this.rainT = 20; }
    }
    if (this.shower) this._showerStep(dt);
    this._puddleStep(dt);
    this._rainbowStep(dt);
  }

  _showerStep(dt) {
    const G = this.game, W = G.world, b = W.bounds, S = this.shower;
    S.t += dt;
    if (G.night && S.phase !== 'out') { S.phase = 'out'; S.t = 0; } // (bedtime: the cloud moves on)
    const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
    if (S.phase === 'in') {
      this.cloud.position.x = -b.rx * 2.8 * (1 - ease(S.t / IN));
      if (S.t >= IN) { S.phase = 'rain'; S.t = 0; G.audio.sfx('plop', { gain: 0.4 }); }
    } else if (S.phase === 'rain') {
      this.cloud.position.x = Math.sin(S.t * 0.25) * b.rx * 0.08;
      this.rain.material.opacity = Math.min(0.9, S.t * 0.9);
      if (!S.watered && S.t > 3) { S.watered = true; G.garden?.rained(); } // thirsty flowers get their water
      if (!S.puddled && S.t > 4) { S.puddled = true; this._puddle(); }
      S.soundT -= dt;
      if (S.soundT < 0) { S.soundT = 0.42; G.audio.sfx('rain'); }
      S.rippleT -= dt;
      if (S.rippleT < 0) { // rings where the drops land
        S.rippleT = 0.16;
        G.fx.ripple(_v.set(rand(-0.95, 0.95) * b.rx, 0, rand(-0.9, 0.8) * b.rz), 0xe8f4ff, rand(0.35, 0.6));
      }
      if (S.t >= RAIN) { S.phase = 'out'; S.t = 0; this._sunshine(); }
    } else {
      this.cloud.position.x = b.rx * 2.8 * ease(S.t / OUT);
      this.rain.material.opacity = Math.max(0, 0.9 - S.t * 0.9);
      if (S.t >= OUT) {
        this.cloud.visible = false; this.rain.visible = false; this.shower = null;
        W.gloomTarget = 0;
        return;
      }
    }
    if (S.phase !== 'in' || S.t > IN * 0.6) {
      const p = this.rain.geometry.attributes.position, sp = this.speed;
      const fall = S.phase === 'out' ? 1 : Math.min(1, S.t + (S.phase === 'rain' ? 1 : 0));
      for (let i = 0; i < DROPS; i++) {
        const y = p.getY(i) - sp[i] * dt * fall;
        if (y < 0) this._drop(i, p); else p.setY(i, y);
      }
      p.needsUpdate = true;
    }
  }

  /** The rain stops: the sun comes back, and a rainbow. */
  _sunshine() {
    const G = this.game, W = G.world, b = W.bounds;
    W.gloomTarget = 0;
    G.audio.sfx('heal', { gain: 0.6 });
    for (const a of G.actors) if (!a.busy && !a.asleep && !a.removed && Math.random() < 0.5) G.after(rand(0.2, 1.2), () => { if (!a.busy && !a.asleep && !a.removed) a.play('hop'); });
    const own = G.decor.list.find((d) => d.id === 'rainbow'); // he has one standing there already: it sparkles
    if (own) { G.decor.poke(own); return; }
    if (this.rainbow) return;
    const obj = makeDecor('rainbow');
    obj.position.set(0, 0, -(b.rz + 3.2));
    obj.scale.setScalar(0.01);
    G.scene.add(obj);
    this.rainbow = { obj, t: 0 };
  }

  _rainbowStep(dt) {
    const R = this.rainbow;
    if (!R) return;
    R.t += dt;
    const k = Math.min(1, R.t / 1.4) * Math.min(1, Math.max(0, (14 - R.t) / 1.5));
    R.obj.scale.setScalar(Math.max(0.01, k * k * (3 - 2 * k)));
    if (R.t > 14 || this.game.night) {
      this.game.scene.remove(R.obj);
      R.obj.traverse((c) => { c.geometry?.dispose(); if (c.material && c.material.type === 'MeshBasicMaterial') c.material.dispose(); });
      this.rainbow = null;
    }
  }

  // ------------------------------------------------------------------ puddles
  /** Rain on the lawn makes a muddy puddle: as big as the biggest dinosaur needs, where nothing stands. */
  _puddle() {
    const G = this.game, b = G.world.bounds;
    const L = Math.max(1, ...G.actors.filter((a) => !a.removed).map((a) => a.model.dims.length * a.model.scale));
    const k = Math.min(1.25, Math.max(0.7, L / 2.6));
    const n = G.actors.filter((a) => !a.removed).length >= 3 && this.puddles.length === 0 ? 2 : 1;
    for (let i = 0; i < n && this.puddles.length < 2; i++) {
      let best = null, bd = -Infinity; // (review: starting at -1, a crowded lawn left best null and crashed)
      for (let j = 0; j < 12; j++) { // somewhere in the middle of the lawn, away from things and from each other
        const p = G.items.clearSpot(new V3(rand(-0.55, 0.55) * b.rx, 0, rand(-0.45, 0.35) * b.rz), 1.1 * k, 1.1 * k + 0.4);
        let d = 9;
        for (const o of this.puddles) d = Math.min(d, o.pos.distanceTo(p) - 2.6 * k);
        if (G.present) d = Math.min(d, G.present.pos.distanceTo(p) - 1.6);
        d -= Math.abs(p.x) * 0.08;
        if (d > bd) { bd = d; best = p; }
      }
      const obj = makeDecor('mud');
      obj.position.copy(best); obj.rotation.y = rand(-0.4, 0.4); obj.scale.setScalar(0.01);
      G.scene.add(obj);
      this.puddles.push({ id: 'puddle', puddle: true, obj, pos: best, user: null, pop: 0.01, wob: 0, held: false, age: 0, k, rolled: new Set() });
    }
  }

  _puddleStep(dt) {
    const G = this.game;
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const it = this.puddles[i];
      it.age += dt * this.K;
      const drying = (it.age > PUDDLE_TIME && !it.user) || (G.night && !it.user);
      it.pop += ((drying ? 0 : this.raining || it.age > 6 ? 1 : it.age / 6) - it.pop) * Math.min(1, dt * (drying ? 0.8 : 1.5));
      it.wob *= Math.exp(-dt * 3);
      const sq = 1 + Math.sin(G.time * 16) * it.wob * 0.12;
      it.obj.scale.set(it.k * it.pop / Math.sqrt(sq), it.k * sq, it.k * it.pop / Math.sqrt(sq));
      if (drying && it.pop < 0.05) this._removePuddle(it);
    }
  }

  _removePuddle(it) {
    const i = this.puddles.indexOf(it);
    if (i >= 0) this.puddles.splice(i, 1);
    this.game.scene.remove(it.obj);
    it.obj.traverse((c) => c.geometry?.dispose());
  }

  /** Everything away at once (a new park, tests). */
  clear() {
    for (const it of [...this.puddles]) this._removePuddle(it);
    if (this.shower) { this.shower = null; this.cloud.visible = false; this.rain.visible = false; this.game.world.gloomTarget = 0; }
  }
}

const _v = new V3();

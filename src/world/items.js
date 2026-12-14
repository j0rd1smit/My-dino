// Items: things the child drops into the park – food, the ball, soap bubbles.
// Models are procedural (see props.js). The same builders are used for the
// tray thumbnails so a button always shows exactly what will appear.
import * as THREE from '../three.js';
import { GeoBuf, frond, col } from './props.js';
import { fxTexture } from './fx.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
const glossy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0 });
const geoCache = new Map();
const ico = new THREE.IcosahedronGeometry(1, 2);
const M4 = (pos, scl, rot = [0, 0, 0]) => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));

function build(name, fn) {
  if (!geoCache.has(name)) { const b = new GeoBuf(); fn(b); geoCache.set(name, b.build()); }
  return geoCache.get(name);
}

const BUILDERS = {
  fern(b) {
    const dark = col(0x2f7a35), light = col(0x7fd05a);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
      frond(b, new V3(0, 0.03, 0), new V3(Math.cos(a), 0.9 + (i % 3) * 0.35, Math.sin(a)).normalize(), new V3(0, 1, 0), 0.5 + (i % 3) * 0.08, 0.1, 3.2, dark, light, 5);
    }
  },
  fruit(b) { // a small striped melon with a leaf
    const g1 = col(0x2f8f3f), g2 = col(0x8fdc5a);
    b.add(ico, M4([0, 0.27, 0], [0.33, 0.27, 0.27]), (v) => (Math.sin(Math.atan2(v.z, v.y) * 7) > 0.2 ? g1 : g2));
    frond(b, new V3(0.3, 0.3, 0), new V3(0.8, 0.7, 0.2).normalize(), new V3(0, 1, 0), 0.26, 0.07, 3, col(0x2f7a35), col(0x6fc24e), 3);
  },
  meat(b) { // cartoon ham on a bone – friendly, no gore
    const red = col(0xc4553c), pink = col(0xe98a6c), bone = col(0xf6efdc);
    b.add(ico, M4([0, 0.24, 0], [0.33, 0.24, 0.27], [0, 0, 0.2]), (v) => (v.x > 0.72 ? pink : red));
    const cyl = new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8);
    b.add(cyl, M4([-0.42, 0.2, 0], [1, 1, 1], [0, 0, Math.PI / 2 + 0.2]), () => bone);
    b.add(ico, M4([-0.6, 0.2, 0.05], [0.07, 0.07, 0.07]), () => bone);
    b.add(ico, M4([-0.6, 0.14, -0.05], [0.07, 0.07, 0.07]), () => bone);
    cyl.dispose();
  },
  fish(b) {
    const blue = col(0x4f9fd6), belly = col(0xdff3fb), fin = col(0x2f6fa8), black = col(0x111111);
    b.add(ico, M4([0, 0.14, 0], [0.34, 0.14, 0.1]), (v) => (v.y < -0.2 ? belly : blue));
    const t0 = new V3(-0.3, 0.14, 0), t1 = new V3(-0.55, 0.3, 0), t2 = new V3(-0.55, 0.0, 0);
    b.tri(t0, t1, t2, fin); b.tri(t0, t2, t1, fin);
    b.tri(new V3(-0.05, 0.26, 0), new V3(0.1, 0.26, 0), new V3(-0.08, 0.38, 0), fin);
    b.tri(new V3(-0.05, 0.26, 0), new V3(-0.08, 0.38, 0), new V3(0.1, 0.26, 0), fin);
    for (const s of [1, -1]) b.add(ico, M4([0.2, 0.17, 0.085 * s], [0.03, 0.03, 0.015]), () => black);
  },
  ball(b) {
    const cols = [col(0xff4f5e), col(0xffffff), col(0x3f8fff), col(0xffffff), col(0xffd23f), col(0xffffff)];
    b.add(ico, M4([0, 0, 0], [1, 1, 1]), (v) => {
      if (Math.abs(v.y) > 0.9) return cols[1];
      const a = (Math.atan2(v.z, v.x) + Math.PI) / (Math.PI * 2);
      return cols[Math.floor(a * 6) % 6];
    });
  },
};

/** A fresh mesh for an item type (shared geometry). */
export function makeItemMesh(type) {
  const m = new THREE.Mesh(build(type, BUILDERS[type]), type === 'ball' ? glossy : mat);
  m.castShadow = true;
  return m;
}

export const FOODS = {
  fern: { crumb: 0x6fc24e, scale: 1 },
  fruit: { crumb: 0xff6f7d, scale: 1 },
  meat: { crumb: 0xd9735a, scale: 1 },
  fish: { crumb: 0x8fd0f0, scale: 1 },
};
export const FOOD_IDS = Object.keys(FOODS);

let UID = 1;

class Food {
  constructor(items, type, pos) {
    this.items = items; this.type = type; this.def = FOODS[type];
    this.uid = UID++;
    this.pos = pos.clone(); this.pos.y = 0;
    this.mesh = makeItemMesh(type);
    this.mesh.rotation.y = Math.random() * 6;
    this.y = 3; this.vy = 0; this.landed = false;
    this.size = 1; this.sizeCur = 0.01;
    this.claimedBy = null; this.gone = false; this.age = 0;
    items.game.scene.add(this.mesh);
  }

  likedBy(actor) { return actor.spec.likes.includes(this.type); }
  claim(actor) { this.claimedBy = actor; }
  bite() { this.size *= 0.72; }

  consume() {
    this.gone = true;
    this.items.game.scene.remove(this.mesh);
  }

  update(dt) {
    this.age += dt;
    if (!this.landed) {
      this.vy -= 14 * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        if (this.vy < -2.5) this.vy *= -0.3; else { this.landed = true; this.vy = 0; }
        if (!this.plopped) { this.plopped = true; this.items.game.audio.sfx('plop'); this.items.game.fx.puff(this.pos.clone().setY(0.1), 4, 0xffffff, 0.5); }
      }
    }
    this.sizeCur += (this.size - this.sizeCur) * Math.min(1, dt * 12);
    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.scale.setScalar(this.sizeCur * 1.15);
    if (this.claimedBy && (this.claimedBy.removed || (this.claimedBy.food !== this))) this.claimedBy = null;
    // nobody wanted it: tidy up with a little puff after a while
    if (this.age > 40 && !this.claimedBy) { this.items.game.fx.puff(this.pos.clone().setY(0.2), 6); this.consume(); }
  }
}

class Ball {
  constructor(items, pos) {
    this.items = items; this.type = 'ball';
    this.radius = 0.36;
    this.pos = pos.clone(); this.pos.y = 3.5;
    this.vel = new V3(rand(-1, 1), 0, rand(-1, 1));
    this.mesh = makeItemMesh('ball');
    this.mesh.scale.setScalar(this.radius);
    this.gone = false; this.age = 0; this.idle = 0;
    items.game.scene.add(this.mesh);
  }

  kick(dx, dz, speed, up) {
    this.vel.set(dx * speed, up, dz * speed);
    this.idle = 0;
  }

  update(dt) {
    const g = this.items.game, w = g.world;
    this.age += dt;
    this.vel.y -= 13 * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < this.radius) {
      this.pos.y = this.radius;
      if (this.vel.y < -1.2) { this.vel.y *= -0.62; if (this.vel.y > 1.5) g.audio.sfx('bounce', { gain: Math.min(1, this.vel.y / 5) }); }
      else this.vel.y = 0;
      const f = Math.exp(-dt * 1.4);
      this.vel.x *= f; this.vel.z *= f;
    }
    // bounce off the edge of the play area
    const rx = w.bounds.rx - this.radius, rz = w.bounds.rz - this.radius;
    const k = (this.pos.x * this.pos.x) / (rx * rx) + (this.pos.z * this.pos.z) / (rz * rz);
    if (k > 1) {
      const n = new V3(this.pos.x / (rx * rx), 0, this.pos.z / (rz * rz)).normalize();
      const s = 1 / Math.sqrt(k);
      this.pos.x *= s; this.pos.z *= s;
      const vn = this.vel.x * n.x + this.vel.z * n.z;
      if (vn > 0) { this.vel.x -= 1.7 * vn * n.x; this.vel.z -= 1.7 * vn * n.z; }
    }
    // roll
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 0.02) {
      const axis = new V3(this.vel.z, 0, -this.vel.x).normalize();
      this.mesh.rotateOnWorldAxis(axis, (sp / this.radius) * dt);
    }
    this.idle = sp < 0.15 && this.pos.y <= this.radius + 0.01 ? this.idle + dt : 0;
    this.mesh.position.copy(this.pos);
  }

  remove() { this.gone = true; this.items.game.scene.remove(this.mesh); }
}

class Bubble {
  constructor(items, pos) {
    this.items = items; this.type = 'bubble';
    this.pos = pos.clone();
    this.vel = new V3(rand(-0.6, 0.6), rand(0.5, 1.1), rand(-0.4, 0.4));
    this.radius = rand(0.22, 0.4);
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTexture('bubble'), transparent: true, depthWrite: false, fog: false }));
    this.sprite.renderOrder = 15;
    this.gone = false; this.age = 0; this.life = rand(7, 12); this.phase = Math.random() * 6;
    items.game.scene.add(this.sprite);
  }

  pop() {
    if (this.gone) return;
    this.gone = true;
    const g = this.items.game;
    g.scene.remove(this.sprite); this.sprite.material.dispose();
    g.audio.sfx('pop');
    g.fx.sparkle(this.pos, 5, 0.3);
  }

  update(dt) {
    const g = this.items.game;
    this.age += dt;
    this.vel.y += (0.25 - this.vel.y) * dt * 0.8;
    this.pos.x += (this.vel.x + Math.sin(this.age * 1.3 + this.phase) * 0.3) * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;
    this.vel.x *= Math.exp(-dt * 0.4); this.vel.z *= Math.exp(-dt * 0.4);
    if (this.pos.y > 5.5 || this.age > this.life) { this.pop(); return; }
    g.world.clamp(this.pos, -1);
    const s = this.radius * 2 * Math.min(1, this.age * 5) * (1 + 0.05 * Math.sin(this.age * 6 + this.phase));
    this.sprite.position.copy(this.pos);
    this.sprite.scale.set(s, s, 1);
    // a dino's nose pops it
    for (const a of g.actors) {
      if (a.asleep || a.frozen) continue;
      const m = a.mouthPos(_v);
      if (m.distanceTo(this.pos) < this.radius + 0.35 * a.model.scale + 0.1) {
        this.pop();
        a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.08);
        if (!a.emote) a.play(Math.random() < 0.5 ? 'giggle' : 'hop');
        a.reward('play', 1, 7);
        return;
      }
    }
  }
}

export class Items {
  constructor(game) {
    this.game = game;
    this.foods = [];
    this.balls = [];
    this.bubbles = [];
  }

  /** Drop food at a point (defaults to a random spot towards the front). */
  spawnFood(type, pos = null) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.5, w.bounds.rx * 0.5), 0, rand(-w.bounds.rz * 0.1, w.bounds.rz * 0.6));
    w.clamp(p, 0.7);
    if (this.foods.length >= 6) { const old = this.foods.find((f) => !f.claimedBy) ?? this.foods[0]; old.consume(); }
    const f = new Food(this, type, p);
    this.foods.push(f);
    // wake up idle dinos that would love this
    for (const a of this.game.actors) if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(0.1, 0.5));
    return f;
  }

  spawnBall(pos = null) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.4, w.bounds.rx * 0.4), 0, rand(-w.bounds.rz * 0.2, w.bounds.rz * 0.5));
    w.clamp(p, 0.8);
    if (this.balls.length) { // only one ball: throw the existing one back in
      const b = this.balls[0];
      b.pos.set(p.x, 3.5, p.z); b.vel.set(rand(-1.5, 1.5), 0, rand(-1.5, 1.5)); b.age = 0; b.idle = 0;
    } else this.balls.push(new Ball(this, p));
    for (const a of this.game.actors) if (a.state === 'idle' || a.state === 'sit') a.idleFor = Math.min(a.idleFor, a.stateT + rand(0.2, 0.9));
    return this.balls[0];
  }

  spawnBubbles(pos = null, n = 9) {
    const w = this.game.world;
    const p = pos ? pos.clone() : new V3(rand(-w.bounds.rx * 0.4, w.bounds.rx * 0.4), 0, rand(0, w.bounds.rz * 0.5));
    for (let i = 0; i < n && this.bubbles.length < 30; i++) this.bubbles.push(new Bubble(this, new V3(p.x + rand(-0.8, 0.8), 0.5 + rand(0, 1.2), p.z + rand(-0.6, 0.6))));
    for (const a of this.game.actors) { if (!a.busy) { a.lookTarget = this.bubbles[this.bubbles.length - 1].pos; a.lookTime = 4; } }
  }

  /** Nearest food this actor could care about: liked + free first, else anything unclaimed. */
  findFood(actor) {
    let best = null, bd = 1e9, other = null, od = 1e9;
    for (const f of this.foods) {
      if (f.gone || !f.landed || (f.claimedBy && f.claimedBy !== actor)) continue;
      const d = actor.distTo(f.pos);
      if (f.likedBy(actor)) { if (d < bd) { bd = d; best = f; } } else if (d < od) { od = d; other = f; }
    }
    return best ?? other;
  }

  findToy(actor) {
    const b = this.balls[0];
    if (b && !b.gone && b.idle < 12) return b;
    void actor;
    return null;
  }

  /** Ray pick for touch: returns { kind, item } or null. */
  pick(ray) {
    let best = null, bt = 1e9;
    const test = (item, r, kind) => {
      _v.subVectors(item.pos, ray.origin);
      const t = _v.dot(ray.direction);
      if (t < 0) return;
      const d2 = _v.lengthSq() - t * t;
      if (d2 < r * r && t < bt) { bt = t; best = { kind, item }; }
    };
    for (const b of this.bubbles) if (!b.gone) test(b, b.radius * 1.5 + 0.12, 'bubble');
    for (const b of this.balls) if (!b.gone) test(b, b.radius * 1.5 + 0.1, 'ball');
    return best;
  }

  update(dt) {
    for (const list of [this.foods, this.balls, this.bubbles]) {
      for (let i = list.length - 1; i >= 0; i--) { list[i].update(dt); if (list[i].gone) list.splice(i, 1); }
    }
    // a ball nobody has touched for a long while rolls away to keep the park tidy
    const b = this.balls[0];
    if (b && b.idle > 90) { this.game.fx.puff(b.pos, 6); b.remove(); }
  }

  clear() {
    for (const f of this.foods) f.consume();
    for (const b of this.balls) b.remove();
    for (const b of this.bubbles) { b.gone = true; this.game.scene.remove(b.sprite); }
    this.foods = []; this.balls = []; this.bubbles = [];
  }
}

const _v = new V3();

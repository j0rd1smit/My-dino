// Game: owns the renderer, the park and everything in it, and turns touches
// into things happening. See notes/architecture.md for the big picture.
import * as THREE from './three.js';
import { World, THEMES } from './world/world.js';
import { Fx } from './world/fx.js';
import { Items, FOOD_IDS } from './world/items.js';
import { Decor, DECOR_IDS, STARTER_DECOR } from './world/decor.js';
import { Actor, stageForXp } from './dino/actor.js';
import { SPECIES_IDS } from './dino/species.js';
import { OUTFITS, STARTER_OUTFITS, applyOutfit } from './dino/outfits.js';
import { AudioSys } from './engine/audio.js';
import { Speech } from './engine/speech.js';
import { Mic } from './engine/mic.js';
import { storeSave } from './engine/save.js';
import { setLang, detectLang, t, dinoText } from './engine/i18n.js';
import { Icons } from './ui/icons.js';
import { Hud } from './ui/hud.js';
import { RewardScene, makeEgg, makeGift, animateProp } from './scenes/reward.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Stars needed for the 1st, 2nd, … present. The first ones come quickly. */
const STAR_STEPS = [3, 5, 6, 8, 9, 10];
/** Gift boxes hand these out in this order (outfits and places, mixed). */
export const UNLOCK_ORDER = [
  'cowboy', 'flowerbed', 'beach', 'shades', 'pinwheel', 'scarf', 'crown', 'mushrooms', 'snow', 'flower', 'pond',
  'medal', 'tophat', 'sandcastle', 'desert', 'stars', 'snowman', 'cap', 'flowers', 'rainbow', 'propeller', 'pirate',
];

export class Game {
  /**
   * @param {{canvas: HTMLCanvasElement, hudRoot: HTMLElement, save: object, params: URLSearchParams}} o
   */
  constructor({ canvas, hudRoot, save, params }) {
    this.canvas = canvas;
    this.save = save;
    this.params = params ?? new URLSearchParams();
    this.time = 0;
    this.mode = 'intro'; // intro → play ⇄ dress / reward
    this.started = false;
    this.night = false;
    this.actors = [];
    this.obstacles = [];
    this.pointers = new Map();
    this.timers = [];
    this.selected = null;
    this.dressing = null;
    this.present = null;
    this.dirty = false;
    this.saveT = 0;
    this.lastSpoken = { id: 0, at: -99 };

    // --- settings
    const S = save.settings;
    if (!S.lang) S.lang = detectLang();
    setLang(S.lang);

    // --- renderer
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer = r;
    this.qualityLock = this.params.has('q');
    this.fast = Math.max(1, Math.min(20, Number(this.params.get('fast')) || 1));
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.pixelRatio);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.frameAcc = 0; this.frameN = 0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
    this.world = new World(this.scene, this.camera);
    this.fx = new Fx(this.scene, this.camera);
    this.audio = new AudioSys();
    this.audio.setEnabled(S.sound !== false);
    this.audio.setMusic(S.music !== false);
    this.speech = new Speech();
    this.speech.lang = S.lang;
    this.speech.enabled = S.voice !== false;
    this.items = new Items(this);
    this.icons = new Icons();
    this.rewards = new RewardScene(this);
    this.mic = new Mic(() => this.callAll(true));
    this.raycaster = new THREE.Raycaster();

    // selection ring (shared, follows the selected dinosaur)
    const ringGeo = new THREE.RingGeometry(0.42, 0.5, 40); ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.ring.renderOrder = 4;
    this.ringT = 0;

    // --- park
    if (!THEMES[save.theme]) save.theme = 'valley';
    this.world.setTheme(save.theme);
    this.hud = new Hud(hudRoot, this);
    this.resize();
    this.night = !!save.night;
    this.world.setNight(this.night, true);
    this.audio.setMode(this.night ? 'night' : 'day');
    this._catchUp();
    this.decor = new Decor(this);
    for (const d of save.dinos) if (d.in !== false) this._spawn(d);
    this.decor.sync(save.decor.filter((id) => this.decorOwned.includes(id)));
    if (this.night) for (const a of this.actors) { a.setState('sleep'); a.zT = rand(0.5, 3); }
    this.hud.setNight(this.night);
    this.hud.refresh();
    this._updateMeter();

    this._bindInput();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.persist(); this.audio.suspend(); this.speech.stop(); } else { if (this.started) this.audio.resume(); this.last = performance.now(); }
    });
    window.addEventListener('pagehide', () => this.persist());

    this.last = performance.now();
    r.setAnimationLoop((now) => this.frame(now));
  }

  // ------------------------------------------------------------- basics
  /** Picture for thought bubbles and buttons, by name. */
  icon(name) { return this.icons.get(name); }

  /** Run fn after `sec` seconds of game time. */
  after(sec, fn) { this.timers.push({ t: sec, fn }); }

  persistSoon() { this.dirty = true; }
  persist() { this.dirty = false; this.saveT = 0; storeSave(this.save); }

  /** Dinos get a bit hungry and lonely while the game was closed – never more than that. */
  _catchUp() {
    const away = Math.max(0, Date.now() - (this.save.t || Date.now())) / 3600000; // hours
    const k = Math.min(0.45, away * 0.08);
    for (const d of this.save.dinos) for (const n of ['food', 'fun', 'love']) d.needs[n] = Math.max(0.25, d.needs[n] - k);
  }

  setMode(mode) {
    this.mode = mode;
    this.hud.setMode(mode);
    if (mode !== 'play') this.pointers.clear();
  }

  /** Called once from the first tap on the start screen (unlocks sound). */
  start() {
    if (this.started) return;
    this.started = true;
    this.audio.unlock();
    this.speech.prime();
    // browsers differ in which event may start sound: keep nudging the audio context awake
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => { this.audio.unlock(); this.speech.prime(); }, { passive: true });
    window.addEventListener('pointerdown', () => { this.idle = 0; }, { passive: true, capture: true });
    // ask the browser not to throw the save away when storage gets tight (the origin is shared with a whole website)
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not supported */ }
    this.setMode('play');
    if (this.save.settings.mic) this.mic.start(this.audio.ctx).then((ok) => { if (!ok) { this.save.settings.mic = false; } this.hud.setMic(ok); });
    if (!this.save.dinos.length) this.after(0.5, () => this.rewards.startEgg(this._eggChoices()));
    else {
      for (const a of this.actors) if (!a.asleep) a.call();
      this.after(2.5, () => this._checkMeter());
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.world.resize(w, h, this.hud?.bottomInset ?? 0);
    this.decor?.layout();
    if (this.dressing) this._dressCamera();
  }

  // ------------------------------------------------------------ dinosaurs
  _spawn(data, pos = null) {
    const a = new Actor(this, data);
    this.actors.push(a);
    this._herdChanged();
    a.pos.copy(pos ?? this.world.randomPoint(Math.random, 1.2));
    a._place();
    return a;
  }

  /** Tell the world how much room the family needs (the paddock grows with it). */
  _herdChanged() {
    let area = 7, tall = 1;
    for (const a of this.actors) {
      const s = a.model.scale, L = a.model.dims.length * s;
      area += 3.4 * L * L;
      tall = Math.max(tall, a.model.dims.height * s);
    }
    this.world.setHerd(area, tall);
    this.decor?.layout();
  }

  /** A brand-new baby: creates the save record and the actor. */
  addDino(sp, seed, pos) {
    const data = { id: this.save.nextId++, sp, seed, xp: 0, in: true, outfit: { hat: null, eyes: null, neck: null }, needs: { food: 0.3, fun: 0.6, love: 0.8 } };
    this.save.dinos.push(data);
    const a = this._spawn(data, pos);
    a.bubbleT = 5;
    this.persist();
    return a;
  }

  _eggChoices() {
    const left = SPECIES_IDS.filter((s) => !this.save.dinos.some((d) => d.sp === s));
    const out = [];
    while (out.length < 3 && left.length) out.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    return out;
  }

  /** Show (and say) who this is. */
  announce(actor, isNew = false) {
    const d = dinoText(actor.data.sp);
    this.hud.showBanner(actor, d.name, '');
    this.lastSpoken = { id: actor.id, at: this.time };
    this.speech.say(isNew ? t('new_dino', { name: d.say }) : d.say);
  }

  /** Say the name and a fact; the banner shows the same text for whoever reads along. */
  speakFact(actor) {
    const d = dinoText(actor.data.sp);
    actor.factI = (actor.factI ?? -1) + 1;
    const fact = d.facts[actor.factI % Math.max(1, d.facts.length)] ?? '';
    this.hud.showBanner(actor, d.name, fact);
    this.speech.say(`${d.say}. ${fact}`);
    if (!actor.busy) actor.play('roar');
  }

  select(actor, speak = true) {
    if (this.selected && this.selected !== actor) this.selected.ring = null;
    this.selected = actor;
    if (!actor) { this.ring.material.opacity = 0; this.scene.remove(this.ring); return; }
    actor.ring = this.ring;
    this.scene.add(this.ring);
    this.ringT = 6;
    const d = dinoText(actor.data.sp);
    this.hud.showBanner(actor, d.name, '');
    if (speak && (this.lastSpoken.id !== actor.id || this.time - this.lastSpoken.at > 8)) {
      this.lastSpoken = { id: actor.id, at: this.time };
      this.speech.say(d.say);
    }
  }

  actorById(id) { return this.actors.find((a) => a.id === id) ?? null; }

  // --------------------------------------------------------------- rewards
  get starsNeeded() { return STAR_STEPS[Math.min(this.save.rewards, STAR_STEPS.length - 1)]; }

  /** Called by actors when the child did something kind for them. */
  reward(actor, kind, xp = 1) {
    const D = actor.data;
    D.xp = (D.xp ?? 0) + xp;
    const st = stageForXp(D.xp);
    if (st > actor.stage && !actor.growing) {
      actor.growing = true;
      this.after(1.4, () => this._grow(actor));
    }
    this.save.stars++;
    const p = actor.bubbleAnchor().project(this.camera);
    this.hud.flyStar((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, () => { this.audio.sfx('star'); this._updateMeter(); this._checkMeter(); });
    this.persistSoon();
    void kind;
  }

  _grow(actor) {
    if (actor.removed) return;
    if (actor.frozen || this.rewards.active || actor.state === 'eat') { this.after(1, () => this._grow(actor)); return; }
    actor.growing = false;
    const st = stageForXp(actor.data.xp);
    if (st <= actor.stage) return;
    actor.stop(); actor.setState('idle'); actor.idleFor = 3;
    actor.faceCamera();
    actor.growTo(st);
    this._herdChanged();
    this.world.shake = 0.6;
    this.fx.confetti(actor.bubbleAnchor(), 24);
    // a proud close-up of the grown dinosaur
    if (this.mode === 'play') {
      this._closeUp(actor);
      this.after(3.4, () => { if (this.mode === 'play' && !this.rewards.active) this.world.focus(null); });
    }
    this.icons.forget(`dino:${actor.data.sp}:`);
    this.select(actor, false);
    this.announce(actor);
    this.hud.refresh();
    this.persist();
  }

  _updateMeter() {
    this.hud.setMeter(Math.min(1, this.save.stars / this.starsNeeded), this.present?.kind ?? null);
  }

  _nextRewardKind() {
    const eggs = SPECIES_IDS.filter((s) => !this.save.dinos.some((d) => d.sp === s));
    const gifts = UNLOCK_ORDER.filter((u) => !this.save.unlocked.includes(u));
    const wantEgg = this.save.rewards % 2 === 0;
    if (eggs.length && (wantEgg || !gifts.length)) return 'egg';
    if (gifts.length) return 'gift';
    return 'party';
  }

  /** Meter full? Drop a present into the park. */
  _checkMeter() {
    if (!this.started || this.present || this.rewards.active || this.mode !== 'play') return;
    if (this.save.stars < this.starsNeeded) return;
    const kind = this._nextRewardKind();
    const prop = kind === 'egg' ? makeEgg(null, 5) : makeGift();
    const pos = this.world.clamp(new V3(rand(-0.3, 0.3) * this.world.bounds.rx, 0, this.world.bounds.rz * 0.5), 1);
    prop.y = 8; prop.landed = false;
    prop.group.position.copy(pos);
    this.scene.add(prop.group);
    this.present = { kind, prop, pos, t: 0, sparkT: 1 };
    this.obstacles.push({ pos, radius: 0.55, present: true });
    this.audio.sfx(kind === 'egg' ? 'egg' : 'gift');
    for (const a of this.actors) if (!a.busy) { a.lookTarget = pos; a.lookTime = 4; }
    this._updateMeter();
  }

  /** The child tapped the present (or the full star meter). */
  openPresent() {
    const P = this.present;
    if (!P || !P.prop.landed || this.rewards.active || this.mode !== 'play') return;
    this.hud.closeTray();
    this._tip('present');
    this.scene.remove(P.prop.group);
    P.prop.dispose?.();
    this.present = null;
    this.obstacles = this.obstacles.filter((o) => !o.present);
    this.fx.puff(P.pos.clone().setY(0.5), 8);
    this.save.stars = Math.max(0, this.save.stars - this.starsNeeded);
    this.save.rewards++;
    this.persist();
    this._updateMeter();
    if (P.kind === 'egg') {
      const choices = this._eggChoices();
      if (choices.length) { this.rewards.startEgg(choices); return; }
    }
    this.rewards.startGift(UNLOCK_ORDER.find((u) => !this.save.unlocked.includes(u)) ?? null);
  }

  rewardDone() {
    this.setMode('play');
    this.hud.refresh();
    this.persist();
    this._updateMeter();
    this.after(3, () => this._checkMeter());
  }

  /** A gift box was opened: hand out what was inside. */
  applyUnlock(id) {
    if (!id) { this.party(); return; }
    if (!this.save.unlocked.includes(id)) this.save.unlocked.push(id);
    if (OUTFITS[id]) {
      const awake = this.actors.filter((a) => !a.asleep);
      const a = this.selected && !this.selected.asleep && !this.selected.removed ? this.selected : pick(awake.length ? awake : this.actors);
      if (a) {
        a.data.outfit[OUTFITS[id].slot] = id;
        applyOutfit(a.model, a.data.outfit);
        this.fx.sparkle(a.bubbleAnchor(), 10, 0.6);
        this.audio.sfx('dress');
        a.stop(); a.setState('idle'); a.idleFor = 3; a.faceCamera(); a.play('cheer', true); a.play('spin');
        this.select(a, false);
      }
    } else if (THEMES[id]) {
      this.setTheme(id);
      for (const a of this.actors) if (!a.asleep) { a.faceCamera(); a.play('cheer'); }
    } else if (DECOR_IDS.includes(id)) {
      if (!this.decor.has(id)) { this.decor.toggle(id); this.save.decor = [...this.decor.items.keys()]; }
      for (const a of this.actors) if (!a.asleep && !a.busy) a.play('cheer');
    }
    this.persist();
  }

  party() {
    this.audio.dance(4.2);
    this.fx.confetti(new V3(0, 3, 0), 60);
    for (const a of this.actors) {
      if (a.asleep || a.frozen || a.state === 'eat') continue;
      a.stop(); a.setState('idle'); a.idleFor = 4.8; a.faceCamera();
      a.play('dance', true);
      a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.3);
      a.reward('play', 1, 7);
    }
  }

  // ----------------------------------------------------------- HUD actions
  get outfitsOwned() { return Object.keys(OUTFITS).filter((id) => STARTER_OUTFITS.includes(id) || this.save.unlocked.includes(id)); }
  get themesOwned() { return Object.keys(THEMES).filter((id) => id === 'valley' || this.save.unlocked.includes(id)); }
  get decorOwned() { return DECOR_IDS.filter((id) => STARTER_DECOR.includes(id) || this.save.unlocked.includes(id)); }

  /** Place tray: a picture of a place switches the scenery, a decoration is put in / taken out. */
  usePlace(id) {
    if (THEMES[id]) { this.setTheme(id); return; }
    if (!DECOR_IDS.includes(id) || this.mode !== 'play') return;
    this.decor.toggle(id);
    this.save.decor = [...this.decor.items.keys()];
    this.hud.refreshTray();
    this.persistSoon();
  }

  /** Tray item tapped (pos = null) or dropped at a screen position. */
  useItem(id, clientX = null, clientY = null) {
    if (this.mode !== 'play') return;
    let pos = null;
    if (clientX != null) pos = this._ground(this._ray(clientX, clientY));
    if (FOOD_IDS.includes(id)) {
      // by default drop it near a dinosaur that likes it, so something happens right away
      if (!pos) {
        const fans = this.actors.filter((a) => !a.asleep && a.spec.likes.includes(id));
        const near = fans.length ? pick(fans) : pick(this.actors.filter((a) => !a.asleep));
        if (near) pos = new V3(near.pos.x + rand(-1.6, 1.6), 0, near.pos.z + rand(0.6, 1.8));
      }
      this.items.spawnFood(id, pos);
      this.audio.sfx('whoosh');
      this._tip('food');
    } else if (id === 'ball') {
      this.items.spawnBall(pos);
      this.audio.sfx('whoosh');
    } else if (id === 'bubbles') {
      this.items.spawnBubbles(pos, 9);
      this.audio.sfx('pop', { gain: 0.6 });
    } else if (id === 'music') {
      this.party();
    }
    if (!FOOD_IDS.includes(id)) this._tip('toys');
  }

  setTheme(id) {
    if (!THEMES[id] || id === this.world.themeId) return;
    this.hud.flash();
    this.audio.sfx('whoosh');
    this.world.setTheme(id);
    this.save.theme = id;
    this.hud.refresh();
    this.persistSoon();
  }

  setNight(on) {
    if (on === this.night) return;
    this.night = on;
    this.save.night = on;
    this.world.setNight(on);
    this.audio.setMode(on ? 'night' : 'day');
    this.audio.sfx(on ? 'night' : 'morning');
    this.hud.setNight(on);
    this.hud.closeTray();
    if (on) {
      this.items.clear();
      for (const a of this.actors) this.after(rand(0.3, 2.6), () => { if (this.night && !a.removed) a.sleep(); });
    }
    this.persistSoon();
  }

  /** Whistle (button) or a shout into the microphone: everybody comes running. */
  callAll(fromMic = false) {
    if (this.mode !== 'play' || !this.started) return;
    if (!fromMic) this.audio.sfx('whistle');
    this.hud.pulseCall();
    for (const a of this.actors) a.call();
  }

  async setMic(on) {
    this.save.settings.mic = false;
    if (on) {
      this.audio.unlock();
      const ok = await this.mic.start(this.audio.ctx);
      this.save.settings.mic = ok;
    } else this.mic.stop();
    this.hud.setMic(this.save.settings.mic);
    this.persist();
    return this.save.settings.mic;
  }

  applySettings() {
    const S = this.save.settings;
    setLang(S.lang);
    this.speech.lang = S.lang;
    this.speech.enabled = S.voice !== false;
    this.audio.setEnabled(S.sound !== false);
    this.audio.setMusic(S.music !== false);
    this.persist();
  }

  /** Thought bubble appeared: wiggle the button that helps (and point at it the first few times). */
  hint(need) {
    const cat = need === 'food' ? 'food' : need === 'fun' ? 'toys' : null;
    if (!cat || this.mode !== 'play') return;
    this.hud.nudge(cat);
    if ((this.save.tips[cat] ?? 0) < 3) this.hud.pointAtCat(cat);
  }

  _tip(key) { this.save.tips[key] = (this.save.tips[key] ?? 0) + 1; }

  // -------------------------------------------------------------- dress-up
  openDress() {
    const awake = this.actors.filter((a) => !a.asleep);
    if (!awake.length) return false;
    const a = this.selected && awake.includes(this.selected) ? this.selected : awake.reduce((b, c) => (c.pos.z > b.pos.z ? c : b));
    this.setMode('dress');
    this._dressTarget(a);
    return true;
  }

  _dressTarget(a) {
    if (this.dressing && this.dressing !== a) this.dressing.frozen = false;
    this.dressing = a;
    a.stop(); a.setState('idle'); a.idleFor = 1.5;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    a.frozen = true;
    this.select(a, true);
    this.ringT = 1e9;
    this._dressCamera();
    a.lookTarget = this.camera.position; a.lookTime = 1e9;
    this.hud.refreshDress();
  }

  _dressCamera() { if (this.dressing) this._closeUp(this.dressing, 0.55); }

  /** Move the camera in on one dinosaur (dress-up, growing up). turn = how far it turns its side to us. */
  _closeUp(a, turn = 0.7) {
    const s = a.model.scale, h = a.model.dims.height * s, L = a.model.dims.length * s;
    const cam = this.camera;
    const vf = Math.tan((cam.fov * Math.PI) / 360), hf = vf * cam.aspect;
    const d = Math.max((L * 0.62) / hf, (h * 1.25) / vf, 2.6);
    const look = new V3(a.pos.x, h * 0.28, a.pos.z);
    const pos = new V3(a.pos.x + d * 0.12, look.y + d * 0.26, a.pos.z + d);
    this.world.focus(pos, look);
    a.faceTo = Math.atan2(pos.x - a.pos.x, pos.z - a.pos.z) + turn;
  }

  dressNext(dir) {
    const awake = this.actors.filter((a) => !a.asleep);
    if (awake.length < 2) return;
    const i = awake.indexOf(this.dressing);
    this._dressTarget(awake[(i + dir + awake.length) % awake.length]);
    this.audio.sfx('whoosh');
  }

  /** Put on / take off an outfit piece ('none' clears everything). */
  wear(id) {
    const a = this.dressing;
    if (!a) return;
    const o = a.data.outfit;
    if (id === 'none') { o.hat = o.eyes = o.neck = null; } else {
      const slot = OUTFITS[id]?.slot;
      if (!slot) return;
      o[slot] = o[slot] === id ? null : id;
    }
    applyOutfit(a.model, o);
    const p = a.bubbleAnchor();
    this.fx.sparkle(p, 8, 0.5); this.fx.puff(p, 4, 0xffffff, 0.5);
    this.audio.sfx('dress');
    a.play(pick(['giggle', 'cheer', 'hop', 'spin']), true);
    if (id !== 'none') a.reward('dress', 1, 12);
    this.hud.refreshDress();
    this.persistSoon();
  }

  closeDress() {
    if (this.dressing) { this.dressing.frozen = false; this.dressing.lookTime = 1; this.dressing = null; }
    this.ringT = 3;
    this.world.focus(null);
    if (this.mode === 'dress') this.setMode('play');
  }

  // ----------------------------------------------------------------- input
  _ray(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    _ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(_ndc, this.camera);
    return this.raycaster.ray;
  }

  _ground(ray) {
    if (ray.direction.y > -0.02) return null;
    const tt = -ray.origin.y / ray.direction.y;
    const p = ray.origin.clone().addScaledVector(ray.direction, tt);
    return this.world.clamp(p, 0.4);
  }

  _pickActor(ray) {
    let best = null, bt = Infinity;
    for (const a of this.actors) {
      for (const s of a.model.hitSpheres()) {
        _v.set(s.x, s.y, s.z).sub(ray.origin);
        const tt = _v.dot(ray.direction);
        if (tt < 0) continue;
        const d2 = _v.lengthSq() - tt * tt, r = s.r * 1.15 + 0.12;
        if (d2 < r * r && tt < bt) { bt = tt; best = a; }
      }
    }
    return best;
  }

  _bindInput() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this._down(e); });
    el.addEventListener('pointermove', (e) => {
      const P = this.pointers.get(e.pointerId);
      if (!P) return;
      P.moved += Math.hypot(e.clientX - P.x, e.clientY - P.y);
      P.x = e.clientX; P.y = e.clientY;
    });
    const up = (e) => this._up(e);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _down(e) {
    if (!this.started) return;
    this.audio.unlock();
    const ray = this._ray(e.clientX, e.clientY);
    if (this.rewards.active) { this.rewards.pointer(ray); return; }
    if (this.mode === 'intro') return;
    const P = { x: e.clientX, y: e.clientY, t: 0, moved: 0, kind: null, actor: null, petted: false, rippleT: 0 };
    this.pointers.set(e.pointerId, P);

    if (this.mode === 'play') {
      const it = this.items.pick(ray);
      if (it) {
        P.kind = 'item';
        if (it.kind === 'bubble') it.item.pop();
        else {
          const dx = ray.direction.x + rand(-0.35, 0.35), dz = ray.direction.z;
          const n = Math.hypot(dx, dz) || 1;
          it.item.kick(dx / n, dz / n, rand(4, 6), rand(4, 5.5));
          this.audio.sfx('boing');
        }
        return;
      }
      if (this.present && ray.distanceSqToPoint(_v.copy(this.present.pos).setY(0.5)) < 0.9 * 0.9) { this.openPresent(); return; }
    }
    const a = this._pickActor(ray);
    if (a) { P.kind = 'dino'; P.actor = a; return; }
    if (this.mode !== 'play') return;
    const dc = this.decor.pick(ray);
    if (dc) { P.kind = 'decor'; this.decor.poke(dc); return; }
    const g = this._ground(ray);
    if (g) {
      P.kind = 'ground'; P.point = g;
      this.fx.ripple(g);
      this.audio.sfx('tap');
      // the closest dinosaur that has nothing better to do comes to look
      let best = null, bd = 1e9;
      for (const o of this.actors) { if (o.busy || o.asleep) continue; const d = o.distTo(g); if (d < bd) { bd = d; best = o; } }
      if (best) {
        best.lookTarget = g; best.lookTime = 2;
        best.goTo(g, { arrive: best.radius + 0.2, then: () => { best.faceCamera(); best.play('peek'); best.setState('idle'); best.idleFor = 1.8; } });
      }
    }
  }

  _up(e) {
    const P = this.pointers.get(e.pointerId);
    if (!P) return;
    this.pointers.delete(e.pointerId);
    if (P.kind !== 'dino' || !P.actor || P.actor.removed) return;
    const a = P.actor;
    if (this.mode === 'dress') {
      if (a === this.dressing) { if (!a.emote) a.play('giggle', true); } else if (!a.asleep) { this._dressTarget(a); this.audio.sfx('pop'); }
      return;
    }
    if (!P.petted) { a.tap(); this.audio.sfx('pop', { gain: 0.5 }); }
    this.select(a, true);
  }

  _pointers(dt) {
    for (const P of this.pointers.values()) {
      P.t += dt;
      if (P.kind === 'dino' && this.mode === 'play') {
        if (P.moved > 22 || P.t > 0.32) {
          const a = this._pickActor(this._ray(P.x, P.y));
          if (a && a !== P.actor) P.actor = a; // slid over to a friend
          if (a) { a.pet(dt); P.petted = true; }
        }
      } else if (P.kind === 'ground' && P.t > 0.25) {
        const g = this._ground(this._ray(P.x, P.y));
        if (!g) continue;
        P.point = g;
        P.rippleT -= dt;
        if (P.rippleT < 0) { P.rippleT = 0.45; this.fx.ripple(g, 0xffffff, 1.2); }
        for (const a of this.actors) a.follow(g);
      }
    }
  }

  // ------------------------------------------------------------------ loop
  frame(now) {
    const raw = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    const dt = Math.min(0.05, raw);
    // ?fast=N runs N simulation steps per drawn frame (for slow headless test machines)
    for (let i = 0; i < this.fast; i++) this.step(dt);
    this.renderer.render(this.scene, this.camera);

    // adaptive quality: keep it smooth on older tablets
    if (!this.qualityLock && this.started && !document.hidden) {
      this.frameAcc += raw; this.frameN++;
      if (this.frameN >= 120) {
        const avg = this.frameAcc / this.frameN;
        this.frameAcc = 0; this.frameN = 0;
        if (avg > 1 / 40) this._lowerQuality();
      }
    }
  }

  /** Advance the simulation by dt seconds. */
  step(dt) {
    this.time += dt;

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }

    this._pointers(dt);
    this.mic.update(dt, performance.now() < (this.audio.loudUntil ?? 0));
    this.hud.setMicLevel(this.mic.active ? this.mic.level : 0);
    for (const a of this.actors) a.update(dt);
    this.items.update(dt);
    this.decor.update(dt, this.time);
    this.rewards.update(dt);
    if (this.present) {
      const P = this.present;
      P.t += dt;
      const was = P.prop.landed;
      animateProp(P.prop, dt, this.time);
      if (!was && P.prop.landed) { this.audio.sfx('plop'); this.fx.puff(P.pos.clone().setY(0.1), 6); this.fx.stars(P.pos.clone().setY(1), 6); P.prop.wob = 1; }
      P.sparkT -= dt;
      if (P.sparkT < 0 && P.prop.landed) {
        P.sparkT = 2.2; P.prop.wob = 0.9;
        this.fx.sparkle(P.pos.clone().setY(0.8), 4, 0.45); this.fx.ripple(P.pos, 0xfff2a8, 2.4);
        if ((this.save.tips.present ?? 0) < 2 && this.mode === 'play') { // "tap me!"
          const p = _v.copy(P.pos).setY(1.2).project(this.camera);
          this.hud.pointAt((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, 1.8);
        }
      }
    }
    this.world.update(dt);
    this.fx.update(dt);

    // selection ring fades out after a while
    this.ringT -= dt;
    const ro = this.selected && !this.selected.removed ? Math.min(0.85, Math.max(0, this.ringT)) : 0;
    this.ring.material.opacity += (ro - this.ring.material.opacity) * Math.min(1, dt * 8);
    this.ring.visible = this.ring.material.opacity > 0.01;
    this.hud.update(dt);
    // a forgotten dress-up close-up goes back to the park by itself (no dead ends)
    this.idle = (this.idle ?? 0) + dt;
    if (this.mode === 'dress' && this.idle > 45) { if (this.hud.open === 'dress') this.hud.closeTray(); else this.closeDress(); }

    // autosave
    this.saveT += dt;
    if ((this.dirty && this.saveT > 2) || this.saveT > 20) this.persist();
  }

  _lowerQuality() {
    if (this.pixelRatio > 1.01) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    } else if (this.world.sun.castShadow) {
      this.world.sun.castShadow = false;
    } else if (this.pixelRatio > 0.76) {
      this.pixelRatio = 0.75;
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
  }
}

const _v = new V3();
const _ndc = new THREE.Vector2();

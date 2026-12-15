// HUD: the picture buttons around the park. Nothing here needs reading:
// every control is a big picture, every press answers immediately, and
// anything a grown-up should decide sits behind a press-and-hold gate.
import { svgIcon } from './icons.js';
import { FOOD_IDS } from '../world/items.js';
import { OUTFITS } from '../dino/outfits.js';
import { CARE_ITEMS } from '../dino/care.js';
import { SPECIES, SPECIES_IDS } from '../dino/species.js';
import { stageForXp } from '../dino/growth.js';
import { t, dinoText, LANGS } from '../engine/i18n.js';
import { transferLink, sanitize, migrate, decodeSave, clearSave, storeSave, OPEN_KEYS } from '../engine/save.js';
import { qrcode } from '../../vendor/qrcode.mjs';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const pop = (node) => { node.classList.remove('pop'); void node.offsetWidth; node.classList.add('pop'); };

/** Fire on finger-down (toddlers hold and smear; "click" is too fussy). */
function onPress(node, fn) {
  let last = 0;
  const go = (e) => { const now = performance.now(); if (now - last < 250) return; last = now; pop(node); fn(e); };
  node.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); go(e); });
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
}

function copyCanvas(src, cls = '') {
  const c = el('canvas', cls);
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}


export class Hud {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.open = null; // which tray is open
    this.bannerT = 0;
    this.bannerActor = null;
    this.micLevel = 0;
    root.innerHTML = '';
    root.dataset.mode = 'intro';

    // ---------------------------------------------------------------- top
    this.top = el('div', 'top');
    this.meter = el('button', 'meter');
    this.meter.innerHTML = `<span class="ring"></span><span class="face">${svgIcon('star')}</span>`;
    onPress(this.meter, () => { if (game.present) game.openPresent(); else game.audio.sfx('star', { gain: 0.5 }); });

    this.banner = el('button', 'banner hidden');
    this.bannerPic = el('span', 'pic');
    this.bannerText = el('span', 'text');
    this.bannerName = el('b');
    this.bannerFact = el('i');
    this.bannerText.append(this.bannerName, this.bannerFact);
    this.banner.append(this.bannerPic, this.bannerText, el('span', 'spk', svgIcon('speaker')));
    onPress(this.banner, () => { const a = this.bannerActor; if (a && !a.removed) { game.speakFact(a); } else if (!a && this.bannerSay) game.speech.say(this.bannerSay); });

    this.albumBtn = el('button', 'round small album', svgIcon('paw'));
    onPress(this.albumBtn, () => this.openAlbum());
    // binoculars: the view narrows to a pair of field glasses (scenes/lookout.js)
    this.lookBtn = el('button', 'round small look', svgIcon('binoculars'));
    onPress(this.lookBtn, () => game.toggleLook());
    this.lookExit = el('button', 'round cat lookx', svgIcon('binoculars'));
    onPress(this.lookExit, () => game.closeLook());
    this.glass = el('div', 'glass');
    this.glass.innerHTML = '<svg width="100%" height="100%"><defs><mask id="glassmask"><rect width="100%" height="100%" fill="#fff"/><circle class="h1" fill="#000"/><circle class="h2" fill="#000"/></mask></defs>'
      + '<rect width="100%" height="100%" fill="#0d1018" mask="url(#glassmask)"/><circle class="aim" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="3"/></svg>';
    this.gearBtn = el('button', 'round tiny gear', `<span class="hold"></span>${svgIcon('gear')}`);
    this._bindGear();
    const right = el('div', 'right');
    right.append(this.lookBtn, this.albumBtn, this.gearBtn);
    this.top.append(this.meter, this.banner, right);

    // ------------------------------------------------------------- bottom
    this.tray = el('div', 'tray hidden');
    this.bar = el('div', 'bar');
    this.cats = {};
    for (const id of ['food', 'toys', 'dress', 'place', 'visit', 'sleep', 'call']) {
      const b = el('button', `round cat ${id}`);
      this.cats[id] = b;
      this.bar.append(b);
      onPress(b, () => this._cat(id));
    }
    this.cats.call.innerHTML = `<span class="lvl"></span>${svgIcon('call')}`;

    this.layer = el('div', 'layer');
    this.flashEl = el('div', 'flash');
    this.overlay = el('div', 'overlay hidden');
    // a tap on the dimmed park around a sheet closes it (small hands miss the X)
    this.overlay.addEventListener('pointerdown', (e) => { this.albumIdle = 0; if (e.target === this.overlay) this.closeOverlay(); });
    this.tip = el('div', 'tip hidden');
    // the toy box: appears while a decoration is being carried; let go over it to tidy the thing away
    this.box = el('div', 'toybox', svgIcon('box'));
    this.bar.append(this.tray); // an open tray unfolds inside the bar, next to its button
    root.append(this.glass, this.top, this.bar, this.lookExit, this.layer, this.flashEl, this.box, this.overlay, this.tip);
    this._labels();
  }

  _labels() {
    const L = { food: 'a_food', toys: 'a_toys', dress: 'a_dress', place: 'a_place', visit: 'a_visit', call: 'a_call' };
    for (const [k, v] of Object.entries(L)) this.cats[k].setAttribute('aria-label', t(v));
    this.cats.sleep.setAttribute('aria-label', t(this.game.night ? 'a_wake' : 'a_sleep'));
    this.albumBtn.setAttribute('aria-label', t('a_album'));
    this.lookBtn.setAttribute('aria-label', t('a_look'));
    this.lookExit.setAttribute('aria-label', t('a_look'));
    this.gearBtn.setAttribute('aria-label', t('parents'));
    this.meter.setAttribute('aria-label', t('a_stars'));
  }

  /** Height (px) the bottom controls cover, so the camera keeps the park above them. */
  get bottomInset() { return (this.cats.food.getBoundingClientRect().height || 88) + 24; }

  setMode(mode) {
    this.root.dataset.mode = mode;
    if (mode === 'look') this.layoutGlass();
    if (mode !== 'dress' && this.open === 'dress') this._closeTrayDom();
    if (mode !== 'visit' && this.open === 'visit') this._closeTrayDom();
    if (mode === 'reward') this.closeTray();
  }

  setNight(on) {
    this.root.dataset.night = on ? '1' : '0';
    this.cats.sleep.innerHTML = svgIcon(on ? 'sun' : 'moon');
    this._labels();
  }

  // ------------------------------------------------------------- pictures
  /** Rebuild every picture that depends on the save (after unlocks, growth, language…). */
  refresh() {
    const G = this.game, I = G.icons;
    const food = el('canvas'); food.width = food.height = 192;
    const g = food.getContext('2d');
    g.drawImage(I.item('fern'), 0, 4, 124, 124);
    g.drawImage(I.item('meat'), 62, 62, 130, 130);
    this._setPic(this.cats.food, food);
    this._setPic(this.cats.toys, I.item('ball'));
    this._setPic(this.cats.dress, I.outfit('party'));
    this._setPic(this.cats.place, I.theme(G.world.themeId ?? 'valley'));
    this.cats.sleep.innerHTML = svgIcon(G.night ? 'sun' : 'moon');
    this.refreshOpen();
    this._labels();
    if (this.open) this._fillTray(this.open);
    if (this.albumOpen) this._fillAlbum();
  }

  /** The button that belongs to a key of the release schedule (save.js OPEN_KEYS). */
  _openBtn(key) { return key === 'look' ? this.lookBtn : key === 'album' ? this.albumBtn : this.cats[key === 'night' ? 'sleep' : key]; }

  /** Only the buttons that have arrived are there: the bar grows with the child. */
  refreshOpen() {
    const G = this.game;
    for (const key of OPEN_KEYS) if (key !== 'visit') this._openBtn(key).hidden = !G.opened(key);
    this.refreshVisit();
  }

  /** A button has just been earned: it pops in with a glow and beckons until it has been pressed once. */
  arrive(key) {
    this.refreshOpen();
    const b = this._openBtn(key);
    if (!b || b.hidden) return;
    b.classList.remove('arrive'); void b.offsetWidth; b.classList.add('arrive', 'fresh');
    const calm = () => b.classList.remove('fresh');
    b.addEventListener('pointerdown', calm, { once: true });
    setTimeout(calm, 30000);
    // (the close-up arrives with "stroke me": there the hand shows the dinosaur, not the button)
    if (b.parentNode === this.bar && !this.open && key !== 'visit') { const r = b.getBoundingClientRect(); this.pointAt(r.left + r.width / 2, r.top, 2.6); }
  }

  /** The visit button shows the face of the dinosaur it goes to (the one touched last). */
  refreshVisit() {
    const G = this.game, b = this.cats.visit;
    const a = G.visit?.actor ?? G.visitCandidate?.();
    b.hidden = !G.actors.length || !G.opened('visit');
    if (!a) return;
    const need = a.needsCare; // somebody with an ouch: the button shows what helps, and beckons
    b.classList.toggle('want', !!need && !G.visit?.actor);
    if (this.open === 'visit' && (this.tray.dataset.need ?? '') !== (G.visit?.actor?.needsCare ?? '')) this.refreshTray(); // food ⇄ the doctor's things
    const key = `${a.id}:${a.stage}:${need ?? ''}`;
    if (b.dataset.who === key) return;
    b.dataset.who = key;
    const src = G.icons.dino(a.data.sp, a.data.seed, a.stage);
    const cv = el('canvas'); cv.width = cv.height = 192;
    const g = cv.getContext('2d');
    g.drawImage(src, -10, -4, 212, 212);
    if (need) g.drawImage(G.icons.item(need), 96, 88, 100, 100); else g.drawImage(G.icons.symbol('heart'), 112, 104, 84, 84);
    this._setPic(b, cv);
  }

  /** The two round windows of the binoculars (one big one on an upright phone), sized to the screen. */
  layoutGlass() {
    const w = this.root.clientWidth || window.innerWidth, h = this.root.clientHeight || window.innerHeight;
    const svg = this.glass.firstChild;
    const two = w / h > 1.15;
    const r = two ? Math.min(h * 0.44, w * 0.29) : Math.min(w * 0.47, h * 0.36);
    const cy = h * (two ? 0.46 : 0.44), off = two ? r * 0.66 : 0;
    const set = (sel, cx, rr) => { const c = svg.querySelector(sel); c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', rr); };
    set('.h1', w / 2 - off, r); set('.h2', w / 2 + off, r);
    set('.aim', w / 2, Math.max(16, r * 0.16));
  }

  /** Something was found in the middle of the glass. */
  pingGlass() { const g = this.glass; g.classList.remove('ping'); void g.offsetWidth; g.classList.add('ping'); }

  /** Name banner for a far sight (no dinosaur picture: the binoculars themselves). */
  showSight(name, say = name) {
    this.bannerActor = null;
    this.bannerSay = say; // what the speaker button says again
    this.bannerName.textContent = name;
    this.bannerFact.textContent = '';
    this.banner.classList.remove('long');
    this.bannerPic.innerHTML = svgIcon('binoculars');
    this.banner.classList.add('sight');
    this.banner.classList.remove('hidden');
    this.bannerT = 6;
  }

  _setPic(btn, canvas) {
    btn.querySelector('canvas')?.remove();
    btn.prepend(copyCanvas(canvas));
  }

  // ---------------------------------------------------------------- trays
  _cat(id) {
    const G = this.game;
    if (id === 'sleep') { G.setNight(!G.night); return; }
    if (id === 'call') { G.callAll(false); return; }
    if (this.open === id) { this.closeTray(); return; }
    this.closeTray();
    if (id === 'dress' && !G.openDress()) return;
    if (id === 'visit' && !G.openVisit()) return;
    this.open = id;
    this.root.dataset.open = id;
    this.cats[id].classList.add('on');
    this._fillTray(id);
    this.tray.classList.remove('hidden', 'still');
    this.tray.scrollLeft = 0;
    G.audio.sfx('pop', { gain: 0.6 });
  }

  /** A food is in the child's hand: it hovers big above the tray until it is given to somebody (null: gone). */
  setHeld(id) {
    this.heldEl?.remove(); this.heldEl = null;
    if (id) { this.heldEl = copyCanvas(this.game.icons.item(id), 'heldfood'); this.layer.append(this.heldEl); }
    for (const b of this.tray.querySelectorAll('.item')) b.classList.toggle('on', !!id && b.dataset.id === id && this.open === 'food');
  }

  _closeTrayDom() {
    if (this.game.held) this.game._clearHeld();
    if (this.open) this.cats[this.open].classList.remove('on');
    this.open = null;
    delete this.root.dataset.open;
    this.tray.classList.add('hidden');
  }

  closeTray() {
    if (!this.open) return;
    const was = this.open;
    this._closeTrayDom();
    if (was === 'dress') this.game.closeDress();
    if (was === 'visit') this.game.closeVisit();
  }

  _fillTray(cat) {
    const G = this.game, I = G.icons;
    this.tray.innerHTML = '';
    this.tray.dataset.cat = cat;
    const add = (id, canvasOrSvg, { drag = false, on = false, cls = '' } = {}) => {
      const b = el('button', `item ${cls}`);
      b.dataset.id = id;
      if (typeof canvasOrSvg === 'string') b.innerHTML = canvasOrSvg; else b.append(copyCanvas(canvasOrSvg));
      b.classList.toggle('on', on);
      this._bindItem(b, id, drag);
      this.tray.append(b);
      return b;
    };
    if (cat === 'food') for (const f of FOOD_IDS) add(f, I.item(f), { drag: true });
    if (cat === 'toys') for (const id of G.toysOwned) add(id, id === 'bubbles' || id === 'music' ? I.symbol(id) : I.item(id), { drag: id !== 'music' });
    if (cat === 'place') {
      for (const id of G.themesOwned) add(id, I.theme(id), { on: id === G.world.themeId });
      for (const id of G.decorOwned) add(id, I.decor(id), { drag: true }); // tap: one more on the rim · drag: put it right there
    }
    if (cat === 'visit') { // hand-feeding: every food, straight to the mouth
      const many = G.actors.filter((a) => !a.asleep).length > 1;
      const need = G.visit.actor?.needsCare;
      this.tray.dataset.need = need ?? '';
      if (many) add('<', svgIcon('left'), { cls: 'arrow' });
      // somebody with an ouch gets the doctor's things instead (the one that helps beckons)
      if (need) for (const c of CARE_ITEMS) add(c, I.item(c), { cls: c === need ? 'care want' : 'care' });
      else for (const f of FOOD_IDS) add(f, I.item(f));
      if (many) add('>', svgIcon('right'), { cls: 'arrow' });
    }
    if (cat === 'dress') {
      const o = G.dressing?.data.outfit ?? {};
      const many = G.actors.filter((a) => !a.asleep).length > 1;
      if (many) add('<', svgIcon('left'), { cls: 'arrow' });
      add('none', svgIcon('none'), { cls: 'plain' });
      for (const id of G.outfitsOwned) add(id, I.outfit(id), { on: o[OUTFITS[id].slot] === id });
      if (many) add('>', svgIcon('right'), { cls: 'arrow' });
    }
  }

  /** Redraw the open tray in place (keeps the scroll position, no pop-in animation). */
  refreshTray() {
    if (!this.open) return;
    const x = this.tray.scrollLeft;
    this._fillTray(this.open);
    this.tray.classList.add('still');
    this.tray.scrollLeft = x;
  }

  refreshDress() { if (this.open === 'dress') this.refreshTray(); }

  _use(id) {
    const G = this.game;
    if (this.open === 'dress') {
      if (id === '<') G.dressNext(-1); else if (id === '>') G.dressNext(1); else G.wear(id);
    } else if (this.open === 'visit') {
      if (id === '<') G.visitNext(-1); else if (id === '>') G.visitNext(1); else if (CARE_ITEMS.includes(id)) G.visit.treat(id); else G.visit.feed(id);
    } else if (this.open === 'place') G.usePlace(id);
    else if (this.open === 'food') G.hold(id); // food is taken in the hand first: who gets it?
    else G.useItem(id);
  }

  /** Tap = use it; drag onto the park = put it exactly there. */
  _bindItem(btn, id, canDrag) {
    let st = null;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      st = { x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId };
      pop(btn);
    });
    btn.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (canDrag && !st.ghost && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 28) {
        const src = btn.querySelector('canvas');
        st.ghost = src ? copyCanvas(src, 'ghost') : null;
        if (st.ghost) this.layer.append(st.ghost);
      }
      if (st.ghost) st.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -70%)`;
    });
    const end = (e, cancelled) => {
      if (!st || e.pointerId !== st.id) return;
      const s = st; st = null;
      s.ghost?.remove();
      if (cancelled) return;
      const overPark = s.ghost && document.elementFromPoint(e.clientX, e.clientY) === this.game.canvas;
      if (overPark && this.open === 'place') this.game.usePlace(id, e.clientX, e.clientY);
      else if (overPark) this.game.useItem(id, e.clientX, e.clientY); else this._use(id);
    };
    btn.addEventListener('pointerup', (e) => end(e, false));
    btn.addEventListener('pointercancel', (e) => end(e, true));
    btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._use(id); } });
  }

  /** A decoration is in the child's hand (over = it hovers over the toy box). */
  setCarrying(on, over = false) {
    if (on) this.root.dataset.carry = over ? 'over' : '1'; else delete this.root.dataset.carry;
  }

  nudge(cat) {
    const b = this.cats[cat];
    if (!b || this.open === cat) return;
    b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
  }

  /** A little hand that taps at a screen point: "press here". */
  pointAt(x, y, seconds = 2.4, rub = false) {
    if (!this.hand) { this.hand = el('div', 'hand', svgIcon('hand')); this.layer.append(this.hand); }
    const h = this.hand;
    h.style.left = `${x}px`; h.style.top = `${y}px`;
    h.classList.remove('show', 'rub'); void h.offsetWidth; h.classList.add('show'); h.classList.toggle('rub', rub); // rub: "stroke here" instead of "tap here"
    clearTimeout(this._handT);
    this._handT = setTimeout(() => h.classList.remove('show'), seconds * 1000);
  }

  pointAtCat(cat) {
    const b = this.cats[cat];
    if (!b || this.open) return;
    const r = b.getBoundingClientRect();
    if (r.width) this.pointAt(r.left + r.width / 2, r.top, 2.6);
  }

  // ---------------------------------------------------------------- meter
  /** frac 0…1 of the way to the next present; waiting = one stands in the park, ready to be opened. */
  setMeter(frac, waiting = false) {
    this.meter.style.setProperty('--p', String(frac));
    this.meter.classList.toggle('waiting', !!waiting);
  }

  /**
   * The full meter turns into a present that flies into the park. onLeave runs when it lets
   * go of the meter (time to show the meter empty again), onLand when it has arrived at x, y.
   */
  flyPresent(kind, x, y, onLeave, onLand) {
    const r = this.meter.getBoundingClientRect();
    const sx = r.left + r.width / 2, sy = r.top + r.height / 2;
    this.meter.classList.remove('burst'); void this.meter.offsetWidth; this.meter.classList.add('burst');
    const s = el('div', 'fly present', svgIcon(kind === 'egg' ? 'nest' : 'gift'));
    this.layer.append(s);
    let left = false, landed = false;
    const leave = () => { if (left) return; left = true; onLeave?.(); };
    const land = () => { if (landed) return; landed = true; leave(); s.remove(); onLand?.(); };
    if (!s.animate) { land(); return; }
    const mx = (sx + x) / 2, my = Math.min(sy, y) - Math.max(50, window.innerHeight * 0.1);
    const a = s.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(0.2)`, opacity: 0 },
      { transform: `translate(${sx}px, ${sy}px) scale(1.25) rotate(-8deg)`, opacity: 1, offset: 0.22 },
      { transform: `translate(${sx}px, ${sy}px) scale(1.45) rotate(8deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${mx}px, ${my}px) scale(1.6) rotate(-10deg)`, opacity: 1, offset: 0.72 },
      { transform: `translate(${x}px, ${y}px) scale(1) rotate(0deg)`, opacity: 1 },
    ], { duration: 1700, easing: 'ease-in-out' });
    setTimeout(leave, 700);
    setTimeout(land, 2600); // safety net if the animation never reports back (hidden tab)
    a.onfinish = land; a.oncancel = land;
  }

  /** A star flies from a point on screen into the meter. */
  flyStar(x, y, done) {
    const s = el('div', 'fly', svgIcon('star'));
    this.layer.append(s);
    const r = this.meter.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const mx = (x + tx) / 2 + (Math.random() - 0.5) * 120, my = Math.min(y, ty) - 60;
    const finish = () => { s.remove(); pop(this.meter); done?.(); };
    if (!s.animate) { finish(); return; }
    const a = s.animate([
      { transform: `translate(${x}px, ${y}px) scale(0.2) rotate(0deg)`, opacity: 0.6 },
      { transform: `translate(${mx}px, ${my}px) scale(1.25) rotate(140deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.55) rotate(360deg)`, opacity: 1 },
    ], { duration: 850, easing: 'ease-in-out' });
    a.onfinish = finish; a.oncancel = finish;
  }

  flash() { this.flashEl.classList.remove('go'); void this.flashEl.offsetWidth; this.flashEl.classList.add('go'); }
  pulseCall() { const b = this.cats.call; b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); }
  setMic(on) { this.cats.call.classList.toggle('mic', !!on); }
  setMicLevel(v) { if (Math.abs(v - this.micLevel) > 0.02) { this.micLevel = v; this.cats.call.style.setProperty('--lvl', v.toFixed(2)); } }

  // --------------------------------------------------------------- banner
  showBanner(actor, name, fact = '') {
    this.bannerActor = actor;
    this.bannerName.textContent = name;
    this.bannerFact.textContent = fact;
    this.banner.classList.toggle('long', !!fact);
    this.banner.classList.remove('sight');
    this.bannerPic.innerHTML = '';
    this.bannerPic.append(copyCanvas(this.game.icons.dino(actor.data.sp, actor.data.seed, actor.stage)));
    this.banner.classList.remove('hidden');
    this.bannerT = fact ? 10 : 6;
  }

  update(dt) {
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0 && this.game.mode !== 'dress') this.banner.classList.add('hidden'); }
    // nobody touched the album for a while: back to the dinosaurs (never a dead end)
    if (this.albumOpen && (this.albumIdle += dt) > 20) this.closeOverlay();
  }

  // ---------------------------------------------------------------- album
  openAlbum() {
    const G = this.game;
    this.closeTray();
    this.albumOpen = true;
    this.albumIdle = 0;
    G.audio.sfx('pop');
    this.overlay.innerHTML = '';
    this.overlay.className = 'overlay album';
    const sheet = el('div', 'sheet');
    const head = el('div', 'head');
    this.albumTitle = el('div', 'title');
    this.albumTitle.append(el('b', '', ''), el('i', '', ''));
    const x = el('button', 'round close', svgIcon('close'));
    onPress(x, () => this.closeOverlay());
    head.append(this.albumTitle, x);
    this.albumGrid = el('div', 'cards');
    sheet.append(head, this.albumGrid);
    this.overlay.append(sheet);
    this._fillAlbum();
  }

  _fillAlbum() {
    const G = this.game, I = G.icons;
    this.albumGrid.innerHTML = '';
    const jobs = [];
    for (const sp of SPECIES_IDS) {
      const d = G.save.dinos.find((x) => x.sp === sp);
      const card = el('button', `card ${d ? 'have' : 'unknown'}`);
      const pic = el('span', 'pic');
      card.append(pic);
      jobs.push(() => pic.append(copyCanvas(d ? I.dino(sp, d.seed, stageForXp(d.xp)) : I.dino(sp, 7, 2, true))));
      if (d) {
        const row = el('span', 'likes');
        for (const f of SPECIES[sp].likes) row.append(copyCanvas(I.item(f)));
        const st = stageForXp(d.xp);
        const pips = el('span', 'pips', [0, 1, 2].map((i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join(''));
        card.append(row, pips);
      } else card.append(el('span', 'egg', svgIcon('egg')));
      onPress(card, () => {
        if (!d) { G.audio.sfx('wobble', { gain: 0.6 }); return; }
        const txt = dinoText(sp);
        d._fact = ((d._fact ?? -1) + 1) % Math.max(1, txt.facts.length);
        const fact = txt.facts[d._fact] ?? '';
        this.albumTitle.children[0].textContent = txt.name;
        this.albumTitle.children[1].textContent = fact;
        G.speech.say(`${txt.say}. ${fact}`);
        const a = G.actors.find((o) => o.data === d);
        if (a) { G.audio.voice(a.spec.voice, a.stage, 'roar', 0, d.seed); }
      });
      this.albumGrid.append(card);
    }
    // portraits are built one per frame so the album opens instantly
    const step = () => { const j = jobs.shift(); if (!j || !this.albumOpen) return; j(); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  closeOverlay() {
    const then = this.onOverlayClose; this.onOverlayClose = null;
    then?.();
    this.albumOpen = false;
    this.overlay.className = 'overlay hidden';
    this.overlay.innerHTML = '';
    this.game.audio.sfx('pop', { gain: 0.5 });
  }

  // -------------------------------------------------------- grown-ups gate
  _bindGear() {
    const b = this.gearBtn;
    let timer = null, t0 = 0;
    const cancel = () => {
      if (!timer) return;
      clearTimeout(timer); timer = null;
      b.classList.remove('holding');
      if (performance.now() - t0 < 600) this._tip(t('hold_hint'));
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      t0 = performance.now();
      b.classList.add('holding');
      timer = setTimeout(() => { timer = null; b.classList.remove('holding'); this.openParents(); }, 1300);
    });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, cancel);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.openParents(); });
  }

  /** A page for parents: what the pictures mean and how to play it together (no words anywhere else in the game). */
  openGuide(onClose = null) {
    const G = this.game, I = G.icons;
    this.onOverlayClose = onClose; // (from the start screen: go back there, not to the settings)
    this.overlay.innerHTML = '';
    this.overlay.className = 'overlay parents guide';
    const sheet = el('div', 'sheet text');
    const head = el('div', 'head');
    const back = el('button', 'round small close', svgIcon('close'));
    onPress(back, () => { if (onClose) this.closeOverlay(); else this.openParents(); });
    head.append(el('div', 'title', `<b>${t('about_title')}</b>`), back);
    const body = el('div', 'body');
    // first: what kind of game is this? (what a parent wants to know before handing over the tablet)
    const pts = el('ul', 'gask about');
    for (const q of t('about_pts').split('|')) pts.append(el('li', '', q));
    body.append(pts, el('h3', '', t('guide')), el('p', 'note', t('guide_intro')));
    const pic = (...srcs) => { const p = el('span', 'gpic'); for (const c of srcs) { if (typeof c === 'string') p.insertAdjacentHTML('beforeend', c); else p.append(copyCanvas(c)); } return p; };
    const pics = [
      pic(I.item('meat')), pic(I.item('fern'), svgIcon('hand')), pic(I.symbol('heart'), I.item('ball'), I.symbol('moon')), pic(I.symbol('star')),
      pic(svgIcon('paw')), pic(I.item('plaster'), I.item('medicine')), pic(svgIcon('binoculars')), pic(I.symbol('heart')),
    ];
    pics.forEach((p, i) => {
      const [title, text] = t(`g${i + 1}`).split('|');
      const r = el('div', 'grow');
      const tx = el('div', 'gtext');
      tx.append(el('b', '', title), el('span', '', text));
      r.append(p, tx);
      body.append(r);
    });
    body.append(el('h3', '', t('guide_ask')));
    const ul = el('ul', 'gask');
    for (const q of t('guide_qs').split('|')) ul.append(el('li', '', q));
    body.append(ul);
    sheet.append(head, body);
    this.overlay.append(sheet);
  }

  _tip(text) {
    this.tip.textContent = text;
    this.tip.classList.remove('hidden');
    clearTimeout(this._tipT);
    this._tipT = setTimeout(() => this.tip.classList.add('hidden'), 2200);
  }

  openParents() {
    const G = this.game, S = G.save.settings;
    this.onOverlayClose = null;
    this.closeTray();
    this.albumOpen = false;
    this.overlay.innerHTML = '';
    this.overlay.className = 'overlay parents';
    const sheet = el('div', 'sheet text');
    const head = el('div', 'head');
    head.append(el('div', 'title', `<b>${t('parents')}</b>`));
    const x = el('button', 'round small close', svgIcon('close'));
    onPress(x, () => this.closeOverlay());
    head.append(x);
    sheet.append(head);
    const body = el('div', 'body');
    sheet.append(body);

    const row = (label, ...controls) => { const r = el('div', 'row'); r.append(el('span', 'label', label)); const c = el('span', 'ctl'); c.append(...controls); r.append(c); body.append(r); return r; };
    const btn = (label, fn, cls = '') => { const b = el('button', `btn ${cls}`); b.textContent = label; b.addEventListener('click', fn); return b; };
    const toggle = (key, after) => {
      const b = btn(S[key] !== false && S[key] ? t('on') : t('off'), async () => {
        S[key] = !(S[key] !== false && S[key]);
        if (after) await after(S[key]);
        else G.applySettings();
        const on = S[key] !== false && !!S[key];
        b.textContent = on ? t('on') : t('off'); b.classList.toggle('on', on);
      }, 'toggle');
      b.classList.toggle('on', S[key] !== false && !!S[key]);
      return b;
    };

    // how to play together (the game itself has no words: this is where a parent finds them)
    const guideB = btn(`${t('guide')}  ›`, () => this.openGuide(), 'wide');
    body.append(guideB);

    // language
    const langs = LANGS.map((l) => {
      const b = btn({ en: 'English', nl: 'Nederlands' }[l] ?? l, () => { S.lang = l; G.applySettings(); this.refresh(); this.openParents(); }, 'toggle');
      b.classList.toggle('on', S.lang === l);
      return b;
    });
    row(t('language'), ...langs);
    row(t('sound'), toggle('sound'));
    row(t('music'), toggle('music'));
    row(t('voice'), toggle('voice'));
    const micNote = el('p', 'note', t('mic_hint'));
    row(t('mic'), toggle('mic', async (on) => { const ok = await G.setMic(on); S.mic = ok; if (on && !ok) micNote.textContent = t('mic_denied'); }));
    body.append(micNote);
    row(t('ouch'), toggle('ouch', () => { G.applySettings(); if (S.ouch === false) G.calmDown(); }));
    body.append(el('p', 'note', t('ouch_hint')));
    row(t('poop'), toggle('poop', () => { G.applySettings(); if (S.poop === false) G.items.clearPoops(); }));
    if (document.documentElement.requestFullscreen) {
      row(t('fullscreen'), btn(t('fullscreen'), () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }));
    }

    // transfer
    body.append(el('h3', '', t('transfer')), el('p', 'note', t('transfer_hint')));
    const qrBox = el('div', 'qr');
    const actions = el('div', 'actions');
    body.append(qrBox, actions);
    let link = '';
    G.persist();
    transferLink(G.save).then((url) => {
      link = url;
      try {
        const qr = qrcode(0, 'L'); qr.addData(url); qr.make();
        const n = qr.getModuleCount(), cell = Math.max(2, Math.floor(260 / (n + 8)));
        const c = el('canvas'); c.width = c.height = (n + 8) * cell;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = '#1d2a44';
        for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (qr.isDark(r, q)) g.fillRect((q + 4) * cell, (r + 4) * cell, cell, cell);
        qrBox.append(c);
      } catch (e) { console.warn('QR failed', e); }
    });
    const copyB = btn(t('copy_link'), async () => {
      try { await navigator.clipboard.writeText(link); copyB.textContent = t('copied'); } catch { window.prompt(t('copy_link'), link); }
    });
    const saveB = btn(t('save_file'), () => {
      const blob = new Blob([JSON.stringify(G.save)], { type: 'application/json' });
      const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'my-dino.json';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    const file = el('input'); file.type = 'file'; file.accept = '.json,application/json,text/plain'; file.hidden = true;
    const loadB = btn(t('load_file'), () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const txt = (await f.text()).trim();
        const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(txt);
        const data = m ? await decodeSave(m[1]) : sanitize(migrate(JSON.parse(txt)));
        if (!data.dinos.length) throw new Error('empty');
        G.persist = () => {}; // do not let the old park overwrite the loaded one on the way out
        storeSave(data);
        loadB.textContent = t('loaded');
        setTimeout(() => location.reload(), 500);
      } catch { loadB.textContent = t('bad_file'); }
    });
    actions.append(copyB, saveB, loadB, file);

    // start over
    body.append(el('h3', '', t('reset')));
    const resetRow = el('div', 'actions');
    const resetB = btn(t('reset'), () => {
      resetRow.innerHTML = '';
      resetRow.append(el('p', 'note warn', t('reset_q')), btn(t('reset_yes'), () => { clearSave(); G.persist = () => {}; location.reload(); }, 'danger'), btn(t('cancel'), () => this.openParents()));
    }, 'danger');
    resetRow.append(resetB);
    // which build is this? (version.json is written by the deploy workflow)
    const ver = el('p', 'note about version', '');
    body.append(resetRow, el('p', 'note about', t('about')), ver);
    fetch('version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((v) => {
      if (!v?.sha) return;
      const when = v.date ? new Date(v.date) : null;
      ver.textContent = `${t('version')} ${v.sha}${when && !isNaN(when) ? ' · ' + when.toLocaleString(G.save.settings.lang, { dateStyle: 'medium', timeStyle: 'short' }) : ''}`;
    }).catch(() => {});
    this.overlay.append(sheet);
  }
}

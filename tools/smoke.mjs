// Smoke test: plays the first minutes of the game in headless Chromium and
// fails on any page error. Needs the dev server (npm start) running.
//   npm test
//   BASE=https://example.github.io/my-dino SW=1 npm test    ← the published site, with its service worker
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
const query = `?autostart=1&q=1&fast=8${process.env.SW === '1' ? '' : '&nosw=1'}`;
const url = base + '/' + query;
// a remote site may only be reachable through the machine's proxy; Chromium does not read the environment
const proxy = /\/\/(localhost|127\.0\.0\.1)/.test(base) ? null : process.env.HTTPS_PROXY || process.env.https_proxy;
const errors = [];
let failed = false;
const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${extra}`); if (!ok) failed = true; };

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  ...(proxy ? { proxy: { server: proxy } } : {}),
});
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
const state = (js) => page.evaluate(js);
// what the park looked like when a wait ran out (so a failure in CI can be understood from its log)
const DUMP = `(() => { const G = window.game; if (!G) return 'no game'; const f = (v) => [+v.x.toFixed(2), +v.z.toFixed(2)]; const t = G.items.tramps[0], s = G.items.sticks[0];
  return JSON.stringify({ mode: G.mode, night: G.night, bounds: [+G.world.bounds.rx.toFixed(2), +G.world.bounds.rz.toFixed(2)], present: G.present ? f(G.present.pos) : null,
    actors: G.actors.map((a) => ({ sp: a.data.sp, stage: a.stage, state: a.state, t: +a.stateT.toFixed(1), emote: a.emote ? a.emoteName : null, pos: f(a.pos), target: a.target ? f(a.target) : null, frozen: a.frozen, r: +a.radius.toFixed(2), cool: a.cool })),
    tramp: t ? { pos: f(t.pos), landed: t.landed, user: !!t.user } : null, stick: s ? { pos: f(s.pos), flying: !!s.flying, carrier: !!s.carrier, home: !!s.home } : null,
    obstacles: (G.obstacles ?? []).map((o) => [...f(o.pos), o.radius]), decor: G.decor.list.map((d) => [d.id, ...f(d.pos), d.solid]) }); })()`;
const until = async (js, ms = 60000) => {
  try { return await page.waitForFunction(js, null, { timeout: ms, polling: 200 }); } catch (e) {
    console.log(`TIMEOUT waiting for: ${js}`);
    for (let i = 0; i < 3; i++) { console.log('  ' + await page.evaluate(DUMP).catch((x) => String(x))); await page.waitForTimeout(600); }
    throw e;
  }
};

await page.goto(url, { waitUntil: 'load' });
await until('window.game && window.game.started');
check('game boots and starts', true, `(${await page.evaluate('location.href.split("?")[0]')})`);
if (process.env.SW === '1') {
  await page.evaluate('navigator.serviceWorker.ready.then(() => 1)');
  await page.reload({ waitUntil: 'load' });
  await until('window.game && window.game.started');
  check('service worker is in control', await state('!!navigator.serviceWorker.controller'));
}

// first run: three eggs, choose one, crack it
await until('game.rewards.phase === "choose"');
check('egg choice appears', await state('game.rewards.eggs.length') === 3);
await page.mouse.click(512, 400);
await until('game.rewards.phase === "crack"');
for (let i = 0; i < 3; i++) { await page.mouse.click(512, 400); await page.waitForTimeout(250); }
await until('game.actors.length === 1 && game.mode === "play"');
const sp = await state('game.actors[0].data.sp');
check('a baby hatched', !!sp, `(${sp})`);

// feed it something it likes → it eats, a star arrives, xp goes up
await state('game.useItem(game.actors[0].spec.likes[0])');
await until('game.actors[0].data.xp >= 2');
check('feeding gives xp and a star', await state('game.save.stars') >= 1);

// food it does not like is refused, never eaten
await state('(() => { const a = game.actors[0]; const bad = ["fern", "fruit", "meat", "fish"].find((f) => !a.spec.likes.includes(f)); game.items.clear(); window.__xp = a.data.xp; game.useItem(bad); })()');
await until('game.actors[0].refused.size > 0 && game.actors[0].state !== "refuse"');
check('disliked food is refused', await state('game.actors[0].data.xp === window.__xp'));

// tap, toys, dress-up, night and day
await state('(game.actors[0].tap(), game.useItem("ball"), game.useItem("bubbles"), game.useItem("music"))');
await page.waitForTimeout(800);
check('dress-up opens', await state('(game.hud._cat("dress"), game.mode)') === 'dress');
await state('game.wear("party")');
check('outfit is worn', await state('game.actors[0].data.outfit.hat') === 'party');
await state('game.hud.closeTray()');

// bubbles are chased and popped; a visit feeds one dinosaur by hand
await state('(game.items.clear(), game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.useItem("bubbles"), window.__n = game.items.bubbles.length)');
await until('game.actors[0].state === "chase" || game.actors[0].emoteName === "pounce"');
await until('game.items.bubbles.length < window.__n');
check('bubbles are chased and popped', true);
await state('game.items.clear()');
check('a visit opens', await state('(game.hud._cat("visit"), game.mode)') === 'visit' && await state('game.visit.actor === game.actors[0] && game.actors[0].frozen'));
await state('(game.actors[0].data.needs.food = 0.2, window.__xp = game.actors[0].data.xp, game.visit.feed(game.actors[0].spec.likes[0]))');
await until('!game.visit.food && game.actors[0].data.needs.food > 0.5');
check('hand-feeding fills the tummy', await state('game.actors[0].data.xp > window.__xp'));
await state('game.hud.closeTray()');
check('…and the visit ends', await state('game.mode === "play" && !game.actors[0].frozen && !game.zone'));

// new toys: trampoline and fetching stick (they come out of gift boxes)
await state('(game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.actors[0].cool = {}, game.useItem("trampoline"))');
await until('game.actors[0].state === "bounce" || (game.actors[0].cool.tramp ?? 0) > 0'); // (a bounce is over in a blink at test speed)
check('the trampoline is bounced on', true);
await state('(game.items.clear(), game.actors[0].setState("idle"), game.actors[0].idleFor = 0, game.useItem("stick"))');
await until('game.items.sticks[0]?.home === true'); // (carrying takes a blink at test speed: only the result is checked)
check('the stick is fetched and brought back', await state('!game.items.sticks[0].carrier && (game.actors[0].cool.play ?? 0) > 0'));
await state('game.items.clear()');

// zoom: the wheel (or a pinch) comes closer, and night brings back the overview
await page.mouse.move(512, 420); await page.mouse.wheel(0, -400);
await page.waitForTimeout(200);
check('the view can be zoomed', await state('game.world.zoom > 1.2'), `(×${await state('game.world.zoom.toFixed(2)')})`);
await state('game.setNight(true)');
await until('game.actors[0].state === "sleep"');
check('dinosaur sleeps at night', await state('game.world.zoom === 1'));
check('…in its own bed', await state('(() => { const a = game.actors[0], b = game.beds.spot(a); return !!b && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 0.4; })()'));
await state('game.setNight(false)');
await until('game.actors[0].state !== "sleep"');
check('dinosaur wakes in the morning', true);

// decorations: balloons are there from the start; more can be added, moved with a finger and tidied away
check('park starts with balloons', await state('game.decor.has("balloons") && !game.decor.has("nest")'));
const thumbs = await state('(game.hud._cat("place"), game.hud.tray.querySelectorAll(".item").length)');
await state('game.usePlace("nest")');
check('a decoration can be put in the park', await state('game.decor.count("nest") === 1 && game.save.decor.some((d) => d.id === "nest")'), `(${thumbs} pictures in the tray)`);
await state('(game.usePlace("nest"), game.usePlace("nest"), game.usePlace("nest"))');
check('…up to three of a kind', await state('game.decor.count("nest")') === 3);
await state('(game.decor.poke(game.decor.list[0]), game.hud.closeTray(), game.world.resetZoom(), 1)'); await page.waitForTimeout(600);
{ // drag one nest to the middle of the park, then another one onto the toy box
  // (the nests furthest to the side: a touch behind a waiting present would open the present instead)
  const at = (i) => state(`(() => { const it = game.decor.list.filter((d) => d.id === "nest").sort((p, q) => Math.abs(q.u) - Math.abs(p.u) || p.v - q.v)[${i}]; const p = it.pos.clone().setY(0.4).project(game.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight, it.u, it.v]; })()`);
  const [x, y, u0, v0] = await at(0);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(512, 430, { steps: 8 }); await page.waitForTimeout(300);
  check('a decoration is picked up by dragging', await state('document.getElementById("hud").dataset.carry === "1"'));
  await page.mouse.up(); await page.waitForTimeout(200);
  const moved = await state('game.decor.list.filter((d) => d.id === "nest").map((d) => Math.hypot(d.u, d.v)).sort()[0]');
  check('…and stays where it was put', moved < 0.6 && await state('game.save.decor.some((d) => d.id === "nest" && Math.hypot(d.u, d.v) < 0.6)'), `(${u0.toFixed(2)}, ${v0.toFixed(2)} → ${moved.toFixed(2)} from the middle)`);
  // (a dinosaur standing in front of a nest gets the touch, as it should: take a nest that is free)
  const what = (x, y) => state(`(() => { const ray = game._ray(${x}, ${y}); return game.items.pick(ray) ? 'item' : game._pickActor(ray) ? 'dino' : game.decor.pick(ray)?.id ?? 'ground'; })()`);
  let x2 = 0, y2 = 0, under = '';
  for (let n = 0; n < 40 && under !== 'nest'; n++) {
    [x2, y2] = await at(n % 2);
    under = await what(x2, y2);
    if (under !== 'nest') await page.waitForTimeout(150);
  }
  await page.mouse.move(x2, y2); await page.mouse.down();
  await page.mouse.move(512, 740, { steps: 8 }); await page.waitForTimeout(300);
  await page.mouse.up(); await page.waitForTimeout(200);
  check('…or tidied away into the toy box', await state('game.decor.count("nest") === 2 && game.save.decor.filter((d) => d.id === "nest").length === 2 && !document.getElementById("hud").dataset.carry'), `(touched: ${under})`);
}

// a full star meter turns into a present that flies into the park; opening it starts a reward scene
// (the play so far may already have earned one: then that present is the one we follow)
const paid = await state('(() => { if (game.present || game.presentFlying || game.save.pending) return { already: true, pending: !!game.save.pending }; const need = game.starsNeeded; game.save.stars = need + 1; game._checkMeter(); return { left: game.save.stars, need, pending: !!game.save.pending }; })()');
check('the stars are paid when the present leaves the meter', paid.pending && (paid.already || paid.left === 1), paid.already ? '(earned by playing)' : `(${paid.need} stars)`);
await until('game.present && game.present.prop.landed');
// … and it is still there after closing and opening the game
await state('game.persist()');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started');
await until('game.present && game.present.prop.landed');
check('an unopened present survives a reload', await state('game.present.kind') === 'egg');
await state('game.openPresent()');
check('opening it clears the saved present', await state('game.save.pending === null'));
check('present opens a reward scene', await state('game.rewards.active'));
await until('!game.rewards.active', 90000);
check('reward scene finishes by itself', true);

// album and grown-ups panel build without errors
await state('(game.hud.openAlbum(), 1)'); await page.waitForTimeout(900);
await page.click('.overlay .card.have');
check('album card names the dinosaur', (await state('document.querySelector(".overlay .title b").textContent')).length > 2);
await page.click('.overlay .card.unknown');
await state('(game.hud.openParents(), 1)'); await page.waitForTimeout(600);
check('transfer QR code is drawn', await state('!!document.querySelector(".qr canvas")'));
await page.waitForFunction('document.querySelector(".version")?.textContent', null, { timeout: 15000 }).catch(() => {});
check('version is shown to grown-ups', !!(await state('document.querySelector(".version")?.textContent')), `(${await state('document.querySelector(".version")?.textContent')})`);
await state('(game.hud.closeOverlay(), 1)');

// save survives a reload, and a transfer link round-trips
const link = await state('import("./src/engine/save.js").then((m) => m.transferLink(game.save))');
await state('game.persist()');
const before = await state('game.save.dinos.length');
await page.reload({ waitUntil: 'load' });
await until('window.game && window.game.started');
check('progress survives a reload', await state('game.actors.length') === before && await state('game.decor.has("nest")'));
await state('(game.persist = () => {}, localStorage.clear())');
await page.goto(link.replace('#', query + '#'), { waitUntil: 'load' });
await until('window.game && window.game.started');
check('transfer link restores the park', await state('game.actors.length') === before && await state('game.decor.has("nest")'));

check('no page errors', errors.length === 0, errors.length ? '\n   ' + errors.join('\n   ') : '');
await browser.close();
process.exit(failed ? 1 : 0);

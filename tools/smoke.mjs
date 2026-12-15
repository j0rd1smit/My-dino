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
const until = (js, ms = 60000) => page.waitForFunction(js, null, { timeout: ms, polling: 200 });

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

// decorations: balloons are there from the start, the nest can be put in and taken out again
check('park starts with balloons', await state('game.decor.has("balloons") && !game.decor.has("nest")'));
await state('(game.hud._cat("place"), 1)'); await page.waitForTimeout(300);
const thumbs = await state('document.querySelectorAll(".tray .item").length');
await state('game.usePlace("nest")');
check('a decoration can be put in the park', await state('game.decor.has("nest") && game.save.decor.includes("nest")'), `(${thumbs} pictures in the tray)`);
await state('(game.decor.poke("balloons"), game.decor.poke("nest"), game.hud.closeTray(), 1)'); await page.waitForTimeout(500);
await state('game.usePlace("nest")');
check('…and taken out again', await state('!game.decor.has("nest") && !game.save.decor.includes("nest")'));
await state('game.usePlace("nest")');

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

// How long does it take? A scripted child plays the real game (no drawing, twenty steps a
// frame) and the minutes of play to every milestone are printed. Needs the dev server.
//   node tools/pace.mjs [minutes=30] [runs=2] [profiles=keen,casual,ignoring]
//   ROOM=3 node tools/pace.mjs …   ← a phone's park of three (full, and so a choosing who stays, from the fourth dinosaur)
//   SESSION=0 node tools/pace.mjs … ← one long session (default SESSION=5: the play is cut into sessions of five
//                                      minutes, each opening as a new session does, with its change-over, #75)
// The children:
//   keen      answers every wish after about 5 s, opens presents at once, scoops, makes peace
//   casual    answers half of the wishes, after about 12 s; taps and plays in between
//   ignoring  never answers a wish: taps dinosaurs, pours food on the ground, throws the ball
// When the park is full and the bubbles ask who stays (#59), the keen and (half the time) the
// casual child keep some on purpose; any free-play tap on one that asks keeps it too.
// Every child touches the screen (Game.touched) whenever it does anything: after a minute without
// a touch time stands still (#64), and every profile, the ignoring one too, taps well within that.
// Targets (notes/game-loop.md, "Pace"): a session is 3–5 minutes and holds at least one
// event; the first gift box in the first session; the second dinosaur in the second or third.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [, , minutesArg = '30', runsArg = '2', profilesArg = 'keen,casual,ignoring'] = process.argv;
const MINUTES = +minutesArg, RUNS = +runsArg;
const SPECIES_N = (await import('../src/dino/species.js')).SPECIES_IDS.length, { XP_ADULT } = await import('../src/dino/growth.js');
const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
const SESSION = process.env.SESSION === undefined ? 5 : +process.env.SESSION; // (minutes; 0 = one long session)
const PROFILES = {
  keen: { answer: 1, react: 5, present: 3, tapEvery: 25, pour: 0 },
  casual: { answer: 0.5, react: 12, present: 6, tapEvery: 12, pour: 60 },
  ignoring: { answer: 0, react: 0, present: 15, tapEvery: 6, pour: 35 },
};

/** Runs inside the page: wraps game.step with a child that plays. */
function installBot(P, minutes, session, nSpecies, xpAdult) {
  const G = window.game;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const B = (window.__bot = { t: 0, marks: {}, log: [], done: false, events: [] });
  const mark = (name) => { if (B.marks[name] === undefined) { B.marks[name] = +(B.t / 60).toFixed(2); B.events.push(B.t); } };
  let tapT = 5, pourT = P.pour, actT = 0, presentT = 0, nightT = 0, visitT = 0, hatched = 0;
  const decided = new WeakMap(); // wish → will this child answer it?
  G.renderer.render = () => {}; // nobody is watching
  G.save.settings.sound = false; G.applySettings?.();
  const step = G.step.bind(G);
  const touch = () => G.touched?.(); // (a finger on the screen: time runs, #64)
  // (a new session every few minutes, as a child plays: Game.newSession, as after a reload or a long while away, #75)
  const newSession = () => { if (G.newSession) G.newSession(); else if (Number.isFinite(G.changeEvery)) { G.changeT = Math.max(G.changeT, G.changeEvery - 5); G.changedAt = -1e9; } };
  let nextSession = session > 0 ? session * 60 : Infinity;
  B.hellos = 0; B.byes = 0; // (walking in and out through the gate: a change-over, a call-in, one too many)
  const goOut = G._goOut.bind(G); G._goOut = (a) => { B.byes++; goOut(a); };
  const comeIn = G._comeIn.bind(G); G._comeIn = (d) => { B.hellos++; comeIn(d); };
  G.step = (dt) => {
    step(dt);
    if (B.done) return;
    B.t += dt;
    if (G.still) B.still = (B.still ?? 0) + dt; // (should stay 0: every child touches often enough, #64)
    if (B.t >= nextSession) { nextSession += session * 60; newSession(); }
    const S = G.save;
    // ---- what has happened so far
    for (const k of Object.keys(S.open)) if (k !== 'wash') mark('button: ' + k); // (wash is no button: the sponge just stays in the close-up from the first mud on, #72)
    if (S.stars > 0 || S.rewards > 0) mark('first star');
    for (let i = 1; i <= S.rewards; i++) mark('gift box ' + i);
    // (counted in the save: from the fourth or fifth on, some of the family is out in the far meadow, #5)
    if (S.dinos.length > hatched) { hatched = S.dinos.length; mark('dinosaur ' + hatched + ' hatched'); }
    if (G.keep?.on) { B.marks['park full: he chooses who stays'] ??= +(B.t / 60).toFixed(2); /* (not an event: it is not a reward) */ if (!B.keepOn) { B.keepOn = true; B.keepAt = B.t; } } else if (B.keepOn) { B.keepOn = false; B.log.push({ keep: +(B.t - B.keepAt).toFixed(1), at: +(B.t / 60).toFixed(2) }); }
    S.dinos.forEach((d, i) => { const a = G.actors.find((x) => x.data === d); if (!a) return; if (a.stage >= 1) mark('dinosaur ' + (i + 1) + ' is a kid'); if (a.stage >= 2) mark('dinosaur ' + (i + 1) + ' is adult'); });
    if (S.flowers > 0) mark('first pile scooped');
    // everything unlocked (not events, just how long it takes: a parent asks "how long until he has it all?")
    if (G._nextRewardKind() === 'party') B.marks['every gift unlocked'] ??= +(B.t / 60).toFixed(2);
    if (new Set(S.dinos.map((d) => d.sp)).size >= nSpecies) {
      B.marks['every species hatched'] ??= +(B.t / 60).toFixed(2);
      if (S.dinos.every((d) => (d.xp ?? 0) >= xpAdult)) B.marks['every dinosaur grown up'] ??= +(B.t / 60).toFixed(2); // (in the park or out in the far meadow)
    }
    for (const m of [5, 10, 15, 20, 30]) if (B.t >= m * 60 && !B.marks['@' + m]) { B.marks['@' + m] = 1; B.log.push({ min: m, stars: S.stars, gifts: S.rewards, wishes: S.wishes, dinos: S.dinos.map((d) => d.sp + ':' + Math.round(d.xp) + (d.in ? '' : ':out')).join(' ') }); }
    if (B.t >= minutes * 60) { B.done = true; return; }
    // ---- the child
    actT -= dt;
    if (G.rewards.active) { if (actT < 0) { actT = 0.7; touch(); G.rewards.pointer({ distanceSqToPoint: () => Math.random() }); } return; }
    if (G.growShow) return;
    if (G.night) { nightT += dt; if (nightT > 10) { nightT = 0; touch(); G.setNight(false); } return; }
    if (G.mode === 'visit') { visitT += dt; touch(); if (G.visit.wash) G.visit.scrub(); if (G.visit.brush) G.visit.takeBrush(); if (visitT > (G.visit.wash || G.visit.brush ? 25 : 7)) { visitT = 0; G.closeVisit(); } return; } // (washing: rub, rub, rub)
    if (G.mode !== 'play') return;
    if (G.present?.prop?.landed) { presentT += dt; if (presentT > P.present) { presentT = 0; touch(); G.openPresent(); } return; }
    presentT = 0;
    const will = (w) => { if (!decided.has(w)) decided.set(w, Math.random() < P.answer); return decided.get(w); };
    if (actT < 0 && P.answer > 0) {
      // a squabble, an ouch, a pile: each is one touch (or one plaster)
      if (G.squabble) { G.sqT = (G.sqT ?? 0) + 1; if (G.sqT > P.react && will(G.squabble)) { G.sqT = 0; touch(); G.squabble.a?.tap?.(); actT = 1; } } else G.sqT = 0;
      const sore = G.actors.find((a) => a.data.ouch && !a.asleep);
      if (sore && G.opened('visit') && will(sore.data) && (sore.oT = (sore.oT ?? 0) + 1) > P.react + 4) { sore.oT = 0; touch(); G.select?.(sore, true); if (G.openVisit()) { G.visit.treat(G.visit.actor?.needsCare ?? 'plaster'); visitT = 0; } actT = 1; return; }
      const pile = G.items.poops.find((p) => p.phase === 'sit' && p.age > P.react);
      if (pile && will(pile)) { touch(); G.items.scoopPoop(pile); actT = 1.5; }
      const dry = G.garden?.thirsty; // drooping flowers: the watering can, a touch on the bed
      if (dry && dry.age > P.react && will(dry) && !G.garden.pour) { touch(); G.garden.water(true); actT = 1.5; }
      for (const w of [...G.wishes.list]) {
        if (w.age < P.react || !will(w) || w.given) continue;
        const a = w.actor;
        touch();
        if (w.kind === 'food') { if (G.items.foods.some((f) => f.forActor === a)) continue; G.give(w.item, a); } else if (w.kind === 'cuddle') { for (let i = 0; i < 4; i++) a.pet(0.5); } else if (w.kind === 'play') G.useItem(w.item);
        else if (w.kind === 'sleepy') { nightT = 0; G.setNight(true); } else if (w.kind === 'outfit') { if (G.openDress()) { G.wear(w.item); G.closeDress(); G.hud.closeTray(); } } else if (w.kind === 'place') G.usePlace?.(w.item);
        else if (w.kind === 'wash') { G.select?.(a, true); if (G.openVisit()) { visitT = 0; G.visit.sponge(); } }
        else if (w.kind === 'teeth' || w.kind === 'trick') { G.select?.(a, true); if (G.openVisit() && G.visit.actor === a) { visitT = 0; if (w.kind === 'teeth') G.visit.takeBrush(); else G.visit.trick(w.item); } } // (the toothbrush: scrub, scrub; a trick: its picture)
        actT = 2; break;
      }
      // the park is full (#59, #87): the bubbles ask who goes out to play in the meadow; this child taps one
      if (actT < 0 && G.keep?.on && G.keep.t > P.react && will(G.keep)) { const L = G.keep.left; if (L.length > 1) { touch(); G.keep.choose(pick(L)); actT = 1.5; } }
      if (actT < 0) actT = 1;
    }
    // free play: a tap here, a stroke there; the careless child also pours food and throws the ball
    tapT -= dt;
    if (tapT < 0) { tapT = rnd(P.tapEvery * 0.6, P.tapEvery * 1.4); touch(); const a = pick(G.actors.filter((x) => !x.asleep && !x.frozen)); if (a) { if (G.keep?.asks(a)) G.keep.choose(a); /* (#87: a tap on one that is asked sends it out, as in Game._up) */ else if (Math.random() < 0.6) a.tap(); else for (let i = 0; i < 3; i++) a.pet(0.5); } }
    if (P.pour) { pourT -= dt; if (pourT < 0) { pourT = rnd(P.pour * 0.6, P.pour * 1.4); touch(); if (G.opened('toys') && Math.random() < 0.5) G.useItem('ball'); else if (G.opened('food')) G.useItem(pick(['meat', 'fish', 'fern', 'fruit'])); } }
  };
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = [];
for (const name of profilesArg.split(',')) {
  for (let r = 0; r < RUNS; r++) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}/?autostart=1&q=1&nosw=1&fast=20${process.env.ROOM ? '&room=' + process.env.ROOM : ''}`, { waitUntil: 'load' }); // (ROOM=3: a phone's park, full from the fourth dinosaur on)
    await page.waitForFunction('window.game && window.game.started', null, { timeout: 60000 });
    await page.evaluate(`(${installBot.toString()})(${JSON.stringify(PROFILES[name])}, ${MINUTES}, ${SESSION}, ${SPECIES_N}, ${XP_ADULT})`);
    await page.waitForFunction('window.__bot.done', null, { timeout: 20 * 60000, polling: 1000 });
    const out = await page.evaluate('({ marks: window.__bot.marks, log: window.__bot.log, events: window.__bot.events, still: Math.round(window.__bot.still ?? 0), hellos: window.__bot.hellos, byes: window.__bot.byes })');
    // the longest stretch without any event, and how many 4-minute sessions had none
    const ev = [0, ...out.events.sort((a, b) => a - b), MINUTES * 60];
    let gap = 0; for (let i = 1; i < ev.length; i++) gap = Math.max(gap, ev[i] - ev[i - 1]);
    let empty = 0; for (let s = 0; s + 240 <= MINUTES * 60; s += 240) if (!out.events.some((e) => e >= s && e < s + 240)) empty++;
    results.push({ name: `${name} ${r + 1}`, ...out, gap: +(gap / 60).toFixed(1), empty, errors });
    await page.close();
    console.error(`  ${name} ${r + 1}: done${errors.length ? ' — PAGE ERRORS: ' + errors.join(' | ') : ''}`);
  }
}
await browser.close();

const keys = [...new Set(results.flatMap((r) => Object.keys(r.marks).filter((k) => !k.startsWith('@'))))];
const first = (k) => Math.min(...results.map((r) => r.marks[k] ?? 1e9));
keys.sort((a, b) => first(a) - first(b));
console.log(`Minutes of play to each milestone (${MINUTES} minutes played${SESSION > 0 ? ` in sessions of ${SESSION}` : ' in one session'}, – = not reached)\n`);
console.log(`| milestone | ${results.map((r) => r.name).join(' | ')} |`);
console.log(`| --- | ${results.map(() => '---:').join(' | ')} |`);
for (const k of keys) console.log(`| ${k} | ${results.map((r) => r.marks[k] ?? '–').join(' | ')} |`);
console.log(`| longest stretch without an event (min) | ${results.map((r) => r.gap).join(' | ')} |`);
console.log(`| 4-minute sessions without an event | ${results.map((r) => r.empty).join(' | ')} |`);
console.log(`| seconds time stood still (no touch for a minute, #64) | ${results.map((r) => r.still).join(' | ')} |`);
console.log(`| hellos / goodbyes at the gate (#75) | ${results.map((r) => r.hellos + ' / ' + r.byes).join(' | ')} |`);
console.log('');
for (const r of results) for (const l of r.log) if (l.keep !== undefined) console.log(`${r.name} @${l.at} min: a choosing who stays ended after ${l.keep} s`); else console.log(`${r.name} @${l.min} min: ${l.stars} stars on the meter, ${l.gifts} gift boxes, ${l.wishes} wishes answered · ${l.dinos}`);
if (results.some((r) => r.errors.length)) { console.log('\nPAGE ERRORS'); for (const r of results) for (const e of r.errors) console.log(r.name, e); process.exit(1); }

// Old parks must open in the new game. This loads an example save of every past format
// version (tools/fixtures/save-v<N>.json), runs it through the same code the game uses
// (migrate + sanitize) and fails if anything a child would notice got lost: a dinosaur, its
// size, its clothes, an unlocked thing, the park's decorations, the settings.
//   node tools/save-compat.mjs        (also part of `npm run check` and of every deploy)
//
// When the save format changes: bump SAVE_VERSION, add a MIGRATIONS step, save a real
// example of the *previous* version as a new fixture, and describe below what must survive.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { migrate, sanitize, SAVE_VERSION, MIGRATIONS, OPEN_KEYS, encodeSave, decodeSave } = await import(resolve(root, 'src/engine/save.js'));
const { stageForXp } = await import(resolve(root, 'src/dino/growth.js'));

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** How big each dinosaur was in each past version (0 baby, 1 kid, 2 grown-up). */
const STAGE_IN = {
  1: (xp) => (xp >= 50 ? 2 : xp >= 10 ? 1 : 0),
};

for (let v = 1; v < SAVE_VERSION; v++) check(typeof MIGRATIONS[v] === 'function', `no migration step from version ${v} to ${v + 1}`);

const files = readdirSync(resolve(root, 'tools/fixtures')).filter((f) => /^save-v\d+.*\.json$/.test(f));
check(files.length > 0, 'no fixtures found');
for (let v = 1; v < SAVE_VERSION; v++) check(files.some((f) => f.startsWith(`save-v${v}`)), `no fixture for version ${v} (tools/fixtures/save-v${v}.json)`);

for (const file of files) {
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures', file), 'utf8'));
  const v = old.v ?? 1;
  const now = sanitize(migrate(JSON.parse(JSON.stringify(old))));
  const at = (what) => `${file}: ${what}`;
  check(now.v === SAVE_VERSION, at(`ends up as version ${now.v}, want ${SAVE_VERSION}`));
  check(now.dinos.length === old.dinos.length, at(`has ${now.dinos.length} dinosaurs, had ${old.dinos.length}`));
  for (const d of old.dinos) {
    const n = now.dinos.find((x) => x.id === d.id);
    if (!n) { problems.push(at(`dinosaur ${d.id} (${d.sp}) is gone`)); continue; }
    check(n.sp === d.sp && n.seed === d.seed, at(`dinosaur ${d.id} changed species or looks`));
    check(same(n.outfit, d.outfit), at(`${d.sp} lost its clothes`));
    const was = (STAGE_IN[v] ?? stageForXp)(d.xp), is = stageForXp(n.xp);
    check(is === was, at(`${d.sp} was stage ${was} and is now stage ${is} (xp ${d.xp} → ${n.xp})`));
    check(n.xp >= 0 && Number.isFinite(n.xp), at(`${d.sp} has a broken xp value`));
  }
  for (const u of old.unlocked ?? []) check(now.unlocked.includes(u), at(`unlocked "${u}" is gone`));
  // a park from before version 4 had every button from the start: it keeps them, and never gets an empty first gift
  // (the buttons there were then; `wash`, the sponge kept in the close-up, came later, #72, and arrives with the first mud)
  if (v < 4) check(OPEN_KEYS.filter((k) => k !== 'wash').every((k) => now.open[k] === true) && now.unlocked.includes('look'), at('lost a button it used to have'));
  const decorIds = (list) => (list ?? []).map((x) => (typeof x === 'string' ? x : x.id)).sort();
  check(same(decorIds(old.decor), decorIds(now.decor)), at(`decorations changed: had ${decorIds(old.decor)}, has ${decorIds(now.decor)}`));
  check(now.decor.every((d) => Number.isFinite(d.u) && Number.isFinite(d.v) && Math.hypot(d.u, d.v) <= 3), at('a decoration has no proper place'));
  if (old.pending) check(now.pending?.kind === old.pending.kind && same(now.pending.sp, old.pending.sp), at('the unopened present is gone'));
  check(now.night === !!old.night, at('day / night changed'));
  check(now.theme === old.theme, at('the place changed'));
  check(now.stars === old.stars && now.rewards === old.rewards, at('stars or presents count changed'));
  for (const [k, val] of Object.entries(old.settings ?? {})) check(now.settings[k] === val, at(`setting "${k}" changed`));
  // loading twice must not change anything any more
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(now)))), now), at('is not stable: loading it a second time changes it'));
  // and it must survive the trip to another device
  const moved = await decodeSave(await encodeSave(now));
  check(moved.dinos.length === now.dinos.length && moved.dinos.every((d, i) => d.sp === now.dinos[i].sp && stageForXp(d.xp) === stageForXp(now.dinos[i].xp)), at('does not survive a transfer link'));
  check(same(moved.decor, now.decor), at('decorations do not survive a transfer link'));
  check(same(moved.open, now.open), at('buttons do not survive a transfer link'));
  check(Array.isArray(now.found) && same(moved.found, now.found), at('the things found with the binoculars do not survive a transfer link'));
}

// what was found with the binoculars is kept (a list of ids; junk in it is dropped), and travels with the save
{
  const s = sanitize({ v: SAVE_VERSION, dinos: [], found: ['turtle', 'moon', 'turtle', 7, null, 'Not An Id', 'x'.repeat(99)] });
  check(same(s.found, ['turtle', 'moon']), `found list is not cleaned up: ${JSON.stringify(s.found)}`);
  check(same((await decodeSave(await encodeSave(s))).found, ['turtle', 'moon']), 'found list does not survive a transfer link');
  check(same(sanitize({ v: SAVE_VERSION, dinos: [] }).found, []), 'a save without a found list does not get an empty one');
}

// the empty-bowl counter (save.know, link field "k") is gone (#81): an old save or an old transfer link that has it still opens
{
  const s = sanitize(migrate({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 20 }], know: { trex: 5, junk: 'x' } }));
  check(s.dinos.length === 1 && s.dinos[0].sp === 'trex', 'a save with the old empty-bowl counter does not open');
  const slim = { v: SAVE_VERSION, n: 2, s: 1, d: [[1, 'trex', 3, 20, 1, 0, 0, 0, 0]], k: { trex: 4 } };
  const moved = await decodeSave('j' + Buffer.from(JSON.stringify(slim)).toString('base64url'));
  check(moved.dinos.length === 1 && moved.dinos[0].sp === 'trex' && moved.stars === 1, 'an old transfer link with the empty-bowl counter does not open');
}

// who is in the park and who is out in the far meadow (#5) is kept and travels with the save: a family of eight keeps all eight
{
  const sp = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus'];
  const s = sanitize({ v: SAVE_VERSION, dinos: sp.map((x, i) => ({ id: i + 1, sp: x, seed: i + 3, xp: 30, in: i < 3, since: i === 0 ? 'soon' : 1765000000000 + i })) });
  check(s.dinos.length === 8 && same(s.dinos.map((d) => d.in), [true, true, true, false, false, false, false, false]), 'who is out in the meadow is not kept');
  check(s.dinos[0].since === 0 && s.dinos[1].since === 1765000000001, `"since" is not cleaned up: ${JSON.stringify(s.dinos.map((d) => d.since))}`);
  check(same(sanitize(migrate({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex' }] })).dinos[0].in, true) && sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex' }] }).dinos[0].since === 0, 'a dinosaur from before the meadow is not in the park');
  const moved = await decodeSave(await encodeSave(s));
  check(moved.dinos.length === 8 && same(moved.dinos.map((d) => [d.in, d.since]), s.dinos.map((d) => [d.in, d.since])), 'who is out in the meadow does not survive a transfer link');
}

// the size he has seen it at ("shown", #40: a growing-up show cut off by a reload comes again) is kept; nonsense is dropped,
// and a save from before it has none (it is then as big as its xp says)
{
  const s = sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 30, shown: 0 }, { id: 2, sp: 'trex', xp: 30, shown: 'x' }, { id: 3, sp: 'trex', xp: 90, shown: 7 }, { id: 4, sp: 'trex', xp: 30 }] });
  check(same(s.dinos.map((d) => d.shown), [0, undefined, 2, undefined]), `"shown" is not kept or cleaned up: ${JSON.stringify(s.dinos.map((d) => d.shown))}`);
}

// photos (#19) live in their own slot; a save file carries them next to the save. The save itself never keeps them,
// and junk in a file's photos is dropped (only JPEG data URLs of a known shape, by dinosaur id)
{
  const { cleanPhotos } = await import(resolve(root, 'src/engine/photos.js'));
  const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(400);
  const file = { v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex' }], photos: { 1: { sp: 'trex', seed: 9, t: 5, src: jpg } } };
  const s = sanitize(migrate(JSON.parse(JSON.stringify(file))));
  check(s.dinos.length === 1 && !('photos' in s), 'a save file with photos does not open as a clean save');
  const got = cleanPhotos({ 1: { sp: 'trex', seed: 9, t: 5, src: jpg }, 6: { sp: 'trex', src: jpg } /* (no seed: whose is it?) */, 2: { sp: 'trex', src: 'javascript:alert(1)' }, x: { sp: 'trex', src: jpg }, 3: { sp: 'T Rex!', src: jpg }, 4: { sp: 'stegosaurus', src: 'data:image/jpeg;base64,' + 'A'.repeat(300000) }, 5: null });
  check(same(Object.keys(got), ['1']) && got[1].src === jpg && got[1].sp === 'trex', `photos are not cleaned up: ${Object.keys(got)}`);
  check(got[1]?.seed === 9, 'a photo loses the seed of its dinosaur');
  for (const junk of [null, 42, 'x', [], { 1: 'no' }]) check(same(cleanPhotos(junk), {}), `junk photos ${JSON.stringify(junk)} are not dropped`);
}

// nonsense in the save slot must never crash the game
for (const junk of [null, 42, 'x', [], {}, { dinos: 'no' }, { v: 99, dinos: [{ sp: 'unicorn' }, null, { sp: 'trex', xp: 'many' }] }]) {
  try { const s = sanitize(migrate(junk)); check(Array.isArray(s.dinos) && s.v === SAVE_VERSION, `junk ${JSON.stringify(junk)} did not become a clean save`); }
  catch (e) { problems.push(`junk ${JSON.stringify(junk)} crashed: ${e.message}`); }
}

if (problems.length) { console.log(`save compatibility: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`); process.exit(1); }
console.log(`ok – ${files.length} old save(s) open in format version ${SAVE_VERSION} with nothing lost`);

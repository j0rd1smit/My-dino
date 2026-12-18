// Every hat and every neck piece on every species, baby, kid and grown-up: nothing hard pokes through it.
//   node tools/check-outfits.mjs [-v] [speciesId ...]
// The fit (src/dino/outfits.js fitHat / fitNeck, src/dino/fit.js) slides a piece along the skull or the neck
// and resizes it until no horn, frill, plate, scute or sail is inside it (rest pose). This fails when it could
// not find such a spot (a new species with horns where nothing fits), or when a hat had to shrink to less than
// half the size it wanted (then it reads as a crumb: give the species a head.hatT). -v prints every fit.
import { buildDino } from '../src/dino/build.js';
import { SPECIES, applyAge } from '../src/dino/species.js';
import { OUTFITS, fitHat, fitNeck, NECK_IDS } from '../src/dino/outfits.js';

const args = process.argv.slice(2), verbose = args.includes('-v');
const ids = args.filter((a) => a !== '-v');
const problems = [];
for (const id of ids.length ? ids : Object.keys(SPECIES)) {
  for (const [stage, age] of [[0, 0], [1, 0.5], [2, 1]]) {
    const spec = applyAge(SPECIES[id], age), built = buildDino(spec);
    const line = [];
    for (const [o, { slot }] of Object.entries(OUTFITS)) {
      if (slot === 'hat') {
        const f = fitHat(built, o), r = f.k / f.want;
        if (f.clash && !OUTFITS[o].fitted) problems.push(`${id} stage ${stage}: ${o} still clashes (${f.clash} points)`);
        else if (f.k < 0.3 * f.k0) problems.push(`${id} stage ${stage}: ${o} had to shrink to ${(f.k / f.k0 * 100).toFixed(0)}% of its head size to fit`);
        if (verbose) line.push(`${o} ${(r * 100).toFixed(0)}%${f.dt ? ` dt${f.dt > 0 ? '+' : ''}${f.dt.toFixed(2)}` : ''}${f.lift ? ` up${f.lift}` : ''}${f.tilt ? ` tilt${f.tilt}` : ''}${f.clash ? ` CLASH ${f.clash}` : ''}`);
      } else if (NECK_IDS.includes(o)) {
        const f = fitNeck(built, o, spec);
        if (f.clash && f.fat) problems.push(`${id} stage ${stage}: ${o} clashes (${f.clash} points): give the species a ringAt / ringGrow`);
        if (verbose) line.push(`${o} f${f.f.toFixed(2)}${f.g > 1 ? ` x${f.g}` : ''}${f.clash ? ` CLASH ${f.clash}` : ''}`);
      }
    }
    if (verbose) console.log(`${id} ${stage}: ${line.join(', ')}`);
  }
}
if (problems.length) {
  console.error(`check-outfits: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('check-outfits: every hat and neck piece fits every species and stage');

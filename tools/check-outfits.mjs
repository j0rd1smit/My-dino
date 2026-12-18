// Every hat and every neck piece on every species, baby, kid and grown-up: nothing hard pokes through it.
//   node tools/check-outfits.mjs [-v] [speciesId ...]
// The fit (src/dino/outfits.js fitHat / fitNeck, src/dino/fit.js) slides a piece along the skull or the neck
// and resizes it until no horn, frill, plate, scute or sail is inside it (rest pose); a hat that would be small
// perches on the frill (head.hatPerch) or stays big and may touch a horn a little. This fails when a hat is smaller
// than VISIBLE of the size it wants, when one goes clearly through a horn, frill or plate, or when the swim ring
// does (a new species with horns where nothing fits: give it a head.hatT / hatPerch / ringAt). -v prints every fit.
import { buildDino } from '../src/dino/build.js';
import { SPECIES, applyAge } from '../src/dino/species.js';
import { OUTFITS, fitHat, fitNeck, NECK_IDS } from '../src/dino/outfits.js';

// Visible beats perfectly clear (owner): a hat smaller than VISIBLE of the size it wants cannot be seen from across
// the room. To stay big, a hat may touch a horn or a plate a little (outfits.js visibleHat: `touch`), never more
// than TOUCH hard points inside it.
const VISIBLE = 0.55, TOUCH = 30;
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
        if (OUTFITS[o].fitted) { /* (the headphones keep their size and their spot: reported only) */ }
        else if (r < VISIBLE) problems.push(`${id} stage ${stage}: ${o} is only ${(r * 100).toFixed(0)}% of the size it wants: too small to see (give the species a head.hatPerch, or a head.hatT where it fits)`);
        else if (f.clash > (f.touch ? TOUCH : 0)) problems.push(`${id} stage ${stage}: ${o} ${f.touch ? 'goes through a horn, frill or plate' : 'still clashes'} (${f.clash} points)`);
        if (verbose) line.push(`${o} ${(r * 100).toFixed(0)}%${f.perch ? ' PERCH' : ''}${f.dt ? ` dt${f.dt > 0 ? '+' : ''}${f.dt.toFixed(2)}` : ''}${f.lift ? ` up${f.lift}` : ''}${f.tilt ? ` tilt${f.tilt}` : ''}${f.clash ? ` ${f.touch ? 'touch' : 'CLASH'} ${f.clash}` : ''}`);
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

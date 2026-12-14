// Debug helper: prints the signed volume of every mesh part of a species.
// Closed parts must be positive (outward-facing triangles); a negative number
// means the winding of that part is inside-out.
//   node tools/check-geometry.mjs [speciesId ...]
import { buildDino } from '../src/dino/build.js';
import { SPECIES, applyAge } from '../src/dino/species.js';

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SPECIES);
for (const id of ids) {
  for (const age of [1, 0]) {
    const built = buildDino(applyAge(SPECIES[id], age));
    const g = built.geometry;
    const vols = [...g.userData.mb.signedVolumes()].map(([k, v]) => `${k}:${v.toExponential(2)}`);
    console.log(`${id} age=${age} verts=${g.attributes.position.count} tris=${g.index.count / 3}`);
    console.log('   ', vols.join('  '));
  }
}

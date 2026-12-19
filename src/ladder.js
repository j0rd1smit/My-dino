// The gift ladder: what the gift boxes hand out, in order. THE place to make the game last longer.
//
// Adding to it needs no save migration (notes/game-loop.md, "Making it last longer"):
// - append new ids at the END only (a park keeps what it has; a finished park, `allDone`, simply
//   gets gift boxes again for the new ones);
// - append the same ids at the end of LINK_IDS in engine/save.js (`npm run check` says so if you forget);
// - every later gift costs the last of STAR_STEPS (game.js), so each one adds a steady few minutes.
// The test scenario "everything" (dev/scenarios.json) unlocks the whole ladder with "*": nothing to update there.

/**
 * Gift boxes hand these out in this order (outfits, places, decorations and toys, mixed).
 * The first three open a button each: `look` is the child's own binoculars (and with them the
 * dinosaurs' pair in the dress-up box, #48: two gifts that looked alike confused a child), the first hat
 * brings dress-up, the first decoration brings the place tray (notes/game-loop.md).
 * The species' favourite things (the pond among them) are not in here: those are earned by
 * a dinosaur growing up (dino/favourites.js).
 */
export const UNLOCK_ORDER = [
  'look', 'cowboy', 'flowerbed', 'trampoline', 'beach', 'shades', 'pinwheel', 'scarf', 'crown', 'stick', 'mushrooms', 'snow', 'flower',
  'medal', 'tophat', 'sandcastle', 'desert', 'stars', 'snowman', 'cap', 'flowers', 'rainbow', 'propeller', 'pirate',
  // milestone 4 (#106), APPEND ONLY from here: a park at rung 24 goes on at 25. An outfit and a decoration in turn.
  'cape', 'lanterns', 'chef', 'fossil', 'hearts', 'swing', 'viking', 'waterfall', 'wings', 'hedge',
  'frisbee', 'drum', // (#107: toys come one at a time, at most three lie in the park)
  'wizard', 'birdbath', 'bellcollar', 'kite', 'windmill', 'bunnyears', 'tent', 'headphones', 'bowtie', // (second block: an outfit, a decoration, a toy in turn)
  'perch', // (#110: a Pteranodon comes to sit on it)
  'beanie', 'sunflowers', 'snorkel', 'tugrope', 'fountain', 'firehelmet', 'sombrero', 'train', 'swimring', 'minivolcano', 'unicorn', // (third block: the tug rope is the toy, #107)
  'bigball', 'sandpit', // (toys come last, owner December 2026: once everything else is his, a big ball to pass and a sandpit to dig in)
  'seesaw', // (a seesaw for two, or for one and him, December 2026)
];

/** A scenario's unlock list: "*" stands for the whole ladder (dev/scenarios.json), the rest as written. */
export const expandLadder = (list) => (Array.isArray(list) && list.includes('*') ? [...new Set([...UNLOCK_ORDER, ...list.filter((u) => u !== '*')])] : list);

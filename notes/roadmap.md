# Roadmap

## Status

Playable end to end and deployable as a static site.

Done:

- 8 species, 3 growth stages each, procedural models, skins, rig and animation
- park with 4 places, day / night, food (4), toys (ball, bubbles, dance music)
- tap / pet / follow-the-finger / call (button or microphone)
- stars → presents → eggs (pick + hatch) and gift boxes (22 unlocks: 12 outfits, 3 places, 7 decorations)
- 9 decorations to put in the park (tap them: balloons pop, pond splashes, pinwheel spins…)
- dress-up with 15 pieces in 3 slots
- album, spoken names and facts (EN / NL), grown-ups panel
- save in localStorage, transfer by link / QR / file
- pointing-hand hints for the first steps (no text)
- PWA (installable, offline), smoke test (20 checks; also runs against the live page), toddler mash test (`tools/monkey.mjs`)
- automatic deployment of `main` to GitHub Pages, version stamp in the grown-ups panel

## Not verified on real hardware yet

Everything was developed against headless Chromium with software WebGL. To check on a real
tablet and phone:

- frame rate with 6–8 grown dinosaurs (the adaptive quality code lowers pixel ratio, then
  shadows; see `Game._lowerQuality`)
- how the synthesised voices and music actually *sound* on tablet speakers (levels were only
  checked numerically)
- speech synthesis voice quality for Dutch on iPad / Android
- microphone call threshold in a real living room (`Mic.update`)
- iOS Safari: audio unlock on first tap, safe-area insets, add-to-home-screen

## Ideas, roughly in order of value

1. More species: Diplodocus, Pachycephalosaurus, Iguanodon, Allosaurus, Dilophosaurus,
   Compsognathus; flying and swimming ones need new locomotion (Pteranodon, Mosasaurus).
2. Park / album toggle once there are more dinosaurs than fit (`save.dinos[].in` is already
   in the save; the album card would send one home or call it in).
3. Bath time (mud puddle → bubbles and a shower; the `shiver` emote exists already).
4. More decorations, and ones the dinosaurs use (slide, sand pit, mud puddle).
5. Richer dino-to-dino play: tag, tug of war, babies following adults.
6. Named dinosaurs (recorded by a parent with the microphone instead of typed).
7. Feathers on the raptor's arms and tail; Parasaurolophus crest colour.
8. Photo button (save a picture of the dressed-up dinosaur).

## Known rough edges

- The album portraits of long-tailed species are small in their cards.
- Dress-up close-up of the Brachiosaurus is far away because it is so tall.
- Dinosaurs crowd in the middle after a call; they spread out again by themselves.
- Phone portrait: the park is limited by the screen width, so the lower third is empty grass.
- Trays with many pictures scroll sideways; a toddler may need to be shown that once.

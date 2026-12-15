# Roadmap

## Status

Playable end to end and deployable as a static site.

Done:

- 8 species, 3 growth stages each, procedural models, skins, rig and animation; reviewed and
  reworked for realism and for a three-year-old's eye (`notes/model-review.md`)
- park with 4 places, day / night with a bed for everybody, food (4), toys (ball, bubbles to
  chase and pop, dance music, trampoline, fetching stick)
- tap / pet / follow-the-finger / call (button or microphone); pinch or wheel to zoom
- a close-up visit with one dinosaur: stroke, tummy rub, tricks, hand-feeding
- squabbles that end with friends; a small bump or the sniffles, healed with a plaster or a
  spoon of syrup in the visit (grown-ups can switch it off)
- binoculars: look around the park and find the Pteranodon, the dragonfly, the volcano
- stars → presents (they fly out of the star meter) → eggs (a nest of three: pick + hatch)
  and gift boxes (25 unlocks: outfits, places, decorations, two toys)
- 9 decorations that can be dragged anywhere, up to three of each, tidied into a toy box
- dress-up with 16 pieces in 3 slots
- growing up as a little show; album, spoken names and facts (EN / NL, language follows the
  device), grown-ups panel with start-over
- save in localStorage with versioned migrations and a backup; transfer by link / QR / file
- pointing-hand hints for the first steps (no text)
- PWA (installable, offline), smoke test (45 checks; also runs against the live page),
  toddler mash test (`tools/monkey.mjs`, `CARE=N` for frequent squabbles and ouches)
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
- two real fingers: the pinch zoom, dragging decorations, looking around with the binoculars
  (all were driven with synthetic touch / mouse events only)
- whether a real three-year-old reads the storm clouds, the pink bump and the plaster bubble
  the way the notes hope

## Ideas, roughly in order of value

1. More species: Diplodocus, Pachycephalosaurus, Iguanodon, Allosaurus, Dilophosaurus,
   Compsognathus; flying and swimming ones need new locomotion (Pteranodon, Mosasaurus).
2. More to find with the binoculars: a long-neck herd on the far hills, a sea reptile off the
   beach, a nest with a Pteranodon chick, something different in every place; a page in the
   album for what has been found. Tilting the tablet to look around (device orientation;
   needs a permission prompt on iOS).
3. Park / album toggle once there are more dinosaurs than fit (`save.dinos[].in` is already
   in the save; the album card would send one home or call it in).
4. Bath time (mud puddle → bubbles and a shower; the `shiver` emote exists already).
5. More decorations, and ones the dinosaurs use (slide, sand pit, mud puddle).
6. Richer dino-to-dino play: tag, tug of war, babies following adults; squabbles *about*
   something (both want the same ball).
7. More doctor play: a thermometer, a bandage on a leg after a tumble.
8. Named dinosaurs (recorded by a parent with the microphone instead of typed).
9. Photo button (save a picture of the dressed-up dinosaur).

## Known rough edges

- The album portraits of long-tailed species are small in their cards.
- Dress-up close-up of the Brachiosaurus is far away because it is so tall.
- The Brachiosaurus is so tall that the camera steps back for it (everybody else gets smaller).
- The scarf is a fat tyre on the Ankylosaurus.
- Through the binoculars a tree can hide the dragonfly; "found" does not test for that.
- `/my-dino/` (lower case) is a 404 on the live site: the repository is called `My-dino`.
- Phone portrait: the park is limited by the screen width, so the lower third is empty grass.
- Trays with many pictures scroll sideways; a toddler may need to be shown that once.

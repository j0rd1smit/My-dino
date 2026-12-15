# Model review (December 2026)

Two independent reviewer agents looked at still pictures of every species (the sheets
that `dev/review.html` draws, plus in-game screenshots) and were asked to be adversarial.
One judged paleontological correctness, the other judged what a three-year-old would
actually see. This file is the checklist that came out of it. Tick things off here when
they are fixed, and re-run a review after big changes to the models
(how: see "Re-running a review" at the bottom).

Status marks: `[ ]` open · `[x]` done · `[~]` partly / deliberately different (say why).

## A. What a three-year-old sees (readability reviewer)

1. [~] **Feelings live only in the jaw angle.** At game size a head is ~60 px (tablet) or
   15–30 px (phone) with a 5–8 px eye: no face can be read. The child sees two states,
   mouth shut and mouth open. → Carry every feeling with whole-body pose, movement, a
   symbol above the head and a sound. Eyes ~1.5× bigger (2× on babies), dark lid / brow line.
   *Model half done:* eyes ~1.45× bigger (babies more), lids in the face colour with a dark
   lash rim, `brow` slants the lid. Whole-body feelings, symbols and sounds are game work (emotes.js).
2. [ ] **Cross / sad / ouch misfire.** Ouch looked like happy, cross like a smirk, sad like
   "looking at the ground". Wanted:
   - ouch: flinch-hop, eyes squeezed shut, sore leg up, pulsing pink star on the sore spot
     (where the plaster goes), short yelp, limp;
   - cross: turns its back, stomps, head low, thick slanted brow, grey scribble cloud, grumble;
   - sad: neck and tail droop, sits, moves slowly, blue tears or a small rain cloud, whimper.
3. [ ] **Dinosaurs pile up.** They overlap into one two-headed animal; a T. rex jaw over a
   smaller dinosaur looks like biting. → keep about one body length apart, spread across the
   screen, never idle overlapped.
4. [~] **The heroes are the dullest things on screen.** Props are saturated, dinosaurs are
   olive and brown (five green/olive species; several brown ones). → one fixed, saturated
   signature colour per species, spread around the hue wheel and away from grass green,
   with a pale belly; mute the props. (The teal Stegosaurus with orange plates works.)
   *Dinosaurs done:* one saturated palette per species (table in dino-builder.md), individual
   variation cut to a whisper, pale bellies. Muting the props is world work, not done.
5. [ ] **Too small in frame.** The herd fills ~30 % × 25 % of a tablet while the lower third
   is empty grass. → closer, lower camera (dinosaurs ~60 % of the width); on a phone follow
   the touched dinosaur. (Owner also asked for zoom control.)
6. [x] **Sleep looks awake, fallen or lifeless.** Brachiosaurus sleeps neck-up, Stegosaurus
   nose-planted with its rump up, Velociraptor and Spinosaurus rigid with limbs hanging
   (dead-bird look); shut eyes are skin-coloured bulges. → curl up, head resting on the
   ground or tail, dark curved lash line, slow breathing, Zzz, soft snore.
   *Done:* lying is solved per build (`_solveLie`): belly down, legs and arms folded, neck laid
   on the ground and curled, tail curled round, dark lash line, slow deep breathing.
   (Zzz and snore are the game's.)
7. [x] **Eating swallows the head.** Triceratops, Ankylosaurus, Parasaurolophus tuck the head
   under the chest (headless lump); crest / frill go through the ground; Brachiosaurus neck
   curls into a hook. → limit the neck bend, dip the shoulders / bend the front legs;
   Brachiosaurus eats from above.
   *Done:* eating is solved per build (`_solveEat`): the snout never points further down than
   ~46°, shoulders dip and front legs bend, Brachiosaurus lowers its neck in one even arc.
8. [x] **Mouth interiors.** Roaring Brachiosaurus and Ankylosaurus are see-through (sky
   through the head). Interior is a dark maroon tray; long crimson lower jaws look like
   blood; the yawn gapes wider than the roar; carnivores show a tooth row when calm.
   → close the cheeks, light pink with a rounded tongue, cap the gape (~30°), fewer and
   blunter teeth.
   *Done:* throat wall and cheek webs close the head, light pink inside with a rounded tongue,
   gape capped at ~32° (`head.jawOpen`), few blunt teeth set inside the lip; plant-eaters none.
   T. rex and Spinosaurus still show a few blunt teeth when calm (on purpose: it is their look).
9. [x] **Signature features fade when young or seen off-side.** Baby Stegosaurus plates are
   small spikes (hedgehog), Ankylosaurus club and armour are faint (hippo / tortoise), the
   Parasaurolophus crest is an antenna, the raptor is a small brown T. rex. Bodies are
   plank-thin, so from the front and above most species are the same striped stick.
   → exaggerate signatures 1.5–2×, keep them large on babies, widen torsos ~1.5×.
   *Done:* flat kite plates, pale keeled scutes + double-size club, thick bright crest, feathers,
   banded sail, solid frill; all kept large on babies; torsos 1.25–1.45× wider.
10. [~] Small confusions: the pale shoulder patch looks like a plaster; sitting is nearly
    identical to standing; quadruped legs are jointless pillars; the Parasaurolophus crest
    shows a jagged flap at its base when roaring; the thought-bubble leaf is pale on pale;
    the pointing hand can aim at empty grass; the "call" button reads as a speaker (mute?).
    *Done:* shoulder patch gone (limbs take the flank colour), crest grows out of the forehead
    (no flap). *Partly:* quadruped legs have a clearer knee / elbow bend but are still simple
    tubes; sitting was left as it is (rump down like a dog). *Not model work:* bubble leaf,
    pointing hand, call button.

Per species at game size: T. rex yes (needs its own colour) · Triceratops yes at
three-quarter, with effort side-on (frill is a paper-thin disc) · Stegosaurus grown-up yes,
young with effort · Brachiosaurus yes (take it off grass green, bigger head and eyes) ·
Ankylosaurus **no** (brown lump: double the club, bold pale armour) · Parasaurolophus with
effort (crest 2–3× thicker, swept back, bright) · Velociraptor with effort (feathers,
own colour, ~1.3× size) · Spinosaurus yes side-on (thicker, brightly banded sail).

Keep: side silhouettes of grown-up Stegosaurus, Brachiosaurus, Spinosaurus; round amber
eyes with a highlight; baby proportions of T. rex, Triceratops, raptor, Parasaurolophus;
ground shadows; big picture-only buttons; head and tail as mood cues (right idea, needs
ten times the amplitude).

## B. Correctness (paleontology reviewer)

1. [x] **Velociraptor has no feathers** while the game says "Velociraptor had feathers".
   → feathered body outline, wing feathers along the forearms, feather fan on the tail end,
   soft head crest instead of spines.
   *Done:* wing feathers on the forearms, banded tail fan, feather mane along neck and back,
   blue head plume; ginger over white; scale 0.9 → 1.15. (The mane still reads a little
   saw-toothed from the side.)
2. [x] **Triceratops frill, head and tail.** Frill is a thin vertical fan behind a small
   head (frilled-lizard ruff). Head + frill ≈ 22 % of length (should be ≈ 30 %); tail ≈ 47 %
   and needle-pointed (should be under a third, thick, drooping). → a solid shield growing
   out of the skull roof and sweeping back ~45° over the neck; bigger head; halve the tail;
   a real hooked beak.
   *Done:* solid shield frill (46° sweep, red rim, spots, studs), head 24 % of the length and
   ~35 % with frill, tail 45 % → 35 % from the hip joint (thick, drooping), hooked beak.
3. [x] **Spinosaurus is the pre-2020 version.** → tall flat-sided, newt-like tail fin; longer,
   lower sail with a flatter top from shoulders to past the hips; much stouter arms with big
   claws.
   *Done:* deep flat-sided paddle tail, long low sail from shoulders to past the hips with
   orange / red bands, stout arms with big claws.
4. [x] **Velociraptor has no sickle claw.** → one large curved claw on the inner toe, held
   raised; two toes carry the weight.
   *Done:* `foot.sickle`: inner toe held up with a big curved claw, two toes on the ground.
5. [x] **Ankylosaurus stands too tall, armour does not read.** → legs about a third shorter,
   belly near the ground, body wider and flatter; rows of large pale keeled scutes plus
   neck half-rings; thick tail base, straight stiff rear half, club carried low (the tail
   must not curl up when roaring).
   *Done:* hips 19 % lower and belly clearance 30 % less (same leg bones, more bent), body
   25 % wider and flatter, rows of cream keeled scutes, neck half-rings, flank spikes, thick
   tail base, `tailStiff`, club 2× and low (`tailLiftK` keeps it down when roaring).
6. [x] **Eating pose** (same as A7).
   *Done,* see A7.
7. [x] **T. rex is too slender.** → chest ~1.5× wider and deeper, heavy thighs and calves,
   deep tail base, arms moved to the front of the chest below the neck base, fewer and much
   bigger teeth, deeper skull with brow ridges.
   *Done:* chest 1.4× wider and deeper, heavy thighs, deep tail base, arms at the front of the
   chest, five big blunt teeth a side, deeper skull with brow ridges (`lumps`).
8. [x] **Parasaurolophus crest and bill.** Crest kinks steeply up (reads as a horn). → crest
   continues the snout–forehead line backwards in one curve, ~20° lower; broad flat duck
   bill; deeper flat-sided tail. Should run on two legs (its fact says it can).
   *Done:* thick magenta crest in one curve from the snout line, broad flat bill, deep tail;
   `gait.runUp`: it walks on four legs and rears up to run on two.
9. [x] **Hole through the head when roaring** (same as A8).
   *Done,* see A8.
10. [~] **Babies carry adult ornaments.** Baby Parasaurolophus has a tube crest (should be a
    low bump), baby Ankylosaurus has a club (grew late), baby raptor and T. rex are naked
    (hatchlings were probably downy). Reduced horns, plates and sail are right.
    *Done:* baby Parasaurolophus has a low bump, baby Ankylosaurus a tiny knob (armour stays),
    baby raptor is feathered. *Not done:* baby T. rex has no down (kept scaly so that it does
    not blur with the raptor at game size).

Further: Stegosaurus plates are puffy tulips (should be thin flat kites, small on the neck),
torso slightly shallow, tail base thin · Brachiosaurus should clearly be the biggest animal
(bulk and length), shoulders-above-hips slope more obvious, domed forehead, nostril on the
snout · sleeping theropods: fold the forelimbs instead of letting them hang · too small to
judge: hand orientation (palms inward) and finger counts.
*Done (December 2026):* plates are thin flat kites, small on the neck, deeper torso and tail
base · Brachiosaurus is the longest and tallest (scale 1.72; Spinosaurus 1.42), shoulders
well above the hips, domed forehead, nostril on the snout · lying theropods fold their arms.
*Open:* hand orientation and finger counts.

Facts to change:
- [x] Spinosaurus "could swim" is disputed → "Spinosaurus spent lots of time in the water." /
  "Spinosaurus was heel vaak in het water."
- [x] Parasaurolophus "lived in big herds" → "probably lived in herds" /
  "leefde waarschijnlijk in kuddes".
- [x] Velociraptor "very fast runner" → "Velociraptor had a big curved claw on each foot." /
  "Velociraptor had een grote kromme klauw aan elke voet."
- [x] Dutch: Triceratops "een groot nekschild"; Ankylosaurus "een knots aan het eind van zijn
  staart"; T. rex "heel kleine armpjes".

Keep: horizontal backs, tails off the ground, upright limbs; T. rex two fingers and scaly
adult skin; Stegosaurus 17 plates in two staggered rows, four tail spikes, low front and
high hips; Brachiosaurus neck carriage; Ankylosaurus head horns and two-lobed club;
Triceratops horn placement; Spinosaurus short legs and long snout; Velociraptor low snout
and stiff tail.

## Re-running a review

1. `npm start`, then render the sheets: open `dev/review.html` (or screenshot each block of
   it with Playwright: one PNG per `.tiles` block keeps the pictures large enough to judge).
2. Add in-game screenshots (`tools/play.mjs … shot:name`) at tablet and phone size: the
   reviewers found the biggest problems there, not in the close-ups.
3. Start two fresh agents that have not seen our own opinion of the models, give them only
   the picture folder, the audience and the brief ("mostly realistic, readable for a
   three-year-old, nothing shocking"), ask for a ranked list with the image that shows each
   problem and a concrete fix in terms of shape / colour / pose. Do not tell them what we
   think is wrong.

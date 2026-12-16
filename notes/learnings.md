# Learnings & gotchas

Add to this list whenever something surprising costs time.

## Tooling

- Headless Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL2.
  `tools/shot.mjs` already passes them. Rendering is slow (software) but accurate.
- three r187 no longer ships a minified single-file build. `vendor/three.min.js` is
  `three.module.js` + `three.core.js` bundled with esbuild (see architecture.md).
- `THREE.PCFSoftShadowMap` was removed in r187 (falls back to PCF with a warning) and
  `THREE.Clock` is deprecated in favour of `THREE.Timer`.
- Use `python3` + PIL (available) to montage several screenshots into one sheet before
  looking at them — far fewer round trips.

## Geometry

- Triangle winding is easy to get wrong in hand-rolled lofts. `MeshBuilder.grid()` gives
  outward faces when the ring frame satisfies `right × up = tangent` (rows advance along the
  tangent, columns go from `up` towards `right`). `fan()` faces the tangent direction (end
  cap); pass `flip` for a start cap.
- `node tools/check-geometry.mjs` prints the signed volume of each closed part; negative =
  inside-out. Open sheets (palate, teeth) are not meaningful there — check those by eye.
- UV seams: duplicate the seam vertices but weld normals by position (MeshBuilder does this
  per "part"), otherwise a shading crease appears along the seam.
- The skull and lower jaw share one smoothing part so the cheek seam disappears; the jaw is
  slightly narrower towards the front so a lip line stays visible.
- The neck must *tuck into* the skull (last tube rings shrink) or a fin of neck skin pokes
  out behind the head.
- Limbs borrow the body's texture coordinates near the top (side projection) so stripes run
  across the thigh instead of stopping at a visible seam.

## Game layer

- **Camera framing decides how big the dinosaurs feel.** The first version sized the paddock
  for eight adults and a lone baby was ~60 px on a tablet. Now `World._layout()` sizes the
  paddock from the herd and fits the camera to it. A small node script that sweeps
  fov / pitch / bounds and prints pixels-per-metre was quicker than eyeballing screenshots.
- A tray that opens *above* the bar forces the camera to zoom out (or covers the front of
  the park). Unfolding the tray inside the bar costs no screen space.
- Fire HUD buttons on `pointerdown`, not `click`: small children press, hold and smear.
  Tray items use pointer capture: release on the button = use, drag onto the canvas = place.
- A second small WebGL renderer for thumbnails is simpler than render targets (same tone
  mapping and colour space as the game, just `drawImage` its canvas). Geometries and
  materials can be shared between renderers.
- Reward scenes happen on a "stage" just outside the paddock ellipse: actors can never walk
  through it, and the others line up at the edge to watch.
- `Actor` clamps softly to the paddock (`lerp` towards the clamped point) so a baby hatched
  on the stage, or a shrinking paddock, never teleports anybody.
- On unload the game saves. Anything that replaces the save and reloads (import, reset, the
  test harness) must first set `game.persist = () => {}` or the old state wins.
- Headless software rendering runs at a few fps and game dt is clamped, so game time runs
  slow in tests. `?fast=N` steps the simulation N times per frame; `?q=1` stops the adaptive
  quality code from reacting to the slow renderer.
- Web Audio can be sanity-checked headlessly by hanging an `AnalyserNode` on the output and
  reading peak / RMS while a sound plays (no ears needed to catch silence or clipping).
- The microphone hears the game's own roars. `AudioSys.loudUntil` marks when the game is
  being loud and `Mic.update(dt, muted)` ignores input during that time.
- **iOS only counts `pointerup` / `touchend` / `click` as a user gesture**, not `pointerdown`.
  The start button therefore starts on release, and `Game.start()` keeps global listeners
  that call `audio.unlock()` and `speech.prime()` on every release (cheap, idempotent).
  `speechSynthesis` additionally wants one utterance spoken inside a gesture before timed
  ones work (`Speech.prime()` speaks an empty one). Not yet confirmed on a real iPad.
- `speechSynthesis.cancel()` directly followed by `speak()` drops the new utterance in some
  browsers: cancel only when something is speaking, and speak after a short timeout.
- **Ids are one namespace across outfits, places and decorations** (`save.unlocked` and
  `UNLOCK_ORDER` are flat lists). A decoration called `flowers` silently collided with the
  `flowers` necklace; it is `flowerbed` now. Check all three catalogues before naming.
- Anything a child can repeat for a reward will be repeated forever: feeding a dinosaur that
  is already full made stars rain. Rewards are only paid when the action met a need
  (`wasFull` in `Actor`), plus a per-kind cooldown.
- Decorations stand on fixed spots on the back rim, outside the walkable ellipse: nothing
  to aim, nothing to collide with, and the front of the park stays free for fingers.
  `Decor.spot()` derives the spot from the paddock bounds, so they slide when the herd (and
  with it the paddock) grows.
- The pointing hand (`Hud.pointAt`) replaces every text hint. A hint is shown until the
  child actually did the thing once (`save.tips`), not just once.
- **Test like the audience plays.** `tools/monkey.mjs` sends random taps, smears, long
  presses and 3–5 finger "whole hand" presses through CDP touch events, then checks for page
  errors, NaN positions, dinosaurs outside the park, needs out of range, and that the game
  gets back to normal play. Watching its log also shows traps: the album stayed open for
  dozens of random touches because only a small X closed it (now: bigger X, and a tap on the
  dimmed park around a sheet closes it).
- Playwright closes the browser when the node process gets SIGTERM (e.g. from `timeout`),
  which shows up as "Target page, context or browser has been closed" in the middle of a
  script. It looks like a page crash and is not one. Budget ~2 s per action instead.
- **A cloud agent session cannot switch GitHub Pages on**: the Pages settings API is not
  reachable from the session (403 from its proxy), and `actions/configure-pages` can only
  enable Pages with a personal token, not the workflow's own. The owner flips
  Settings → Pages → Source once; everything after that is automatic.
- "Stale-while-revalidate" made a new deploy show only on the *second* visit, which is
  confusing when somebody is following progress on the live page. Network-first with a short
  time limit keeps offline play and shows new versions at once. Tested by registering the
  worker by hand on localhost (the game itself only registers it on https), cutting the
  network in Playwright (`context.setOffline(true)`), and by changing a file on disk and
  checking that the next load has it.
- A 404 for an optional file is logged by the browser as a console error, and the smoke test
  counts console errors. Optional files (`version.json`) therefore exist in the repo with a
  placeholder instead of being "maybe there".
- **Pages deploy flakes seen on day one.** (1) `deploy-pages` failed with "No artifacts named
  github-pages were found" half a second after `upload-pages-artifact` succeeded: the
  artifact list lags behind the upload. The workflow now pauses 10 s and tries a second
  time after 45 s. (2) "Re-run failed jobs" then failed with "Multiple artifacts named
  github-pages": each attempt uploads again and the old one is still there. The artifact
  name now contains `github.run_attempt`, so re-runs work.
- Read a failed job with `gh api repos/<owner>/<repo>/actions/jobs/<job id>/logs` and grep
  for `##[error]`; job ids come from `…/actions/runs/<run id>/jobs` (re-runs:
  `…/runs/<run id>/attempts/<n>/jobs`).
- **A grid of `aspect-ratio` cards collapses in a short container.** On a phone the album's
  rows squashed into each other: an auto row may shrink to the cards' minimum height, which
  for an aspect-ratio box is ~0. Fix: `grid-auto-rows: max-content; align-content: start`
  plus `min-height: 0; flex: 1` on the scrolling grid. Always screenshot overlays at
  390×664 and 740×320 (a phone *with* browser bars), not only at full-screen sizes.
- CSS `vmin` / `100vh` describe the screen without the phone browser's bars. Size from
  `innerWidth` / `innerHeight` instead (see "Screen size" in architecture.md).
- A test that forces a state ("fill the meter now") must first look whether normal play
  already got there; after re-pacing, the smoke run had earned its first present by itself.

## Tests that only fail in CI (December 2026)

The deploy machine renders several times slower than a developer machine, and the smoke test
runs the game at eight times speed. Three failures that never showed locally:

- **Same-frame reads.** `item.consume()` sets `gone`; the item leaves `items.foods` on the
  next `Items.update`. A test that reads the list right after the click sees the old list on
  a slow machine. Filter on `!gone`, or wait for a frame.
- **Things that settle.** A sleeper is *drawn* to its bed over a moment; "state is sleep" is
  true before "is on the bed". Wait for the end state, do not sample it.
- **A scripted aim against a helper.** Setting the binoculars' yaw by hand while the glass
  still holds on to a dinosaur: the glass pulls back before the camera has turned. Give the
  script what a finger has (`lookout.idle < 0`).

When a step fails in CI only: make `check()` print what it saw (its third argument), push,
read the job log (`gh api repos/<owner>/<repo>/actions/jobs/<id>/logs`). Guessing costs a
ten-minute round trip each time.

## The tap that closes a page lands on what is behind it

`onPress` fires on `pointerdown`. If that closes an overlay, the same touch's `pointerup` and
`click` go to whatever is underneath: on the start screen that started the game. Keep the
thing underneath deaf for ~400 ms after closing (`#start.reading` in `src/main.js`).

## The idle clock is only reset by real touches

`game.idle` (close-ups shut after 40–45 s of nothing) is reset by `pointerdown` and, since
December 2026, by `setMode`. Code or a test that opens a close-up without a touch used to
inherit a stale clock and the close-up shut at once.

## Search engines read the page after the scripts ran

`document.title = t('title')` at boot quietly replaced the descriptive `<title>` with "My
Dino" before a crawler looked. Anything a script overwrites in the `<head>` is what gets
indexed. The address of the site is needed absolute in only a handful of tags (canonical,
`og:url`, `og:image`, hreflang, JSON-LD, sitemap): keep it in one constant
(`tools/make-meta.mjs`) and generate those, or the next rename misses one.

## Pictures for sharing: pose, do not wait

A good still does not happen by itself: dinosaurs wander, graze with their heads down and the
overview camera is far away. Set positions and headings by hand (three-quarter views), give
them `lookTarget = camera.position`, zoom in (`world.zoom`), render at twice the size and
scale down. Emotes (`cheer`, `giggle`) close the eyes or open the mouth mid-frame; a calm idle
frame looked friendlier. The recipe is in architecture.md ("Being found").

## A test step that waits for the game, not for the clock (December 2026)

Two more CI-only failures had the same root: the test set something up and then looked in
the same breath, while on the slower CI machine the game had moved on. A dinosaur that had
just started a little gesture (`emote`) counts as busy, so `canPoop` said no; a dinosaur
walked in front of a nest between "this nest is free to touch" and the touch. Fixes that
held: make the stage quiet first (stop gestures, clear the hand, clear old piles), verify
with the game's own picking (`game._ray` + `items.pick` / `_pickActor`) that a touch at that
spot reaches the thing, and when a touch can still lose a race, wait for its effect and try
again a few times instead of failing on the first miss.

## A picture of a long animal: frame a part, not the whole (December 2026)

`Icons.dino` fitted the whole bounding box in a square, so a long tail decided the size: a
T. rex covered 8 % of its album card, the head was a few pixels. Now the frame is the box from
one body radius behind the hips to the snout, trimmed to at most 1.15 : 1 either way (the tail
side goes first, for a tall animal the feet): 23–37 % for every species and stage. The same
picture is the name plate and the close-up button, so those got readable too. To judge all of
them at once, draw every `icons.dino(sp, 7, stage)` into one canvas in the page and save it
(count the opaque pixels per picture: a number says more than "looks small").

## Binoculars: the tree line decides what can be seen (December 2026)

- **From a small park the trees hide almost everything behind them.** With one baby the
  camera stands at about (0, 3, 7). The tree wall then covers everything lower than 0.15–0.27
  rad (9–15°) above the horizon: the middle hills and the feet of the far mountains are only
  seen through gaps. With a big family the camera stands at (0, 6–8, 14–20) and looks over the
  trees. Something far must therefore either be in the sky, stand higher than about 0.3 rad
  seen from the small park (the nest rock is 15 m tall for that reason, the long-necks walk
  on a 14 m ridge), or choose its place by asking `World.blocked()` (the plesiosaur, the
  perches behind the fence).
- **A visibility map is quicker than screenshots.** In the page console, for a camera point
  `from`: for pitch from 0.42 down to −0.12 and yaw from −1.3 to 1.3, print `#` when
  `game.world.blocked(from, pointAt(34 m))`, `h` when blocked before 75 m, `.` otherwise.
  One glance shows the tree line and the gaps for that place and park size.
- **The overview never shows the horizon**: its top edge is the trunks of the back trees
  (z ≈ −7). Only the strip between the fence and the trees is visible there, and only at the
  back (the sides are cut off just outside the fence). That strip is where small sights go
  if they should liven up the park. The decorations use the first metre behind the fence
  (`REACH` in decor.js), so the perches stand two metres out.
- On the beach the water starts at z = −12 and the hills at about z = −22: the "sea" a
  child sees is a lagoon between the palms, 25 m away. A plesiosaur further out is never seen.
- **One mesh, two legs: shear it.** A pair of legs that swings around the hips is a shear
  matrix on one mesh (`swingLegs` in sights.js): the feet move, the hips stay. Good enough
  for anything with pillar legs seen from afar, and one draw call instead of two bones.
- A test that aims the binoculars in a loop must not reset `lookout.aim` each time: that
  restarts the recognise timer and nothing is ever found.

## What the first scheduled adversarial review taught (15 December 2026)

- **Rules that live in one place are not rules.** "Never more than two things asked at once"
  was checked only where new wishes start; piles and squabbles came from other code that
  never asked. When a note says "never", grep every place that can start the thing.
- **Count where the stars come from, per source.** Each free-play kind had its own sensible
  cool-down, but with six kinds and five dinosaurs they added up to more than the wishes.
  The pace tool showed it (an ignoring child got as many gift boxes as a keen one) and nobody
  read the table that way: compare the profiles against the design goal, not just the minutes.
- **Anything paid before a scene must be finished in the save before the scene.** The gift
  box was taken out of the save when it opened, but its contents were handed out at the end
  of the animation: a reload in between lost it. Keep the saved state until the effect has
  happened.
- **"Who gave it" must not be inferred from a field that other code also sets.** The squabble
  set `forActor` to hand the snack over, and the eat code read `forActor` as "the child gave
  this". Mark the source explicitly.

## Things a dinosaur uses (favourite things, December 2026)

- **A dinosaur cannot leave the paddock ellipse, and decorations stood outside it** (on the
  rim). Anything a dinosaur must reach has to be kept inside (`INSIDE_IDS` in decor.js).
- **One size never fits.** An adult Spinosaurus is 4.7 m long and its head is 2 m in front of
  its feet; the pond is 1.7 m. "Head over the water" was impossible, so the fish jumps to the
  mouth instead. A tall tree for the Brachiosaurus needed leaves at three heights (mouth at
  1.5 / 2.4 / 3.7 m). Measure `reach`, `mouthPos()` and `radius` of baby, kid and adult first.
- **The lying pose lays the neck out flat**: an adult raptor "hiding" in the grass had its head
  on the lawn a metre outside it. Sitting with the head tucked (`sit` + `headDown`) is compact.
- **Decorations are turned towards the middle of the park** (`Decor._turn`, up to 90° at the
  front): a log's ends are wherever `axisOf(it)` says, not along x.
- **A small animal behind a thing is invisible** from the game camera: the Parasaurolophus
  baby tooted at the far end of the log, hidden by it. Put the actor on the child's side.
- **Emotes write `hopY` after the state did** (hop, cheer, giggle): played on a rock they drop
  the dinosaur to the ground for their length.
- A reward scene's screenshots are easiest with the others parked and `world.focus()` on the
  thing; a nest or present that is due lands in the middle of the picture otherwise (give the
  save a baby so no egg is due).

## A sound you cannot hear here: give the owner a test page (December 2026)

The container has no speakers and no Mac, so "a loud pop after the voice, only in Firefox on
a Mac" (#36) cannot be reproduced here. Rather than guess at a fix, `dev/tts.html` (deployed
with the site) has one button per suspect: the game's speed and pitch, plain settings, with
and without Web Audio running, the cancel-then-speak path, the silent warm-up. The owner
clicks through it on the machine where it happens; the answer says which line to change.

## "Small on a big screen": measure the share, then ask what binds (December 2026)

The owner saw the park as small on a 16-inch laptop. A script that draws the walking ellipse
and reports its share of the screen (and where its front and back edges land) made it a
number: 18–24 % on every screen, back edge at half height, front edge on the buttons. That
said which constraint was binding (the front) and which had slack (the top), so the fix was
the aim point, not a bigger park. First try minimised the distance to the aim point, which
moved with the aim: it "improved" the number while the camera stayed put. Optimise the
quantity you care about (distance to the park), and keep the before/after pictures side by
side.

## The far meadow: a lane through the trees, and a camera that must not breathe (#5, December 2026)

- **The tree ring hides the far hill from a small park.** The meadow dinosaurs stand on the
  long-necks' ridge; from a phone's camera a visibility map along the ridge (every 2 m, three
  heights, `World.blocked` from `camBase`) was mostly zeros, in patches that changed per
  theme. Moving the dinosaurs would not do (the ridge is the only far hill), so the world now
  keeps a narrow **lane** free of palms and conifers towards `MEADOW_AT`. To leave every other
  tree where it was, each tree is built as before (same random numbers drawn) and then its
  triangles are cut off again (`buf.pos.length = o.i0`) when it stands in the lane. Test the
  **crown**, not the trunk: a palm planted 3 m from the lane still covers it with its leaves
  (use the occluder ball's centre and radius). Looks like a natural clearing.
- **Count the ones walking out in the herd size.** The paddock (and so the camera) follows
  the herd; when the leaver left `actors` at once, the camera zoomed in during the goodbye
  and out again when the new one came. Walkers count in `_herdChanged`; the herd changes when
  one comes in and when one has finished walking out, so a swap is one small change.
- **A walk that can always finish.** Every leg of the walk through the gate jumps to its
  point after 25 s. The walkers are `frozen` (the paddock clamp, needs and taps leave them
  alone), so nothing in the park can hold them back or send them somewhere else.
- **Put the gate where every screen sees it.** At 190° (straight left) the gate was half off
  the edge of a phone; 166° (left, a little towards the back) is in the picture at 844×390,
  1180×820 and 1728×1000 – but **not on screens held upright** (the review found it at x 23 of
  390 px, and x 55 of 768 px; see the issue tracker). Earlier wording claimed every
  size. Check a new thing at the fence at 844×390, 1180×820, 1728×1000 **and 390×844, 768×1024**.
  Fixed in #55: the angle now comes from the screen's shape (115° upright, 166° wide). A table of
  the gate's screen point (and a point 4 m out) for every angle 100…166° at all five sizes chose
  the numbers in one run; screenshots only confirmed them.
- **A test that finds a meadow dinosaur** aims the glass at it (`fov` 9, `lookout.idle` low so
  the drift does not take over) and waits for `lookout.said` to have its `far:<id>`, never for
  a fixed time (they are built lazily and settle on the ridge first).

## Rain, mud and thirsty flowers (#9, #10, December 2026)

- **See-through sprites that overlap show every circle's edge.** The first rain cloud was five
  sprites of one puff picture; where they overlapped it looked like a heap of soap bubbles.
  One sprite with the whole cloud painted into one canvas (grey belly first, white tops over
  it) is smooth and one draw call.
- **Size and place sky things from the screen, not in metres.** The park camera on a phone
  held sideways is only about 2 m up, on a tablet 3 m, upright 6 m: a cloud at a fixed height
  (or a fixed share of the park's width) was above the picture on one and covered the trees
  on another. Now its middle is put a quarter from the top of the screen with the overview
  camera (`camBase`, `baseFov`), its size is a share of the visible height at that distance,
  clamped so all of it stays on screen.
- **Light colours on a light lawn disappear.** Rain drawn as thin white streaks was invisible
  on the grass; wider streaks (a tenth of the picture instead of 7%) with 90% opacity read as
  rain without adding drops. Mud the colour of wet earth vanished on the orange Triceratops
  and the red T. rex: it has to be darker than any skin (chocolate brown), a bit bigger, and on
  the **cheeks** too, because the close-up looks a dinosaur in the face and the flank patches
  hide behind a frill.
- **"Thirsty" reads from the shape, not the colour.** Tinting a material colour multiplies the
  vertex colours: the heads go darker, not duller. What says "droopy" is the head hanging down
  (1.6 rad, past horizontal), the stem leaning, and the head a quarter smaller; the colour is
  only a help. The difference shows best next to the watered state (upright, bigger, bloom).
- **A decoration with moving parts needs separate meshes, not one soup.** The flower bed was
  63 meshes before; as 7 stem meshes + 7 head meshes (one shared head material per bed, so it
  can fade) it is 14 draw calls and every head can hang on its own.
- **Anchors on the body come cheap from `surface(s, θ)`** in build.js: it gives the skin
  point, its normal, the ring size and the bone weights at any spot along the spine, so a new
  thing that sits on the skin (mud patches) is a list of `(s, θ)` pairs and needs no per-species
  tuning.
- **A pid file can name the wrong process.** `node tools/serve.mjs & echo $! > pid` recorded
  the shell's pid, the old server kept port 8132, the new one died with EADDRINUSE, and the
  tests ran against the old snapshot (`game.weather` undefined). Check what is on a port with
  `/proc/<pid>/cwd` before trusting a pid file, and look for EADDRINUSE in the server's log.
- A test that needs a dinosaur to do something by itself "when it is next at a loose end"
  (wallow in a puddle) can reset that one cool-down inside the `until` expression it polls:
  no waiting for a random turn, and the real decision code still runs.
- "…and gets up again when the close-up ends" failed once in three smoke runs: at `?fast=8`
  the watcher was released to `idle` and, before the test's next look, sat down again by
  itself (an ordinary idle sit). The check now reads the state in the same tick as
  `hud.closeTray()` (it closes the close-up synchronously). A check of "not in state X" after
  an `until` races any state the game can also pick by itself.

## Four adversarial reviews at once, and a merge of two helpers (December 2026)

The owner asked for parallel work and regular adversarial reviews. Two helpers built #5 and
#9/#10 in worktrees while the main session built #43–#46 and #50; four fresh reviewers (one per
feature set, plus one for the menus) got the code and the notes, not our conclusions.

- **Every reviewer found real bugs the smoke test passed over.** 119/119 green on each branch,
  yet: a dinosaur sent out 0.2 s after he answered its wish, tricks at double speed (a second
  `_trickStep` call slipped in), circles of petting that spun the dinosaur, a stroke with the
  catch ball in the hand that ended the close-up, a crash when a second puddle was made, a
  dropped ball that bounced back into the park. Green tests check what we thought of; the
  reviewers try what a child does. Keep doing it after every larger feature.
- **A reviewer's "notes that are not true" list is as valuable as its bug list.** Each of the
  four found two to six statements in notes/ that the code did not back (often a claim
  tested at three screen sizes but written as "every size"). Write the condition into the note.
- **Merges of parallel branches hide meaning conflicts.** Git merged most of it cleanly; the
  real work was where two features meet: the sponge, the toothbrush, tricks and the catch ball
  must put each other away; `_trickGesture` must ignore the sponge; the park cap's walkers must
  not be picked to fetch. Read each side's new "who is busy" rules against the other's.
- **A page error in the smoke test needs its stack and the step it followed** (now recorded:
  `pageerror` keeps the first three stack lines and the last check's name). The first sign of the
  puddle crash was one unexplained "reading 'x' of null" in a 136-check run.
- **Check a moving thing after it has settled.** "Brought back to the front" was read in the
  instant of the drop, the ball still at the mouth. Wait for it to land and roll, and say in the
  failure message where everything was (state history, positions).
- **Wall-clock gesture limits fail headlessly**: Playwright mouse moves take ~250 ms each in
  software WebGL. Test gesture recognisers with synthetic paths fed straight in.
- **The merged game is busier, and the test's "nothing else happens" assumptions broke one by
  one** (a dozen runs to green). With more to do, a dinosaur grows sooner (the present waiting
  was a nest of eggs, not a gift box), a trick wish can be the one that starts the grow-up show
  (frozen, zoomed in: rightly no close-up then), a ball-wisher walks to the ball and kicks it
  before a slow flick lands (helped itself: no star), a pile lies under the ball, a dinosaur
  walks in front of the nest between "this spot is free" and the touch. Each looked like a game
  bug at first; one was (a wish the child had answered with the ball could still run out before
  the fetch paid it: a given wish no longer expires). Recipe: put in the failure message what
  ended the thing (wrap the function, keep four stack lines), then hold still exactly what the
  check is not about (`actT`, `idleFor`, an xp cap) instead of waiting longer.
- **Check the rule once, directly, and the flow end-to-end loosely.** "The one in longest
  leaves" is checked by calling `_leaver`; the album-tap swap then only checks that somebody
  else walked out, because at the moment of leaving a busy one is rightly passed over.
- **A button that pops in starts at size zero** (`.arrive`: `scale(0)` with `backwards`), so a
  touch in its first frames hits nothing. Locally the test was always late enough; on CI it
  tapped the watering can at once, twice in a row, and the merged game's deploy was blocked.
  Wait for the `arrive` animation to finish (`getAnimations()`) before touching a new button.

## Writing smoke steps: fast and deterministic (CI review, December 2026)

In 25 hours CI ran 52 times (45 pushes on one day). The smoke test grew from 68 s to 6
minutes, and the test job failed its first attempt 20 times. About one of those was a real
game bug; about 15 were the test racing the game on a slower CPU; the rest flaked on code that
had passed before. The automatic retry rescued 4 runs and doubled 16 (57 of 233 test minutes).
A real bug caught in run 41 went live in run 42 with the same code, because that run was lucky.
The root cause: game time follows the frame rate (`dt = min(0.05, frame)` × `fast`), while the
test waits in wall time, and 116 `Math.random` calls are unseeded. A software-WebGL runner at
5 fps runs the game at about 2× real time where a laptop runs 8×.

- Wait in game time: `game.advanceUntil(cond, maxGameSeconds)` steps the simulation inside
  the page. Timeouts in game seconds are the same on every CPU. Polling is for the DOM only.
- `?seed=N` for repeatable randomness, `?calm=1` for a quiet park. Switch on only what the step
  tests.
- Sections start from a fixture save and run alone (`node tools/smoke.mjs <section>`). A
  failure ends its section, not the run.
- Budgets: a step ≤ 5 s, a section ≤ 30 s, the CI smoke ≤ 90 s. Wait timeouts are 3–5 times
  the normal time, never a flat minute.
- Read the effect, not the same frame. Wait for a popping-in button's animation. Check that a
  touch reaches the thing (`game._ray`). Feed gestures as synthetic paths. No `waitForTimeout`
  without a comment.
- A new feature gets a full-suite section, not a CI step. CI's short smoke only grows by
  "a new screen opens and closes".
- No retries. A flake is filed as a `bug` and fixed in the test (or the game).
- Billing fact: standard GitHub-hosted runners are free for public repositories (0 billable
  ms over all 52 runs, per `…/actions/runs/<id>/timing`). The reasons to stay lean are latency,
  false alarms and session time, not the bill.

## The menu redesign's review (#52, December 2026)

- **A button that shows a face must open that face.** The door drew whoever stood nearest
  when an event last fired, but opened whoever stood nearest at the tap: they walk, so it went
  to somebody else. A picture on a button is a promise; keep the thing it shows (`doorActor`).
- **Old fixes outlive their reason.** `hint` folded open trays "because a tray hides the other
  buttons". With pockets nothing is hidden any more, and the fold only snatched a pocket away
  while he was choosing. When a layout changes, re-read every workaround that names it.
- **Hidden layout reads as zero.** At night the ledge is `display:none`, so the bottom inset
  measured 24 px and a rotation then parked the camera behind the ledge for the morning. Keep
  the last real measurement for anything sized from an element that can disappear.
- **Floating buttons need a no-fly zone.** The watering can, placed beside the flowers, landed
  on an open pocket's pictures; it now hides while a pocket is open.

## He chooses who stays (#59, December 2026)

- **Stage a moment in the real game before building it.** The design sketches for the
  choosing were real frames: a save with the right family, the dinosaurs posed by hand, and the
  game's own `fx.bubble`, `fx.badge`, `hud.pointAt` and `_goOut` called from the page. An hour,
  no new code, and the owner saw what it would look like (and one gap showed at once: the
  `meadow` symbol existed only as SVG for the album; `Icons.symbol('meadow')` drew an empty
  canvas inside the bubble).
- **A test that taps twice can be overtaken by the rule it is not about.** The second tap
  looked for a free spot (another dinosaur stood in front) while the 20 s "he did not choose"
  clock ran at eight times speed: the rule sent the wrong one out and the check failed. Hold
  the clock that the check is not about (`keep.t = 0` while looking), and record what the tap
  did (wrap `keep.keep`) instead of reading state that the next frame may have cleared
  (`keep.end()` empties `kept` the moment the last one is decided).
- **A tap that finishes the choosing ends it in the same frame.** Code that reads "is it
  kept?" after a tap must also accept "the choosing is over"; the smoke test now logs keeps.
- **The review of #59 found the choosing broke at its edges, not in its middle.** The happy
  path (one hatch, he taps) was right; what was wrong: a second hatch while choosing made the
  "decided" branch send dinosaurs out at once, skipping the reward hold the old rule keeps; the
  deciding tap was cut off by the goodbye in the same frame; the close-up "kept" whichever
  dinosaur the door had picked (after the menu redesign that is not his choice); the album
  open over the park did not pause it; a call-in got no moment for "Rex is home!". Rule: a
  new path that sends dinosaurs out must pass every gate the old path has (hold, comers,
  walkers in), and an answer to a tap needs a beat before the next event.

## The ball's sizes (#63, December 2026)

- **A size that is fitted per scene is a size change the player sees.** The ball was 0.36 m on
  the ground, `head × 0.42` (down to 0.13 m) in a mouth, and a third of the head (shrunk further
  near the camera) in the close-up. Each choice looked right in its own screenshot; the owner,
  watching one ball go from a kick to a mouth, saw it jump. One constant (`BALL_R`) and the scene
  adapts instead: the camera steps back for catch, a small head noses the ball instead of
  carrying it.
- **In the close-up perspective does the work a size cheat did.** A 0.44 m ball in front of a
  baby's 2.5 m close-up is 30 % of the screen; moving the hand further along the way to the
  snout and widening the shot for catch keeps it at about a fifth, without touching its size.
- **Swiftshader runs game time slower than wall time** (`dt` is capped at 0.05 s and frames are
  slow), so a screenshot "1 s after the toss" catches the ball much earlier in its flight. Wait
  for a game state (`ball.phase === 'hand'`), not for milliseconds, before a screenshot.

## The trampoline as an obstacle (#69, December 2026)

- **A push alone is not an obstacle.** Walking straight at the trampoline and being pushed out
  by `(overlap) × dt × 6` each frame settles at an overlap of about speed / 6: a running dinosaur
  sank half a metre in (measured: 0.49 m of a 0.85 m mat). Steer round it first (aim past its
  edge), and push firmly as the last word, *after* the fence clamp, or the fence squeezes the
  walker back in.
- **Check the way round fits.** In a one-baby park (about 2.3 × 1.5 m) a 1.7 m trampoline can
  close the whole depth; aiming past an edge outside the fence left a dinosaur pressing against
  the rim until its walk timed out. When neither side has room for its body, it hops across.
- **"It is mine" must say how.** `actor.toy` is not always cleared (a tap or a test's `stop()`
  leaves it), so "toy === the trampoline" let a walker treat it as its own and press into it.
  Exemptions check the state as well (`_myTurn`).

## A speak trick and a picture that waits (#71, #77, December 2026)

- **A sound effect drawn at the camera is a wall.** The first speak waves flew along the head's
  direction, which in a close-up points at the camera: three arcs grew until they filled the
  screen. Project the direction off the camera axis before using it on screen (`Fx.calls`).
- **A queued action races the frame that frees it.** "Remembered and done right after" runs one
  frame after the bite is swallowed; a test that checks the moment the food is gone sees
  nothing yet. Wait for the queue to be empty (`!visit.later`), not for the busy thing to end.

## Ball play (#68, December 2026)

- **Lining up a dinosaur behind a ball is most of the work.** "Walk to the spot behind the
  ball, face the way it should go" failed in every way in a small park: the spot was past the
  fence (it pressed against it for ever), it walked round the ball and back (target, then turn,
  then target again), the turn put the ball behind it and the kick went off its tail, and the
  first kick direction pointed at the edge. What holds: with the nose at the ball only turn;
  give up on a spot it is not getting closer to (0.8 s); check the ball is at the nose before
  the kick; choose directions with room to roll (`room()`), rather on than back.
- **"Near" for a dinosaur is the snout, not the body.** A kid triceratops' reach is over a
  metre; "body within reach + 0.35" let it kick a ball half a metre past its nose. The friend's
  passes and the kick checks measure from `mouthPos`.
- **Another dinosaur's script can end yours.** A friend coming to greet ends with
  `other.setState('idle')` on whoever it meets, unless that one is `busy`; a new long state has
  to be in `busy`, or it is cut off by the first passer-by (seen in the first run).
- **Give the test a handle on chance.** `game.ballChoice` fixes bring / play / friend and the
  moves, so a smoke step tests each path in one go instead of hoping the dice fall right.


## The ball branch's adversarial review (#63, #68, #69, #71, December 2026)

- **Where a gesture starts decides what it is.** "A swipe in the close-up throws the ball" also
  caught the child stroking the head next to a caught ball, and a small stroke threw it and
  ended the visit. What holds: only a swipe that starts on the ball throws, a touch on the
  dinosaur is always a stroke (it wins where they overlap), the hand is held beside the dinosaur
  and not over it (`_overActor` casts a few rays round the ball), and a throw needs a real
  swipe (0.15 of the shorter side, or a fast one). The dinosaur looks at the ball, so its head
  follows the ball: checking the side again as strictly as it was chosen made the ball hop from
  side to side, and a finger aimed at it landed where it had been. Choose generously, move only
  when it is well over the dinosaur, and then further out on the same side.
- **A picture dragged a little is a tap.** The drag ghost starts after 28 px, so "dropped on the
  park throws" also threw on a wobble over the tray. Drop only counts past a real distance, and
  never for a dinosaur that could not catch it (sore, eating, medicine, ball in the air).
- **Every "push the target out of X" needs a clamp after it.** `goTo` pushed targets off the
  trampoline but not back into the park, so a carry walked into the fence for 16 s, the ball
  stayed "thrown" and was fetched again, for ever. `_reachable()` does both, and every target in
  ball play goes through it. A timeout is not a fix either: a carry that stops getting closer
  (1.2 s) now drops the ball where it is and is thanked as if it reached home.
- **"Ends when X" must be checked for every X.** Ball play ended on its own close-up but kept
  playing through another dinosaur's: `lost()` checks the game mode, not the actor.
- **A big dinosaur's trick needs the camera.** The speak call tipped a grown-up T. rex's head
  out of the close-up and the arcs ended up in a corner. Ease the camera back while the trick runs,
  tilt big heads less, and draw the arcs only when the mouth is on screen. Screen shake for a
  sound is too much.
- **A remembered action belongs to someone.** The queued picture (#77) remembered only what to
  do, so after a switch it fired on the next dinosaur. Keep the actor with it and forget it when
  that dinosaur leaves.

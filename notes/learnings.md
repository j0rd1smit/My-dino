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

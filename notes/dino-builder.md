# The procedural dinosaurs

There are no model files. A species is ~60 lines of numbers in `src/dino/species.js`;
`build.js` turns them into a skinned mesh, `skin.js` paints it, `model.js` rigs and animates it.
Look at results with the lab: `/dev/lab.html?s=trex&stage=2` or `?all=1&stage=0`
(`&pose=walk|run|roar|sleep|lie|sit|eat|look|happy|turn&t=2`).

## Conventions

- Dino-local axes: **+Z forward, +Y up, +X left**. Units are "design units", multiplied by
  `spec.scale` and by `WORLD_SCALE` (model.js, 0.72) to get metres in the park.
- All bones are axis-aligned in the rest pose, rotation order `YXZ`. Pitch = rotation about X:
  **positive rot.x tips the forward part down**. A forward leg swing is negative rot.x; a
  tail lift is positive rot.x on tail bones.
- Mesh groups: `0` skin (painted texture + scale bump), `1` hard parts (horns, claws, teeth,
  plates; vertex colours only).

## Spec → mesh (`build.js`)

1. **Body tube**: `spec.spine` is a list of stations `[z, y, halfWidth, halfHeightUp, halfHeightDown?]`
   from tail tip to neck end. A Catmull-Rom spline through them is lofted with superellipse
   rings (`spec.sq` = squareness). `spec.hip` / `spec.chest` are station indices; bones are
   spread over tail / spine / neck (`spec.bones`). Skin weights blend between the two nearest
   bones by position along the spline.
2. **Head**: `spec.head.st` stations from skull back to snout tip, split into skull and lower
   jaw at the mouth line (`head.mouth`), with palate, tongue-coloured mouth floor, optional
   teeth, beak, nostrils. Skull and jaw share one smoothing part; the last two neck rings
   tuck inside the skull.
3. **Limbs**: `spec.hind` / `spec.fore` = joint position, segment lengths and rest angles,
   radii, foot type (`toes` or `stump`). Each limb is a tube with its own bones; theropod
   hind legs have three segments (thigh, shin, metatarsus).
4. **Extras** (`spec.extras`): horns, frill, plates, tailSpikes, club, armor, sail, crest,
   fins, quills. They address the spine by station index (`f0`, `f1`).
5. **Derived data** returned for the rig: `dims` (length, height, hipY, chin, bodyR, …),
   `legs`, `eyes`, `chains`, and `anchors` for outfits (`hat`, `glasses`, `neck`, `back`).

`node tools/check-geometry.mjs [species]` prints the signed volume per part (negative =
inside-out winding).

## Skin (`skin.js`)

A 512×256 canvas per individual: back → flank → belly gradient from one of the species'
palettes (chosen and slightly shifted by the individual's `seed`), then a pattern
(`stripes`, `spots`, `blotches`, `bands`, `none`), speckles, beak / nostril / eye shadow.
`uv` maps around and along the body; `uv1` carries a tiling Voronoi scale bump.

## Babies (`applyAge`)

`applyAge(spec, age)` morphs the adult spec (age 1) towards a hatchling (age 0): bigger head
and eyes, shorter snout, neck and tail, chubbier body and legs, stubby horns / plates / sail,
and scale ×0.5. Stages: 0 baby (age 0), 1 kid (0.5), 2 adult (1). Growing = rebuild the
model at the next stage (`Actor.growTo`).

## Rig and animation (`model.js`)

`update(dt)` each frame:

1. Smooth every pose channel towards its target (`RATE` table = responsiveness).
2. **Gait** from `speed` and `turn`: stride frequency and length, duty factor, foot paths
   with lift; hips bob and sway. Feet are planted with 2-bone IK (theropods solve a third,
   controlled metatarsus segment). Quadrupeds trot (diagonal pairs).
3. **Spine**: a small sagittal FK chain hips → spine → chest → neck → head adds `bodyPitch`,
   breathing, `headDown` (reach to the ground: the needed angle is found by bisection when
   the model is built so the chin lands on the floor), `sit`, `crouch` (lying down).
4. **Look-at**: `lookYaw` / `lookPitch` are shared out over neck and head bones; `eyeLook`
   shifts the pupils (eye texture offset).
5. **Tail**: travelling wave plus `tailWag` and `tailLift`.
6. **Face**: blink timer, `lidU` / `lidL` eyelids (hemispheres), `jaw`.
7. Squash and stretch (`squash`), `wiggle`, `shake`, `nod`, `armWave`.

Emotes (`emotes.js`) and actor states only ever write targets, e.g. happy =
`tailWag 1, lidL 0.6, jaw 0.35`. Emotion must read from far away: tail, eyelids, mouth,
hops and thought bubbles carry it.

## Adding a species

1. Copy the closest species in `species.js`, change the spine stations, head, limbs, extras
   and palettes; add `diet`, `likes` (food ids it eats), `voice` (a preset in audio.js).
2. Check adult and baby in the lab, all poses; run `check-geometry.mjs`.
3. Add its name and three true, friendly facts to `i18n.js` (EN and NL).
4. Nothing else is needed: eggs, album, thumbnails and outfits pick it up automatically.
   Hats fit through `head.hatT` (where on the skull the hat sits) if the default looks off.

## Outfits (`outfits.js`)

Built procedurally at "unit head" size and fitted with the anchors from build.js, so every
piece fits every species. Three slots: `hat`, `eyes`, `neck`. `applyOutfit(model, outfit)`
re-attaches after a rebuild (growth). To add one: a builder function + an entry in
`OUTFITS` (+ `UNLOCK_ORDER` in game.js if it should come out of a gift box).

# Design

## Audience

A 3-year-old boy who loves dinosaurs and knows their names. He cannot read, taps imprecisely
(often with several fingers or a resting palm), has a short attention span and delights in
cause-and-effect. An adult is usually nearby but should not be needed.

Inspirations named by his uncle: Nintendogs, Tamagotchi, Zoo Tycoon.

## Pillars

1. **Every touch does something delightful.** Tap the ground, a dino, an egg, the sky —
   something reacts with motion and sound within 100 ms.
2. **Nothing can go wrong.** No death, no sickness, no sad spiral, no timers, no "wrong"
   answers. Needs only ever make a dino *ask* for something (thought bubble with a picture).
   Coming back after a week = happy, slightly hungry dinos. Wrong food = a funny head shake.
3. **Real dinosaurs.** Proportions, posture and features follow real animals so he
   recognises them (and learns), but eyes are enlarged and expressive so feelings are readable.
   Dinosaurs are always friendly with each other — meat eaters eat steaks from the tray, never friends.
4. **No reading.** Pictures, motion and sound only. Words (species names, facts) are *spoken*
   with the browser's speech synthesis and shown big for adults.
5. **Collect and grow.** Eggs → hatch → baby → kid → adult. Caring earns stars; a full star
   meter delivers a new egg or a gift box (hat, toy, scenery) to open.

## Core loop

```
care for dinos (feed / pet / play / wash / sleep)
        │  each action → hearts + a star flies to the meter + growth points
        ▼
star meter full → 3 eggs appear → pick one → tap-tap-tap → it hatches (random new species)
        │                          or a gift box → new hat / toy / decoration
        ▼
more dinos that play with each other → more to care for → …
```

## Interactions (all work with a sloppy finger)

| Gesture | Result |
| --- | --- |
| Tap a dino | It reacts (hop, roar, spin, giggle…), becomes the "selected" dino |
| Rub a dino | Petting: eyes close, purr, hearts |
| Touch / drag on the ground | Dinos look and run after the finger |
| Tap a food in the tray (or drag it in) | Food drops in; dinos that like it run over and eat |
| Tap ball / bubbles | Toy appears; dinos chase it. Tap the ball to kick it, pop bubbles |
| Tap the moon | Night falls, everyone yawns and sleeps; tap the sun to wake them |
| Shout / call (microphone, optional) | All dinos come running and answer |
| Tap wardrobe | Dress the selected dino: hats, glasses, scarves |
| Tap scenery button | Change the place (jungle, beach, snow…) and decorations |

## Toddler-UX rules

- Touch targets ≥ 64 px, generous hit areas on 3-D things (spheres, not exact meshes).
- One level of menus only: a bar of categories, each opens one tray of pictures.
- No double-tap, long-press, pinch or precise drag is ever *required*.
- Multi-touch and palm rests must never break anything.
- Parent-only things (language, transfer, reset) sit behind a hold-to-open gate.
- No external links, no ads, no purchases, nothing that leaves the page.
- Browser gestures are disabled (zoom, pull-to-refresh, text selection, context menu).

## Safety / emotional rules

- Dinosaurs never die, get hurt, get sick, fight, or look frightened or angry.
- Carnivores are goofy and gentle. Roars are playful and volume-limited.
- Neglect has no penalty. Needs bottom out at "would like some food", never lower.
- Night is cosy (fireflies, moon, lullaby), not dark-scary.
- No flashing, no sudden loud sounds. Master volume is capped.

## Educational hooks

- Realistic silhouettes and features; correct diets (herbivore / carnivore / fish-eater).
- Species name spoken at hatch and on the info card, in English or Dutch.
- One spoken fun fact per species; babies look like babies.

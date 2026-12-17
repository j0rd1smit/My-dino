# My Dino 🦖

A gentle dinosaur pet game for a three-year-old dinosaur expert. Pick an egg, help it hatch,
and look after whoever comes out: feed them, cuddle them, play ball, dress them up, put them
to bed. Care earns stars, stars bring presents, presents bring new eggs, hats and places.

- **No reading needed.** Every button is a picture; names and facts are spoken (English or Dutch).
- **Nothing can go wrong.** Nobody dies, gets hurt or is sad. Everyone is friends.
- **Real dinosaurs.** Eight species with believable shapes, three ages each, correct diets.
- **Private.** A static page: no accounts, no servers, no API keys, no tracking. Works offline.

Built with three.js. Models, textures, animation, sounds and music are all generated in the
browser – there are no asset files.

## Play

Open the page on a tablet or phone and tap the big play button.

| | |
| --- | --- |
| Tap a dinosaur | it reacts and says who it is |
| Rub a dinosaur | cuddles |
| Hold a finger on the ground | everybody follows |
| 🍖 | food – each dinosaur only eats what its kind ate |
| ⚽ | ball, bubbles, dance music |
| 🎉 hat | dress-up |
| 🏞 | change the place, put decorations in the park |
| 🌙 / ☀️ | bedtime / morning |
| 📣 | call everyone |
| 🐾 | album of all species |
| ⭐ top left | fills up as you care; when full a present drops into the park |

### For grown-ups

Hold the small gear (top right) for a second: language, sound, music, spoken names, calling
the dinosaurs by voice (microphone loudness only – nothing is recorded), full screen, moving
the park to another device and starting over.

**Moving to another device:** open the grown-ups panel and scan the QR code with the other
device (or copy the link / save a file). Progress is stored in the browser of each device.

**Trying a situation without playing up to it:** https://jordismit.com/my-dino/dev/scenarios.html
has ready-made parks (a full valley, a waiting nest, night, everything unlocked, an old save …),
each with a QR code to scan with the tablet. They play in a separate test slot: the real park is
never touched.

**How long it lasts:** measured before the new gifts of December 2026, about **2½ to 5 hours of play** until
everything was unlocked; with the first new block a child who answers every wish now needs about 3¾ hours
(the others were not measured again yet). Before: about
2½ hours for a child who answers every wish, 4½ for one who answers half, 5 for one who mostly
ignores them. On the way: all 8 species have hatched after 1 to 1¾ hours, all 24 gifts are
there after 2¼ hours (keen) to 5 (ignoring), and every dinosaur is grown up after 2½–4½ hours
(dinosaurs only grow in the place he is playing in). In 15 minutes a day that is 1½ to 3 weeks.
After that no more gift boxes come, and the park is a place to care for and play with the
family he has. Measured with `node tools/pace.mjs 300 1` (simulated children playing in 5-minute
sessions and moving between the places, December 2026, one run each); a real child may well be
slower. The aim is about 10 hours for a keen child, by adding more that arrives over time
(milestone "4 · Longer play", #112).

**Install as an app:** "Add to Home Screen" in Safari or Chrome. It then runs full screen
and offline.

## Run locally

```sh
npm start          # http://localhost:8123 – that is all the game needs

# only for the tests and screenshot tools:
npm install && npx playwright install chromium
npm run check                 # quick source check, no browser needed (also runs before each deploy)
npm test                      # headless smoke test (server must be running)
node tools/monkey.mjs 200     # "toddler test": random taps, smears and whole-hand presses
```

There is no build step: the repository is the site.

## Publish on GitHub Pages

Every push to `main` is checked and published by `.github/workflows/deploy.yml`.

One-time switch: repository **Settings → Pages → Build and deployment → Source:
"GitHub Actions"**. Then push (or re-run the workflow from the Actions tab). A minute
later the game is at `https://<user>.github.io/<repository>/`.

- The version that is live is shown at the bottom of the grown-ups panel (commit and time).
- A new version shows on the next visit; without a connection the saved copy is used.
- `dev/review.html` on the same site is the review sheet: every species, age, pose and face as
  still pictures, for giving feedback on the models. `dev/lab.html` is the live 3-D viewer.

## For developers

Read [`notes/README.md`](notes/README.md) first – the `notes/` folder holds the design
decisions, the architecture, how the procedural dinosaurs work, lessons learned and the
roadmap.

## Licence

See [LICENSE](LICENSE). Third-party: three.js (MIT), qrcode-generator (MIT) in `vendor/`.

## For parents

The game has no words in it. [GUIDE.md](GUIDE.md) explains what the pictures mean and how to play it together (English and Dutch); the same page, with pictures, is inside the game: on the start screen and at the top of the grown-ups panel (hold the gear). A page with pictures is also published next to the game: [`about/`](about/index.html) (English) and [`about/nl/`](about/nl/index.html) (Dutch).

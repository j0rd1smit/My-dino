# My Dino

A gentle dinosaur pet game for a 3-year-old. Static site (three.js, no build step), hosted on GitHub Pages.

**Read `notes/README.md` first.** The `notes/` folder is the project memory: design
decisions, architecture, how the procedural dinosaurs work, hard-won learnings and the
roadmap. Keep it up to date whenever you learn something or make a decision — future
sessions rely on it instead of re-deriving things.

**The backlog is the GitHub issue tracker** (how it works: `notes/roadmap.md`). Issues
labelled `task` are ready to build; issues labelled `idea` are rough thoughts and must not be
built until they have been turned into tasks. `notes/state.md` says what is in the game
today — keep it true in the same commit as any change a player would notice, and close the
issue from the commit (`Closes #N`).

Working agreement (asked by the owner, December 2026): **work on `main` and push there
often.** Every push to `main` is published to GitHub Pages by `.github/workflows/deploy.yml`,
so `main` must always be playable: run `npm run check` and `npm test` before pushing.
Live page: https://jordismit.com/My-dino/ (see "Deployment" in `notes/architecture.md` for how to verify a deploy).

**Watch CI after every push** (owner, December 2026: "keep your eyes on the CI/CD"): a red
run blocks the deploy, so the live page silently stays on an old version. Check the run
(`gh api repos/j0rd1smit/My-dino/actions/runs?per_page=3`), read the failing job's log, and
fix it before starting the next feature. A step that fails only on CI is usually a test that
races the game: reproduce it with `CPU=4 npm test` (see `notes/learnings.md`).

**Adversarial reviews, regularly** (asked by the owner, December 2026): after every larger
feature, and at the start of a session that follows several feature sessions, have a fresh
reviewer (a sub-agent that gets the code and the design notes, not your conclusions) try to
break what matters most: the core loop (`notes/game-loop.md`: can a child get stuck, nagged,
or rewarded for the wrong thing?), saves and migrations (can progress be lost?), the
toddler rules (anything that needs reading, precision, or can fail?), and the assumptions in
the notes (is each still true in the code?). Also run `node tools/pace.mjs` and
`node tools/monkey.mjs`. File what survives as issues labelled `bug` (or `needs-owner` for a
design question), fix the ones that need no decision right away, and note in
`notes/learnings.md` what the review taught.

Quick start:

- `npm start` serves the repo on http://localhost:8123 (no build; plain ES modules).
- `node tools/shot.mjs '/dev/lab.html?all=1' out.png` takes a headless screenshot (software WebGL).
- `npm run check` is the fast browser-free check (syntax, imports, offline file list, EN/NL keys); the deploy runs it too.
- `npm test` runs the Playwright smoke test (server must be running).
- `node tools/pace.mjs 30 2` plays 30 minutes as a keen, a casual and an ignoring child and prints the minutes to every milestone (fast, no drawing).
- `node tools/monkey.mjs 200` mashes the screen like a toddler (taps, smears, whole hands) and checks the game survives; slow (~2 s per action in software WebGL).
- The audience cannot read: never add UI that needs reading, failing, or precise touches.

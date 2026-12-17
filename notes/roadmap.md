# Roadmap and backlog

**The backlog lives in the issue tracker:** https://github.com/j0rd1smit/my-dino/issues
This file only explains how to read it. Do not keep task lists here; they go stale.

- What the game is today: [state.md](state.md)
- Where it is going and why: [game-loop.md](game-loop.md)

## Tasks and ideas are different things

| Label | Means | Who may work on it |
| --- | --- | --- |
| `task` | Ready to build. The issue says what, why, where in the code and how to tell it is done. | Any agent or person, without asking. |
| `idea` | A rough thought. Not agreed, not specified, maybe never. | Nobody builds it. Discuss it in the issue; when it is agreed, rewrite it as a `task` (or split it into several). |
| `needs-owner` | A question only the owner can answer. | The owner. Until then the recommended answer in the issue is what the code does. |
| `bug` | Something is broken. | Anybody. |
| `on-device` | Needs a real tablet, phone or child; a machine cannot check it. | The owner (or whoever has the device); write what you saw in the issue. |

Quick links:
[ready tasks](https://github.com/j0rd1smit/my-dino/issues?q=is%3Aopen+label%3Atask) ·
[ideas](https://github.com/j0rd1smit/my-dino/issues?q=is%3Aopen+label%3Aidea) ·
[waiting for the owner](https://github.com/j0rd1smit/my-dino/issues?q=is%3Aopen+label%3Aneeds-owner) ·
[to try on a real device](https://github.com/j0rd1smit/my-dino/issues?q=is%3Aopen+label%3Aon-device)

## Order

Milestones say what comes first:

1. **Core loop v2** — wishes, giving things to one dinosaur, eggs from growing, buttons that
   arrive one by one, a park that never gets crowded, a guide for parents.
2. **More to care for** — washing, poop, watering, favourite places, more one-on-one play.
3. **Later** — agreed in principle, not next (more species, more to find, …).
4. **Longer play** — toward about 10 hours of focused play until everything is unlocked
   (owner, December 2026, #101 → #112): a longer gift ladder, more toys with a cap on toys in
   the park, tricks learned while growing, more to find, visitors, two new species, dinosaurs
   playing together. New things arrive a little at a time. Rejected for now: a second
   generation, rare eggs, party surprises, seasons, walks.

Within a milestone, lower issue numbers first unless an issue says it depends on another.

## Working on an issue (for agents)

1. Read `notes/README.md`, then the issue. Only take issues labelled `task` or `bug`.
2. Say so in the issue (a short comment), so two agents do not build the same thing.
3. Build it on `main` in small commits; `npm run check` and `npm test` before every push.
4. Update `notes/state.md` (and the note the change belongs to) in the same commit.
5. Close the issue from the commit message (`Closes #12`) and add a comment with what was
   checked and what could not be checked.
6. Found something else on the way? Open an issue: `bug`, or `idea` if it is a thought.
   Do not widen the task.

With the GitHub CLI in a cloud session only the REST form works:
`gh api "repos/j0rd1smit/my-dino/issues?labels=task&state=open" --jq '.[] | "#\(.number) \(.title)"'`

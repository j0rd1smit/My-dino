# Notes — project memory

Start here. These files are written for future sessions (human or AI) so nothing has to be
re-discovered. Update them in the same commit as the change they describe.

| File | What it holds |
| --- | --- |
| [state.md](state.md) | **What is in the game today**, in plain words; what is checked and what is not |
| [game-loop.md](game-loop.md) | **Game loop v2**: wishes, rewards, when which feature arrives, how the park stays small |
| [roadmap.md](roadmap.md) | How the backlog works (it lives in GitHub issues: `task` vs `idea`) |
| [design.md](design.md) | Who the game is for, the play loops, toddler-UX rules, safety rules |
| [architecture.md](architecture.md) | Code map, module responsibilities, data flow, save format, deployment |
| [dino-builder.md](dino-builder.md) | How the procedural dinosaurs are generated, rigged and animated; how to add a species |
| [learnings.md](learnings.md) | Gotchas and things that were tried and did not work |

House rules:

- The player is three years old. No text needed to play, no fail states, nothing scary, big touch targets.
- No build step. The repo *is* the deployed site. Third-party code lives in `vendor/`.
- No network services, no API keys, no analytics. Everything works offline.
- Commit small and often; push after every commit.
- The backlog is the issue tracker. `task` issues are ready to build, `idea` issues are not
  (see roadmap.md). Keep `state.md` true: it is how the owner knows what the game is.

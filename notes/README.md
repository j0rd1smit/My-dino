# Notes — project memory

Start here. These files are written for future sessions (human or AI) so nothing has to be
re-discovered. Update them in the same commit as the change they describe.

| File | What it holds |
| --- | --- |
| [design.md](design.md) | Who the game is for, the play loops, toddler-UX rules, safety rules |
| [architecture.md](architecture.md) | Code map, module responsibilities, data flow, save format, deployment |
| [dino-builder.md](dino-builder.md) | How the procedural dinosaurs are generated, rigged and animated; how to add a species |
| [learnings.md](learnings.md) | Gotchas and things that were tried and did not work |
| [roadmap.md](roadmap.md) | Current status, what is done, ideas and known issues |

House rules:

- The player is three years old. No text needed to play, no fail states, nothing scary, big touch targets.
- No build step. The repo *is* the deployed site. Third-party code lives in `vendor/`.
- No network services, no API keys, no analytics. Everything works offline.
- Commit small and often; push after every commit.

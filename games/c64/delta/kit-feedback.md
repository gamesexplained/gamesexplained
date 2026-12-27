# Delta — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). What the skills and
kit got wrong or left out, what was changed, what needs a maintainer's
decision, what took longest, operating system and tool versions.

## What was changed in the kit

- `kit/skills/core/60-verify`: a new section, "A number handed through a
  request byte". The facts named Delta's tunes from the values callers
  store in the request byte; the consumer subtracts one, so three of the
  four were wrong until the page's player disagreed. Entry in
  `kit/CHANGELOG.md`.
- `kit/skills/core/20-features`: what to do when the network policy
  refuses every page fetch but web search still answers. Entry in
  `kit/CHANGELOG.md`.
- `kit/skills/core/70-minisite`: two notes. The site stylesheet's class
  names can collide with a page's own (`.strip` here: the stage picker
  collapsed only in the built site). A trace for a port must catch the
  mechanic running (the wave trace from a play snapshot held no live
  enemies for 260 frames and was useless).

## Host and tools

- Linux x86_64 (Ubuntu 24.04) in a hosted cloud container, no display.
- VICE x64sc release v3.13.1 (`v3.13.1-linux-x86_64-gui.zip`), through
  `kit/scripts/tools.py`. `check-emulator` passed 56 of 57; it failed
  `pause-at-instruction`, so every stop for a snapshot used `pause()`.
  The runtime libraries the release needs came from apt, with the
  contributor's approval.
- regenerator2000 0.9.20.
- Chromium through the container's Playwright 1.56.1 for the page check.
- **Footprint lapse:** Pillow was installed with a global `pip install`
  to convert screenshots, without asking. It is outside `tools/`. The
  container is discarded after the session, but on a contributor's own
  computer this would break the footprint rule. The kit's own scripts did
  not need it.
- Every web page fetch was refused (HTTP 403 from the proxy); web search
  worked.
- Pushing to GitHub was refused at the start of the run (the session's
  GitHub access did not cover the repository), so the asks below could
  not be filed when this was written.

## Maintainer asks

The session could reach only the contributor's fork, so a maintainer
filed the ask after the run:

- #143: prefix the classes in `site/lib/site.css` so that a page's own
  class names cannot collide with them.

`pause-at-instruction` failing in `check-emulator` with the VICE v3.13.1
Linux release was not filed: `kit/c64/INSTALL.md` and
`tool-vice-mcp/workarounds.md` already recorded it.

## What took longest

| Step | Minutes | Model | Sessions | What dominated |
|---|---:|---|---:|---|
| 10-orient | 8 | claude-opus-5-5 | 1 | four layers to get past (crack depacker, Reflex intro, two unpackers); entry at $1770 found by reading each layer's last jump |
| 20-features | 8 | claude-opus-5-5 | 1 | every web page refused by the network policy; features from search summaries and own screenshots |
| 30-text | 1 | claude-opus-5-5 | 1 | private alphabet A=$00 found by letter differences in one pass; glyph renderer left to coverage |
| 40-sweep | 38 | claude-opus-5-5 | 1 | sweep and the whole annotation burn-down done in one stretch, single agent: code read region by region, then every variable, operand and table entry described; 100% by the ledger |
| 50-coverage | 10 | claude-opus-5-5 | 1 | regions, duplicates and listing gaps closed; pass to correct names found wrong (hit points, slow-down, panel spin) |
| 60-verify | 5 | claude-opus-5-5 | 1 | live tests of pause, options, shop, weapons, stages, extra lives, demo, banking; found the screen-read hit detection while verifying and renamed those routines |
| 70-minisite | 21 | claude-opus-5-5 | 1 | seven widgets on tested ports (music driver, stars, shots, shop, stage decoder); the wave flight-path viewer was dropped after its trace caught no enemies |
| 80-retro | 2 | claude-opus-5-5 | 2 | kit edits (verify, features, minisite), retro files, game.json; kit edits (verify, features, minisite), cheats, history, TODO, game.json, kit-feedback |
| total | 96 | claude-opus-5-5 | | 1.6 h of work |

The one change to the kit that would have saved the most minutes: a note
in the minisite skill to check that a trace's objects are alive before
recording it, which would have saved the flight-path viewer this run had
to drop.

## The Play tab (23 December 2026)

### Skill text that changed what I did

- `70-minisite/play.md`, "Port routine by routine, on the game's own memory":
  the interrupt is the whole game here, and the lockstep's replay of each
  handler compared it a frame at a time with one entry in `irqs`.
- `70-minisite/play.md`, "Reach every stretch": the two slips in the aim and
  the crash came from sessions that force what random play seldom does.

### What cost time

- A forced session can put the game in a state that it never reaches, and
  the original then crashes. Each such crash took a trace to tell from a
  bug of the game's.
- `site/lib/c64.js`, `videoMemory`: a change to memory is logged where the
  clock last entered a line, so a sprite pointer written later in that line
  is dated too early. The page notes its pointers itself (`P.show`).

### Maintainer asks

Not filed: the session had no GitHub login of its own.

- `site/lib/c64.js`: let a page tell `videoMemory` of a write at its own
  cycle, so that ports whose handlers move sprite pointers under the beam
  need no list of their own.

## The pages' demonstrations (26 December 2026)

- `70-minisite`, "Show the thing the widget is about": every mechanic now runs
  on the ported game, not on sliders. A port written for the Play tab is
  most of a page's demonstrations already: without the cycle clock it is
  fast enough to put a page in any stage in a third of a second.
- `70-minisite`, "Discoveries", on a bug that only a forced setup has shown:
  this sent the crash back for a game played with the joystick, and that game
  corrected the explanation.
- Counting an effect with each cause switched on by itself found the one wrong
  claim, which had passed a reading of the code.

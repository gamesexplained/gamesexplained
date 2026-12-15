# R-Type — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "things a player who finished the game would not know, each verified live": I ran the lives poke at $91FE and the book's seven-push scroll on the game's own code before either reached a page, and put the scroll's picture beside the claim.
- `60-verify`: "not about the binary. Prefer": the Overview says the book does not name which copy of the source its page comes from, instead of calling it an earlier version.

## What was changed in the kit

- `kit/scripts/test_page_scripts.js` (new kit test): parses every inline script on every game's pages without running it. R-Type's Play tab never started because of an apostrophe inside a single-quoted string, and `test_play.js`, which takes only the port's blocks out of the page, passed. The reader review found it. Lesson in `kit/lessons/2026-12-15-r-type.md`.
- `kit/spectrum/lockstep.js`: a `readsAt` entry can carry the instruction's opcode, and an `LD A,R` address counts only while memory holds that instruction, because each of R-Type's levels loads its own code over the last at the same addresses.
- `kit/lessons/2026-12-15-r-type.md`: a maker's printed source as an oracle for the listing; finding every writer of a variable; one bad line stopping a page's whole script.

The rule that a page's widgets keep their outcomes in a browser check (`70-minisite`, "Keep those outcomes in a browser check beside the page") was there. This run skipped it until the reader review, and `pages-browser.js` now starts the Play tab and steps every tab's controls.

## Candidates

A search for every instruction that names a variable's address misses the instructions that build the address. R-Type's lives counter ($7AA0) is set, decremented and tested only through `LD HL,$79A0` and `INC H`, so a list of its writers made from the operands names only the panel and the extra life. It was caught by reading the routine that loses a life. `60-verify` already says to search "with every opcode and every index that can reach it"; the sharpened rule would add: watch the variable's writes in a run, or search for the address less 256 and its other neighbours as well, since an address built with `INC H` is reached by no index. No other game in `games/` is known to do this yet.

## Maintainer asks

None.

## What cost the most time

A browser check that presses the Play tab's Start written with the page, as `70-minisite` already asks, would have caught the page that never started on the day it was built.

## Host and tools

Linux x86_64 in a Claude Code cloud container; Node 22, Python 3.13, Playwright's Chromium for the browser checks. The kit's 48K machine (`kit/spectrum/machine.js`) played the whole tape; ZEsarUX 13.0 passed 47 of 50 of the emulator checks, each failure with its workaround already in `kit/skills/spectrum/tool-zesarux`.

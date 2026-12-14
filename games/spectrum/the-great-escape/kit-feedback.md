# The Great Escape — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "every way out of play, forcing each in turn": `port/test/force.js` forces 33 moments (eight escapes, BREAK three ways, morale zero, the papers, the keys, the bribe, the tunnels) that idle and random play never reached, and each ran identical in lockstep.
- `70-minisite`: "A bug only a forced setup has shown": the key and uniform rewards paid again, seen only with items put in the hero's hands, stayed off Discoveries and went to `facts.md` and `TODO.md`.
- `70-minisite`: "each verified live, with the evidence beside it": every Discoveries section was reproduced in idle play on `kit/spectrum/machine.js` (six days, 44,344 passes) or read from the bytes the page carries, and each page test checks its figures against the listing.

## What was changed in the kit

- `kit/spectrum/skoolkit.py`: a sub-block directive (B, C, S, T or W) inside a block no longer ends the block when a control file is exported; its text becomes a side comment, so a table's per-entry comments reach `symbols.json` and the Source tab. Without it, every per-entry comment of this game's tables (rooms, objects, shapes) was dropped from the listing. `kit/spectrum/test_skoolkit.py` covers it.
- `kit/lessons/2026-12-12-the-great-escape.md`: a random routine reading program bytes; rewards that pay twice; forced lockstep states built the game's way.

## Candidates

- A forced lockstep state can be one play never reaches. The papers-at-the-gate scenario wrote the guard's sprite set without putting the uniform in the hero's hands; in play the two always go together (dropping the uniform restores the prisoner's set), so the scenario passed while hiding that the hero leaves the gate holding the papers and the uniform. It was caught when the reader review asked what the gate leaves him with and a scenario with both held was run. A `70-minisite/play.md` line would say: set a forced state through the routine that sets it in play. No other game's notes show the same mistake yet.

## Maintainer asks

None. The reader saw the site's floating Contents button (below 1200 px) cover the start of lines as the page scrolls; that is the drawer's design, noted here in case it is not wanted.

## What cost the most time

A worked example of an idle-play run on `kit/spectrum/machine.js` (watch a byte each pass, stop on a condition) in the Spectrum `steps` skill would have saved the most, since most of the Discoveries rest on such runs and each was written from scratch.

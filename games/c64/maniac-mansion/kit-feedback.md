# Maniac Mansion — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `scumm`: "Check before you read.": the version 0 decoder was run against three finished games before any script was read for the pages, and 357,669 instructions agreed.
- `75-review`: "An author reads past the gaps in their own pages": the reader found 13 wrong facts that I had read past, the four-minute visits to the arcade among them.
- `60-verify`: "is a negative result too. A search over a model": the plant's death message was called unreachable only after every script that could end the burping had been read.
- `60-verify`: "Correct every comment the sample found": a search for what each wrong comment believed turned 14 corrections into 48.

## What was changed in the kit

- `kit/scumm/scode.py`, `game.py` and `world.py` read SCUMM version 0, which only this game uses: its instructions, its objects and its disks.
- `kit/scumm/test_scode.py` and `test_scummvm.py` test version 0: hand-worked instructions, a disk made in the test, and the table of instructions against ScummVM's.
- `kit/scumm/game.py` (`identify`) and `kit/c64/media.py` list a SCUMM game's rooms, costumes, scripts and sounds in `media.json`, whatever the images are called; `kit/scumm/test_scumm_media.py` tests it.
- `kit/scumm/scummvm.py` gives ScummVM no standard input, because its debugger waited on it for ever after an error.
- `kit/scumm/scummvm_kit_engine.cpp` asks for no owner of a piece of scenery and knows version 0's mark for an actor that has arrived.
- `kit/skills/cpu/scumm/SKILL.md` and `reference.md` say what version 0 does otherwise, and that its only check against the engine is the game's own trace.
- `kit/skills/c64/steps/SKILL.md` says in its `media` row that a SCUMM game's disks are listed by their index.
- `kit/c64/INSTALL.md` and `site/status.json` have vice-mcp v4.1.1 on Linux x86_64: 57 of 57 on 31 December 2026.
- `kit/lessons/2026-12-31-maniac-mansion.md` has the lessons.

## Candidates

- **A loop read as a habit.** A script that waits, tests and jumps back was
  described as something a character does again and again, when the loop runs
  only until its test passes once. The reader caught it by counting the
  script's starts in a trace. The skill would say: before writing how often
  something happens, find what starts the script and what ends it, and count
  the starts in a trace. No other game's notes show the same mistake.

## Maintainer asks

- #1483: Share one SCUMM room and costume renderer between the games.
- #1484: Add a SCUMM version 0 test game so CI runs its decoder in ScummVM.

## What cost the most time

A decoder for SCUMM version 0, which the kit now has, would have saved the most.

## Operating system and tools

Linux x86_64 cloud container with no display; vice-mcp v4.1.1 (x64sc, PAL);
regenerator2000 0.9.20; ScummVM 2026.4.0 with the kit's trace; Python 3.13;
Node 22. The install notes needed nothing beyond the new row.

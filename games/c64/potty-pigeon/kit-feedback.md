# Potty Pigeon — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `10-orient`: "compare the code in play with another release's when one can be had": I set Cosmi's disk beside a copy of Gremlin's 1984 release and found the main loop's one changed call, which leaves this release with no twigs, no nest and no level end; I then played Gremlin's code at that spot and saw the twigs picked up and the nest grow.
- `40-sweep`: "compare the two byte for byte and trace their producers and consumers separately": the older copy of the main code at `$9600` matched the code at `$C000` except in three places, and tracing each side showed that no instruction reaches the copy except Cosmi's pause code, laid over `$9C40-$9CB0`.
- `75-review`: "check any claim a repair adds against the code or a live run": the key table, the time bar filling again after a lost life and the repeated bytes after the death march were each run or compared on the kit's C64 before they reached a page, and the run showed six keys that move and drop at once, which the first table had missed.
- `50-coverage`: "Resolve every pointer table before excluding a region": before keeping `$90B3-$90DF` excluded, I searched for references and for immediate pointer pairs that land there; none did, so the twelve notes there stay excluded, and the page says that no instruction points a voice at them.

## What was changed in the kit

- `kit/c64/machine.js`: a machine restored from a save taken inside an interrupt that came through the KERNAL's entry now puts on the KERNAL's exits as hooks, as a machine that took the interrupt itself does (`kernalExits`), and `kit/c64/test_machine_restore_irq.js` holds it. This game's lockstep sessions start from saves taken in its raster handler, and the restored machine ran on past the handler's end into a KERNAL with no ROM.
- `kit/scripts/symbols_export.py`: names each comment whose words the export changes, after the line that says what it wrote, with what to do (restore the file, seed the session with `symbols_import.py`, export again); `kit/scripts/test_symbols_export_reworded.py` holds it. Lesson: `kit/lessons/2026-12-15-potty-pigeon.md`.

## Candidates

- **The median of a cost that comes every few frames misses most of it.**
  `70-minisite/play.md` says to take the median per state when one pass's
  cost follows from the game's state. This game's title screen does its
  heaviest interrupt work in one band every few frames, so that band's
  median over the lockstep sessions was a light frame, and its mean was
  about twice the median: a page charged the median gave the band about
  half its cycles. It was caught by setting each band's median beside its
  mean while fitting the page's pace. The page now charges each band its
  mean, and with the two fixes in its timing script that holds it within a
  frame of the C64 in `test_play.js`. The skill would say: when a cost is
  large only every few passes, charge its mean, since the page pays it on
  every pass.

## Maintainer asks

- #1155: kit/c64/lockstep.js: Count the KERNAL entry in an interrupt's own cycles.
- #1156: kit/c64/machine.js: End an interrupt whose handler resets the stack.

## What cost the most time

Counting the KERNAL entry's cycles in each interrupt in `kit/c64/lockstep.js` (#1155) would have saved the most: the Play tab ran off the C64's pace until the game's own timing script counted each interrupt from the cycle the processor took it.

## Operating system and tools

Linux x86-64 (the cloud container), VICE vice-mcp v4.0.0, regenerator2000 0.9.20, Node 22.23.5 and Chromium as installed in the container.

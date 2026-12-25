# IO — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `c64-reference`: "a bank-3 game can keep 4 KB of sprites or a character set in it": I read `$D000`-`$DFFF` from the snapshot's RAM, gave it back with `coverage.include` and found the tunnel and guardian character sets there.
- `70-minisite`: "Draw from the memory the game draws from": the maps of levels 2-4 are drawn from each level's own 4 KB at `$0A00`, `$1A00` and `$2A00`, not from the hand-over's `$D000`, and checked against the emulator at each level's start and guardian.

## What was changed in the kit

None.

## Candidates

A user label at the first byte of a block of graphics under the I/O area
(`$D000`, `$D400`, `$D800`, `$DC00`) showed in the listing in place of
the chip register an instruction elsewhere writes, so `STA $DC00` (CIA 1)
read as a store into the guardian's character set. It was caught by
reading the listing around the keyboard scan, and fixed by moving each
label to the first byte the data uses (`$D030`, `$D42F`, `$D82E`,
`$DC2D`). A skill would say: under the I/O area, do not put a data label
on an address a register shares; start the label at the first byte the
data uses, or list the instructions in `game.json`'s `io`.

## Maintainer asks

- **Say on the Source tab and About tab the sample's error rate in the same words.** The Source tab says "about one in 5" and the About tab "between 11 and 30 %" for the same sample of 65 comments with 12 wrong; a reader of IO's pages took them for two figures. Both come from `kit/scripts/accuracy.py`; one wording for both would do.
- **Tell voices apart by more than colour in the music player's ball and piano-roll views.** The reader review of IO noted that the voices are told apart by colour swatches alone, which fails a colour-blind reader; a voice number or shape on each note would fix it, in the shared player under `site/lib/`.
- **Keep the floating Contents button off the text on phones.** At phone width it covers table rows and captions on every tab of IO (the Swinger row on Gameplay, the caption on Maps); `site/lib/site.css`.

## What cost the most time

A check in `listing.py` that warns when a user label sits on a chip register's address under the I/O area would have saved the hour spent finding why the listing named a CIA store after a character set.

# Varmit on the Commodore 16

## Skill text that changed what I did

- `70-minisite`: "A bug only a forced setup has shown" prompted two successive games on the keyboard. The first pair of results replaced TOP. A third route left a record ending in 50 and the higher score lost.
- `65-inputs`: "Record by the game's reads, not by the frame" made the eight deaths line up in plus4emu and on the kit CPU. It also kept the bat and the last pickup together over 1,488 reads.
- `60-verify`: "The emulator is a second opinion, not an oracle" led to reading the record again on return to the title.
- `70-minisite`: "Draw from the memory the game draws from" exposed the bat that only appears on re-entry to room one.

## What was changed in the kit

None. The Linux tools ran on Ubuntu 24.04 x86_64. Regenerator2000
0.9.20 timed out in a batch over the local connection. Importing the
saved annotations, starting the server on that project and exporting
again preserved them. The three smaller corrections went through live.
The example for an existing cache in START.md gives a work-relative
snapshot. From the repository root, listing.py needed the full path
under the game folder, as in orientation.md.

## Candidates

The opening room can take a different path from a room entered by
walking. The reconstructed first screen gained a bat when it used
the latter path. Compare the same room after both entrances before
promising a map of the starting state.

## Maintainer asks

- #1078: Show which edits to check when a batch of annotations times out.

## What cost the most time

A way to see progress within a long batch of edits in the disassembler would have saved the most time.

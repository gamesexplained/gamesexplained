# Atic Atac · kit feedback

## Skill text that changed what I did

- `70-minisite`: "Draw from the memory the game draws from." I compared the handover with active RAM and used the live copy of each door to decide which drawing the player sees.
- `70-minisite`: "Test against the game while the mechanic runs." The full screen comparison caught an extra column of colour after removing an enemy.
- `70-minisite`: "A game can read the machine's ROM as data". I kept just the door predicates and the short click pattern from the exact 48K ROM.

## What was changed in the kit

None. The three ZEsarUX 13.0 probe failures on Linux x86_64 have workarounds in the platform notes. The recipe in orientation.md records the ones used here.

## Candidates

The caller loads a plausible acceleration in a register pair and restores that pair after a call. Tracing which register actually supplies the acceleration showed it was 32. Measure movement starting from rest as well as at top speed. Clamping can conceal the difference.

## Maintainer asks

None.

## What cost the most time

Listing the selected tests against the requested base branch before running them would have saved the most time, since a comparison with main also selects unrelated kit changes.

## Ideas for the Astra guide after the second reading

Try the comparison backwards. Would you still recommend the same course on the return journey? Does the clue that helps you find an object work equally well when you find the object first? Here a two-step fall costs eight or twelve steps to undo, and the easiest piece to look for is the least informative one to find. Where the answer changes, give the reader a way to try both directions.

Pause a moving example at a moment you would point to. Check that the picture, selection, caption and source reference all describe that moment. Change the example and read the surrounding prose again. The original Graphics control jumped back to a different pose and the ending still described a T after the reader had changed it to an S.

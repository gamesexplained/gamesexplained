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

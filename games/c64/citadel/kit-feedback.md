# Citadel — kit feedback

## Skill text that changed what I did

- `70-minisite`: "Sweep the whole input space, not a few plausible values.": the port of the map builder was compared with the game's own on all sixteen levels, which showed two tables named the wrong way round in the listing (`gun_tile` and `hatch_tile`) and one block number with a stray high bit that the game masks off.
- `50-coverage`: "A game can live under its I/O.": the title picture at `$D000`-`$DFFF` went back into the count and the listing, where the platform default leaves it out as chip registers.
- `70-minisite`: "A tune the loader plays": the loader's driver at `$B000` was read and its tune added to the Music tab.

## What was changed in the kit

Nothing.

## Candidates

**A clock the game reads and never sets.** The C64's time-of-day clock
stands still from power-on until something writes its tenths register, and
the KERNAL never does. Citadel reads the clock to send out Destroyers and
to pick its random traps, and no code in the game writes it, so from the
listing alone the rule looks dead. In play it works, because the disk's
unpacker clears memory through the I/O chips and so starts the clock. It
was caught by counting Destroyers with the clock running (13 in 491 tries)
and stopped (0 in 966), and by a checkpoint on stores to `$DC08`-`$DC0B`
from a cold boot. `kit/skills/c64/c64-reference`, "The time-of-day clock
counts in decimal digits", could add: the clock is stopped until `$DC08` is
written, so when a game reads it and never writes it, watch those registers
through the load before calling the rule dead or alive, and say that
another release may differ.

## Maintainer asks

None.

## What cost the most time

The steps were not timed. The change that would probably have saved the
most is the sentence about the stopped clock, under "Candidates": it took
a count of Destroyers, a second count with the clock stopped, and a boot
under a checkpoint to settle a rule that one line explains.

## Host and tools

Ubuntu 24.04.5 on x86_64, in a cloud container with no display. The
v4.0.0 Linux GUI release of vice-mcp passed 57 of 57 emulator checks. Its
missing system libraries were unpacked into `tools/vice-libs`, so nothing
was installed outside `tools/`. regenerator2000 was 0.9.20.

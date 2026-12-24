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

## The Play tab (24 December 2026)

### Skill text that changed what I did

- `70-minisite/play.md`: "Leave a byte out of the comparison only once the race is shown": instead of a list of bytes left out, the sessions hold the frame's interrupt to the end of the main loop's step, where nothing may differ, and other sessions let it fall where it does.
- `70-minisite/play.md`: "Test each routine alone first", used after the sessions: it found that `place_carried_robot` starts from the slot `place_queued` came to, which the sessions had not shown.
- `65-inputs`: "The game reads the stick" once in four frames here, so the page keeps each press and each release of fire for five, in order. Without it the double press for the probe was lost.

### What was changed in the kit

- `kit/c64/machine.js` and `kit/c64/lockstep.js`: the option `stackData`, the
  routines that use the stack page as memory inside an interrupt. A TXS that
  lowers the stack pointer ends every interrupt under way there, since a
  handler that restarts the game does so. A sprite sort that pushes into the
  stack page looks the same, and the lockstep then takes the rest of the
  handler for the main program. `kit/c64/test_machine_stack_data.js` holds it.
  Machines made without the option are unchanged.
- `kit/lessons/2026-12-24-citadel-play.md`.

### Candidates

- An option on `Lockstep` that holds a named interrupt to the next
  checkpoint, which this game's `port/test/lockstep.js` does for itself by
  wrapping the machine's `tick` and the lockstep's `toStop`. Any game whose main
  loop shares its variables with a long interrupt could use it. No other game
  folder could be named for it.
- `irqBytes` copies the machine at every stretch that reads such a byte. In a
  loop that turns 50 times a frame that was most of a session's time. The
  copy is only needed when an interrupt can come within the stretch; this
  game's test asks that first.

### Maintainer asks

None.

### What cost the most time

Not timed. The held interrupt took three attempts, since it has to be taken
as the game arrives at a checkpoint and before the port goes on from it.

Ubuntu 24.04.5 in a cloud container, x86_64, two cores, node and the
container's Chromium through Playwright. No emulator.

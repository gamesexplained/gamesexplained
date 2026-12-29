# B.C.'s Quest for Tires — kit feedback

## Skill text that changed what I did

- `70-minisite`: "Sweep the whole input space, not a few plausible values.": the length of a jump had been worked out from the counters as 41 to 55 pixels; running all fourteen moments at which a jump can start gave 46 to 53, and the facts were corrected before a page said it.
- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": four bugs that only a forced setup or the kit's model has shown stayed in `facts.md` as leads.
- `70-minisite`: "Start with the leads, because a run's best findings can sit in its": listing where a crash sends Thor back turned up the crash that moves him forward, which had been a clause in the facts.

## What was changed in the kit

Nothing.

## Candidates

**A sound interrupt that runs with the decimal flag set.** The 6502 does
not clear its decimal flag when an interrupt arrives, and the C64's KERNAL
does not either. A game that adds its score in decimal in the main loop
and works out a pitch with `ADC` or `SBC` in its interrupt gets a wrong
pitch for a frame whenever the two meet. A port of the sound driver
compared with the whole game then differs on a few writes that look like a
mistake in the port. It was found here when one write in 165 of a hop was
`$26` where the driver gave `$32`. `kit/skills/c64/steps`, "The sound",
could say: when a comparison with the running game differs on single
writes, look at the decimal flag on entry to the interrupt.

## Maintainer asks

None.

## What cost the most time

The steps were not timed. Checking 60 comments and correcting the 21 that
had a wrong detail, with 15 more like them, was the largest piece of
rework. Most were counts and orders that a run would have shown, so
the change that would have saved the most is running a counter's routine
before writing its range into a comment.

## Host and tools

Ubuntu 24.04 on x86_64, in a cloud container with two cores and no
display. vice-mcp v4.0.0 passed 57 of 57 emulator checks; its missing
system libraries were unpacked into `tools/vice-libs`. regenerator2000 was
0.9.20, Node v22.24.0. `rsync` is not installed there.

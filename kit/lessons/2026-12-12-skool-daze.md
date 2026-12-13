## 0.0.372 · 12 December 2026 · Skool Daze (ZX Spectrum) · air with Claude

- A routine run on its own, to record its sound or to price its time,
  takes the registers its callers leave, not zeros. Skool Daze's bell
  sets only the high byte of the count it loops on; its one caller leaves
  the low byte at `$F9`. Recorded with the low byte at 0, the bell made
  4,352 toggles in 2.7 seconds where the game makes 4,601 in 2.86, and the
  page gave the wrong length in three places until the reader review
  compared it with the listing, whose own comment had it right. Before
  running a routine by itself, list each register it reads before it
  writes it, and take each value from its callers.
- A test that a held key moves the player at two speeds must count
  passes per step, not steps in a fixed time. The ROM's key repeat (a
  first delay, then a repeat every few frames) beats against the game's
  own move timer, and a sound with the interrupts off stops the frame
  count inside the window: walking and running both moved 4 columns in
  60 frames. Counting passes per column over three columns, after the
  first move, gave 18.0 for walking and 7.7 for running.

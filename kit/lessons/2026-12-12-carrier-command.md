## 0.0.374 · 2026-12-12 · Carrier Command (ZX Spectrum 128) · Aaron Bell

- **A frame limiter's count is the planned speed, not the machine's.**
  Carrier Command's main loop waits for 7 interrupts a pass
  (`frame_limit`, $AC9E), so it plans 7.15 passes a second. On the
  Spectrum 128 it makes 5.5: after the limiter, the interrupt copies the
  finished view to the screen, which takes 65,000 to 77,000 T-states of
  a 70,908 T-state frame, so the interrupt routine usually runs past the
  next frame's start and that interrupt is lost. A pass takes 9 frames, sometimes 10 or 11. The
  Fast CPU guide said to keep an action game at the machine's own speed;
  here the slowness is the processor's, so Fast CPU plays at the
  limiter's speed: 7.16 steps a second against the machine's 5.50, 1.30
  times as fast.
- **The same lost interrupt slows the game's clock.** The clock at $A967
  counts a second every 49 interrupts, so its seconds ran at 0.898 of
  real time on the model of the 128 (44.0 interrupts a second) and at
  1.021 under Fast CPU (50.0). A two-minute countdown takes about 2
  minutes 14 seconds on the machine. `test_fast.js` checks the clock by
  interrupts counted (49.0 a game second both ways), since a check by
  real time would fail for a reason that is the machine's. A first check
  counted whole seconds only and read 1.001, which hid the 49.
- **Tick before an interrupt that shows the view.** The guide put the
  tick just after the interrupt that reads the keys. Carrier Command's
  interrupt reads the keys and also copies the finished view to the
  screen, so its tick comes just before it: the loop's work takes no time,
  and the interrupt right after it shows that loop's frame. Key latency
  under Fast CPU, from a press to the first frame that moves, was 240 ms
  against the machine's 455.
- **One routine moved the whole world.** The world's turn ($C79C, bank
  6) moves 24 things by 21 kinds' routines. A share in each mover would
  have meant plug-in points in all of them. Running the turn once a step
  and giving out the difference in each thing's place and heading over
  the step's 7 loops kept every routine untouched, and the lockstep (137
  of 137 saved moments identical) still held the port with Fast CPU off.
- **Open the jump to see cut content.** The code-word check jumps over a
  language menu. Setting that JR's offset to 0 on the model of the 128
  showed the menu, and choosing French or German showed the question
  lines' MOT and WORT and a question list read from the ROM. Reading the
  128 words the check would then want, from the 48K ROM, found none a
  player could type. The menu was in the listing from the start; it took
  running it to see what it did.

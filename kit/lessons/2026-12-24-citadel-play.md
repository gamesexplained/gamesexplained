## 0.0.415 · 2026-12-24 · Citadel (Commodore 64), Play · chunkypixel with Claude

- **Hold the interrupt to a step's end, and allow no difference.** Citadel's
  main loop and its frame interrupt work on the same objects, so a step that
  the interrupt cuts in two can come out unlike the port's. A list of bytes to
  ignore would have hidden mistakes in the port as well. The interrupt was made
  to wait for the end of the step, which is where a page runs it, and then
  every byte had to match. Other sessions leave it where it falls and count
  the steps it cut.
- **Give a test and the work it leads to a checkpoint each.** With one
  stretch for both, an interrupt between them changes the answer the game gets
  and not the port's. Split, the test is a few instructions long and the work
  starts with both sides in the same state.
- **A register can carry on from one routine into the next.** One routine
  here goes on from the slot the routine before it stopped at. Play hides it,
  since the slots fill in order. Calling each routine alone, with every
  register it starts from set at random, showed it.

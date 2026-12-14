## 0.0.378 · 12 December 2026 · Knight Lore (ZX Spectrum) · Aaron Bell with Claude

- A 48K Spectrum game that writes to an odd port with `OUT (n),A` puts A
  on the top half of the address, and a Spectrum 128 answers its paging
  port to any address with bits 1 and 15 clear. In Knight Lore every
  keyboard read first writes the row to port `$FD`; the pause check's row,
  `$7E`, lands on the 128's paging port, pages the game's code out and
  locks the paging, on the first step of play. Loaded through the 128's
  Tape Loader on the kit's model the whole tape reaches the menu and then
  crashes; in 48 BASIC nothing happens. When a census shows an `OUT` to
  an odd port with A as the row or a variable, work out which values of A
  have bit 7 clear before calling the write harmless, and load the whole
  tape on the 128 model to see.
- A pattern that repeats across runs started from one snapshot can be the
  snapshot's, not the game's. Every start from the hand-over carried the
  same frame count and the same refresh register, so each of the four
  start rooms always came with one layout of the 32 charm places, which
  reads like a rule of the game. The code takes the layout from the seed
  plus the refresh register, both of which a real load varies. Before
  writing that one result fixes another, find what both are computed
  from, and say which inputs the runs held constant.
- Read a claim about which key a routine "swallows" off the code that
  reads the key next, not off the routine that waits for it. The notes
  said the key that stops the title tune is not seen by the menu; the
  menu reads the same row straight after, and a reader of the finished
  page pressed 2 during the tune and got the Kempston joystick.

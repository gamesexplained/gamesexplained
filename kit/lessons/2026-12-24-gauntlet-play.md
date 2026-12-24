## 0.0.415 · 2026-12-24 · Gauntlet (Commodore 64), Play · chunkypixel with Claude

- **At each table lookup, ask what the index register holds when the code
  gets there, not what it should hold.** Three routines of Gauntlet had
  comments that said what the programmer meant: poison taken from the player
  who ate it, a ghost's damage by its strength, a tile number tested after a
  shot. In each, a call or a store just before had left another value: a print
  routine's X, the work byte next to the right one, a score routine's A. A
  sample and two partial audits read past them. Follow A, X and Y through every
  JSR between where they are set and where they are used.
- **A selection screen can be a program worth a part.** Gauntlet's notes left
  its glove screen out as a loader's business. It chooses what the game starts
  with, holds the title and its tune, and took a tenth of the game's listing to
  describe.
- **A colour changed while the beam draws needs its cycle as well as its
  line.** With the title's bars written at the start of the right line, every
  frame differed from the C64's; written 16 cycles in, none did. Sweep the
  delay against the machine's own frames until the count of wrong pixels is 0.

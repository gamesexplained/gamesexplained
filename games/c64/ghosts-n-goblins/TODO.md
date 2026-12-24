# Ghosts 'n Goblins — TODO

Tier: Silver (copy `agent-draft`).

## Before Gold

- Full audit of the listing's comments: the sample (seed 1612) found 8 of
  60 wrong, 13.3 %, all fixed, and one more wrong comment was found while
  writing the pages (`knight_obj_dx` / `knight_obj_dy`).
- A human pass, page by page.

## Open questions

- C64-Wiki reports that standing next to the gate before the last enemy
  the knight cannot be hit. Which collision test misses?
- Whether the crackers changed any byte of the game: needs another
  release to compare.
- The 64'er POKE 7086 is traced, not tried live (`cheats.md`).

## Platinum

- A Play tab: the game's logic ported to JavaScript and run in lockstep
  with its own code.

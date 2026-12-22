# Last Ninja 2 — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Infinite lives, from the next level loaded on: turns on the engine's own switched-off cheat (`CheatPatches`, the `LDA #$00` at `$1784`) | `POKE 6021,1` (`$1785`) | candidate: read from the code, not tried live |
| F1 ends the level, from the next level loaded on, in levels 1 to 6: the engine's second switched-off cheat (`$1796`) | `POKE 6039,1` (`$1797`) | candidate: read from the code, not tried live |
| Lives: the count `LoseLife` takes one from | `POKE 1010,n` (`$03F2`), in play | candidate |

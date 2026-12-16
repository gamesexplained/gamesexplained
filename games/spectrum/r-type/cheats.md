# R-Type — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Lives never go down: kill_ship's `DEC (HL)` on the lives counter made a `NOP` | POKE 37374,0 ($91FE) | live: through six crashes on level 1 the lives stayed at 5 and the continues at 5 (the seeded player, 5,093 frames) |
| The ship cannot be lost, until the next life or level starts: the `RET` the game itself writes when a boss dies | POKE 37365,201 ($91F5) | live: no life lost from level 1's start to the stop at its boss (10,720 frames); reset_screen writes the `NOP` back at every life's start |

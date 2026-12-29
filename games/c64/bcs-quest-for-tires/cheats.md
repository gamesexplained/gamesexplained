# B.C.'s Quest for Tires — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Wheels are never used up | `POKE 40464,0`: the operand of the subtraction in `switch_player` (`$9E0F`) | live: 04 stayed 04 through 2,000 frames of crashing, against 0 without it. C64-Wiki lists the address with "unknown" beside it |
| Nothing Thor runs into hurts him | `POKE 39009,96`: an RTS at `check_obstacles` (`$9861`) | live. The rivers, the lava and the gorge still can, and nothing scores |
| Any number of wheels | `POKE 4618,n` for player 1 (`wheels_left`, `$120A`), in BCD | live |

C64-Wiki's other pokes (7341, 14864, 11485, 13631) are addresses in
another release: here they hold no program.

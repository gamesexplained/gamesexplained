# Attack of the Mutant Camels — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| One camel left in the sector, so the next one destroyed starts the hyperwarp | `POKE 105,1` ($69, camels_left) | live |
| Every camel one hit from losing its last shield | `POKE 8927+N,1` and `POKE 8935+N,1` for N = 1 to 6 ($22DF+N camel_hits, $22E7+N shield_levels) | live |
| A camel's sign at the end of the scanner: SECTOR DEFENCES PENETRATED and the player's game ends | `POKE 1222,36` ($04C6) | live |
| The next bolt a nasty one | `POKE 91,1` ($5B, nasty_countdown) | live |
| The next bonus 1600 | `POKE 104,16` ($68, bonus_hundreds) | live |
| The ship's four shields back | `POKE 97,4` ($61, ship_shields) | candidate |

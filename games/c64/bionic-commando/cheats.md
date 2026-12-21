# Bionic Commando — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Lives never fall: `DEC $59` in `lose_life` becomes `LDA $59` | `POKE 7518,165` (`$1D5E`) | traced, candidate |
| Hits never take a life: `DEC $54` in `player_knockback` becomes `INC $54`, so the counter that ends in a lost life no longer reaches zero before the knock-back ends | `POKE 7505,230` (`$1D51`) | traced, candidate |
| (from C64-Wiki) | `POKE 36621,181` (`$8F0D`) | does not apply: in this release `$8F0D` is a byte of a stage charset |

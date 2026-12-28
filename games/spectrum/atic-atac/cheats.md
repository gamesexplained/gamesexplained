# Atic Atac — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Refill health to maximum (`$F0`, full roast chicken) | `POKE 24104, 240` (`$5E28` = player health) | tested live |
| Set lives to 9 (default is 3, the spares) | `POKE 24097, 9` (`$5E21` = lives counter) | tested live (`$5E21` = 0 triggers game over) |
| Disable monster contact damage (`subtract_monster_damage`) | `POKE 36567, 201` (`$8ED7` = `RET`) | candidate |
| Disable boss contact damage (`boss_drain_16`, `boss_drain_8`) | `POKE 35349, 201` (`$8A15` = `RET`) | candidate |
| Warp directly to the Victory Room (triggers escape immediately) | `POKE 60049, 142` (`$EA91` = player's current room `$8E`) | tested live (`reference/victory.png`) |
| Place all 3 A.C.G. Key pieces into inventory in the exact required order (Top, Middle, Bottom) | `POKE 24114, 140 : POKE 24118, 141 : POKE 24122, 142` (`$5E32=$8C`, `$5E36=$8D`, `$5E3A=$8E`) | tested live (unlocks Room `$00` exit door) |
| Set current room to any room `$00`–`$94` (e.g. `$00` Entrance Hall) | `POKE 60049, <room>` (`$EA91` = player's current room ID) | tested live |

The snapshot carries no built-in cheat and no trainer. Writing the three key bytes alone leaves the other inventory bytes inconsistent, so the scroll does not show the pieces.

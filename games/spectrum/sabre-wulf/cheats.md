# Sabre Wulf — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Lives: hold the current player's at four | `POKE 38589,4` ($96BD) each life, or in play | live (the coverage sessions held it) |
| All four amulet pieces held, so the guardian steps aside | `POKE 38669,15` ($970D) in play | live: the guardian moved and Sabre Man walked into the cave |
| No creatures: none allowed in a room | `POKE 38590,0` ($96BE) | candidate: `$9A3C` stops at the limit, so none should start |
| No bush fire | keep `$96B4` above 0 | candidate: `$9ABC` starts the fire when the countdown reaches zero |

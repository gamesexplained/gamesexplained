# Leaderboard — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| No wind for the current hole | `$C108` = 0 (wind strength, set by `set_wind` `$133A` at the start of each hole) | candidate |
| A straight shot whatever the snap | `$A544+player` = 0 (skill: novice), as N on the level menu does; `snap_spin` gives no spin to a novice | candidate |

# Powerball — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Balls never run out: `lose_life` returns at once, so the spare balls stay at 4 | `$21AD` = `$60` (RTS); in the monitor `>21AD 60`, then `G 1677` (Plus/4 World) | live: 7 balls lost, no game over, 4 spares left |
| Nothing costs a ball, and the ball bounces off the bottom of the screen: the game's own cheat, `cheat_on` | `$6A` = `1`, or hold 3, W, A and E on the GAME OVER screen (the border turns red) | live: both ways |
| Start on level 9 (any level: the map and events addresses are in `facts.md`) | `$2C69` = `$20`, `$2C6E` = `$3B` (`start_map_at_level_1`'s map pointer, `$3B20`), `$2C61` = `$FA`, `$2C65` = `$3E` (its events pointer, `$3EFA`), before a new game | live: the same two pointers set at run time, at `scroll_in_screen` |
| A longer timer: 100 more units at each level and each ball | `$2EE3` = `$C8` (`add_full_time` adds 200) | candidate |

# Hunter's Moon — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, Hunter's Moon (https://www.c64-wiki.com/wiki/Hunter%27s_Moon), read 3 December 2026
- The game's own screens: the title, the pause menu, the panels and the ending

## Features

| Feature | Status | Where |
|---|---|---|
| 128 levels in 16 star systems, the next level chosen on a starmap | confirmed | `system_first_level` `$89E1`, `system_maps` `$8A42`, `starmap_choose` |
| Workers build cities of bricks; the ship shoots them away | live | `workers` `$2C43`, `map_brick` `$370B`, `shot_hit` |
| Starcells: taking every one wins the level | live | `starcells`, `ship_collide` |
| Loopspace co-ordinates from a flashing starcell taken in time, four of them open the bonus round | confirmed | `countdown`, `loopspace_gain` |
| Bonus rounds, eight, one picked at random | confirmed | `bonus_rounds` `$5080` |
| Six lives, one more every 10,000 points and one per bonus round cleared | confirmed | `game_new`, `score_add`, `level_over` |
| Pause menu: ENGINES, RESPRAY, SHIELDS, OFFDUTY; Q quits | live | `pause_check`, `pause_menu` |
| Off-Duty mode: the loopspace pattern from four co-ordinates the player sets | live | `offduty` `$430D`, `pattern_step` `$40E6` |
| One or two players, chosen at the title; music volume on the stick | live | `title_controls` |
| Up and fire on joystick port 1 starts at level 10 (C64-Wiki) | live | cold start `$19BA` |
| `SYS 6412` restarts the game (C64-Wiki) | confirmed | `$190C` is the cold start |
| Music by Matt Gray, three tunes | live | driver `$0800`, play `$0D9E` |
| The ending: WELL DONE THE HUNTER! and the moon | live | `end_sequence` `$125B`, `end_prepare` |

## Beyond the documentation

Found in the code, not in the manual.

- Right and fire on port 1 starts at level 5, and the keys 2, 3 and 4 held as fire starts a game start at levels 5, 10 and 16 (`$19BA`, *live* for the joystick).
- A game over from the eleventh star system (LUDO) on shows the ending, not the high-score table (`$38ED`, *live*).
- A one-life switch at `$67`, tested after each explosion (`$1FB9`) and never set (traced: the only writer is the cold start's clear at `$199B`).
- Matt Gray's test player for the music, at `$0D6B`, never called.
- The programmer's assembler screen left at `$0400`.
- Level 128's record ends on the CPU's vectors at `$FFFA`, which the game writes over it.

## Open questions

- Whether the six bytes of level 128 that the vectors replace held anything on the author's machine.
- The rate at which the ending's saucers and stars animate (the Graphics tab shows them as stills).

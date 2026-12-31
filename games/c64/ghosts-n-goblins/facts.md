# Ghosts 'n Goblins — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`
(`work/entry.vsf`, the hand-over at `$0850`).

## Build

A disk release on a G64 image (disk name `SIG`, id `WG`). `2.0`, part of
its loader (`FIRSTFILE`, `1.0`, `2.0`), holds the text `AAAACK WILFA #0`.
Elite's Bomb Jack and 1942 disks hold `WILFA #0` and `KOKOTONI` in their
start programs, and Elite published Kokotoni Wilf in 1984, so the words
point to Elite's own loader and are no sign of a crack. Track 1,
sector 0 holds a Commodore 128 boot sector that switches a C128 to C64
mode and loads `FIRSTFILE`. The game's own files land in memory as they
are on the disk: `.5` at `$0850`-`$3FFF` and `.4` at `$4000`-`$D000`
match the snapshot byte for byte, and `.3` matches `$D000`-`$FFF7` but
for the 1,024 bytes of the screen at `$F400`. No other release was
compared.

## Memory layout

The game is one load and uses the whole 64K.

| Thing | Where |
|---|---|
| Main loop, title, high scores, ending | `$0850`-`$0FF7` (`game_start`, `main_loop` `$08E0`) |
| Objects: handlers, collisions, scoring | `$1014`-`$1DAB` (`run_objects` `$116C`, `object_handlers` `$11BF`) |
| Spawn points and spawners | `$1DAC`-`$2652` (`spawn_lists`, `run_spawn_points` `$1E02`, `spawner_table` `$1FAA`) |
| Weapon, knight, level colours, panel | `$2653`-`$2F2D` (`run_weapon` `$2687`, `knight_control` `$2BAA`) |
| Scrolling, sorting, raster interrupts | `$2F2E`-`$3445` (`copy_map_to_screen` `$2F3F`, `sort_objects` `$311E`, `irq_entry` `$31E5`) |
| Variables | `$3446`-`$35A9` (object tables of 16 entries from `$3452`) |
| The two tunes | `$3800`-`$3FE7` (`tune_hiscore` `$3800`, `tune_game` `$3B14`) |
| The map | `$4000`-`$BFFF`: 128 rows of 256 characters, row n at page `$40`+n |
| Music driver and sound effects | `$C000`-`$CFFF` (`play_sound` `$C9B1`, `effect_play` `$CAFA`) |
| Sprites, blocks `$40`-`$CA` | `$D000`-`$F2BF` (block n at `$C000`+n×64, VIC bank 3) |
| Panel characters `$58`-`$7F` | `$F2C0`-`$F3FF` (character set `$F000`) |
| Screen | `$F400`-`$F7FF` |
| Play area character set | `$F800`-`$FFFF` (blocks `$FC`-`$FE` share `$FF00`-`$FFBF`) |

During play `$01` is `$35`, so the RAM under the BASIC and KERNAL ROMs
is visible; `$D000`-`$DFFF` is I/O for the CPU and RAM for the VIC.

Conventions the code keeps:

- Sixteen objects, each a column of the tables `obj_x` (`$3452`) to
  `obj_direction` (`$3510`). Objects 0-13 are enemies, platforms and
  pickups, object 14 is the thrown weapon, object 15 the knight. A free
  object has type 0. `park_object` (`$307B`) moves one off screen.
- An object's type picks its handler in `object_handlers` (`$11BF`);
  types 0, 9 and 17 have none (an RTS).
- A spawn point is three bytes, column, row and spawn type, in three
  lists per level; its spawn type picks a routine in `spawner_table`.
- Coordinates are sprite coordinates. `cell_attribute` (`$2653`) turns
  a point into a map cell: column `map_col` + x/8 - 2, row `map_row` +
  y/8 - 4.
- Text uses the game's own character codes: space `$66`, A-N `$67`-`$74`,
  P-Z `$75`-`$7F`, digits `$58`-`$61` (the letter O is the digit 0, `$58`),
  `.` `$62`.
- Scores are BCD in hundreds: `score` (`$3598`) holds the four digits
  shown before the two fixed zeros.

## Timing

- `frame_counter` (`$3448`) counts frames; the raster interrupt at the
  top of the play area (`irq_play_top` `$32FE`) increments it and
  `wait_for_frame` (`$319D`) waits for it to change. PAL, 50 frames a
  second.
- The clock (`tick_timer` `$0F28`) starts at 2:59 for each life and
  counts 50 frames a second.
- Spawners time themselves from `frame_counter`'s low bits: a red raven
  every 256 frames (`spawn_red_raven` `$2228`), a flitter every 128
  (`$2257`), a monk every 64 (`$2294`).
- The tune steps every 4 frames (`tempo` `$C087`).

## Controls

Joystick in port 2 (`$DC00`), read in `knight_control` (`$2BAA`),
`knight_on_foot` (`$2C23`) and `throw_weapon` (`$26C4`): left and right
walk, up jumps (once per press, `up_held` `$3526`) or climbs a ladder,
down crouches or climbs down, fire throws. One weapon is in the air at a
time. The keyboard is never read. The NMI vector points at an RTI
(`nmi_ignore` `$31E4`), so RESTORE does nothing.

## Graphics

- The screen is 38 columns by 24 rows of multicolour characters, with the
  map copied whole to the screen each time it scrolls (`copy_map_to_screen`
  `$2F3F`), 19 rows of play area above a six-row panel.
- Raster interrupts (`irq_entry` `$31E5`) split the screen: the play area
  uses the play charset at `$F800`, the panel the charset at `$F000`; a
  blanking interrupt at line `$C6` hides the join with an invalid mode.
- Sixteen objects share the eight sprites: `sort_objects` (`$311E`)
  sorts them by y, and `irq_sprites_more` (`$33A2`) reuses sprites down
  the screen.
- Every 16 frames `irq_panel` (`$3243`) swaps the bitmaps of play
  characters `$FC` and `$FD` (`$FFE0`-`$FFEF`): the red strip under
  level 2's bridge flickers.
- The knight's 20 poses are blocks `$40`-`$53` in armour and `$80`-`$93`
  without (`armour` `$3527` holds the base).

## Mechanics

- A hit while armoured knocks the knight back and takes the armour
  (`check_knight_hit` `$1129`, armour base `$40` to `$80`); a hit without
  armour sets `$C0`, and `knight_set_block` (`$2DEC`) then starts the
  death. Running out of time does the same (`tick_timer`).
- Weapons (`weapon` `$3528`): lance, torch, dagger, axe, shield, each
  with its own flight (`weapon_handlers` `$269E`). Lance and dagger turn
  into a spark on a wall; torch and axe fly in an arc; the torch burns
  on the ground for 30 frames; the shield has no wall check.
- Pots (`obj_pot` `$1902`) fall when their carrier dies and hold a money
  bag (two chances in four), a statuette (one in four) or the next
  weapon (one in four) (`pot_contents` `$1995`).
- The halfway restart point is a spawn point of type 24
  (`spawn_restart_point` `$1FFB`) that records where the next life starts.
- At each level's end the giant (`obj_giant` `$1A23`) drops the key;
  with the key the knight walks right by himself and the level ends
  (`knight_on_foot` `$2C23`). Level 3 ends with the dragon.
- After level 3 the ending (`ending_sequence` `$0DA1`) shows the
  princess, and play goes on from level 0 with the score and lives kept
  (`$092B`).
- An extra life is given only when the score's high byte becomes exactly
  5, at 50,000 points (`add_score` `$0F88`).
- A routine for a continue screen (`show_game_over` `$0E34`, "PRESS FIRE
  TO CONTINUE") is in the game, but nothing calls it.

## Data tables

| Table | Address | What |
|---|---|---|
| `object_handlers` | `$11BF` | 32 handler addresses by object type |
| `respawn_by_type`, `harm_by_type` | `$11FF`, `$121F` | per type: freed spawn point, harmful |
| spawn lists | `$1E6E`-`$1FA9` | levels 0, 1, 3, 2 in that order |
| `spawner_table` | `$1FAA` | 25 spawner addresses |
| `weapon_handlers` and weapon tables | `$269E`-`$26BD` | flight, colour, speed, block |
| level limits | `$2919`-`$2928` | start row and y, top and bottom rows |
| level colours | `$296C`-`$2AE9` | multicolours, charset, row colours |
| `char_attributes` | `$2E2A` | 256 bytes: bit 0 solid, bit 1 ladder, bit 2 sprites behind |
| hiscore tables | `$0D10`-`$0DA0` | places, names, scores |

## Sound

Mark Cooksey is credited on the title screen for the sound effects.

- `play_sound` (`$C9B1`) runs once a frame from the main loop: the tune
  (`music_step` `$C31D`), the voices' effects (pulse sweep, octave
  flutter, trill, slide), drums every few frames and the sound effects.
- Two tunes: `tune_game` (`$3B14`), heard on the title screen and in
  play, restarted at each life; and `tune_hiscore` (`$3800`), on the high
  score screen.
- A pattern note is a length byte under `$C8` and a note byte (low
  nibble the note in `note_freqs` `$C525`, bits 4-6 the octave). The
  note table's C is `$2187`, the NTSC value for 523 Hz, so on a PAL
  machine the music is about 4 % flat.
- Sound effects (`effect_play` `$CAFA`) take voices 1 and 2 from the
  music and give them back. Of the twelve, the game asks for 1, 4, 5, 7
  and 11 (`effect_table` `$CC20`).

## Register census

`python3 kit/cpu/census.py` on `work/entry.vsf`: 164 instructions name
57 registers.

| Register | What the game does with it | Routine |
|---|---|---|
| `$0001` | banks the BASIC ROM out (`$35`) | `install_raster_irq` `$31A6` |
| `$D000`-`$D00F`, `$D010` | sprite positions, written for the panel and by the multiplexer | `irq_panel` `$3243`, `irq_sprites_more` `$33A2` |
| `$D011`, `$D016` | fine scroll, 38 columns and 24 rows, the invalid mode at the panel's edge | `$2F2E`, `irq_panel_blank` `$31F1` |
| `$D012`, `$D019`, `$D01A` | raster interrupt lines, acknowledge, enable | `$31A6`, `irq_entry` |
| `$D015`, `$D01C`, `$D025`, `$D026` | all sprites on and multicolour, white and red | `video_setup` `$2929`, `$0895` |
| `$D017`, `$D01D` | no stretched sprites | `game_start` |
| `$D018`, `$DD00`, `$DD02` | VIC bank 3, screen `$F400`, charsets `$F800` and `$F000` | `video_setup`, raster handlers |
| `$D01B` | sprites behind the scenery or in front | `knight_move` `$2D5D`, `spawn_sprites_in_front` `$202F` |
| `$D020`-`$D023` | black border and background, the level's two multicolours | `set_level_colours` `$297A` |
| `$D027`-`$D02B` | sprite colours | panel and multiplexer |
| `$D400`-`$D418` | the music driver and the sound effects | `$C000`-`$CFFF` |
| `$DC00` | joystick in port 2 | `knight_control`, `throw_weapon`, name entry |
| `$DC0E` | stops CIA 1's timer A, so only the raster interrupts run | `install_raster_irq` |

Never named: the sprite collision registers (`$D01E`, `$D01F`), so every
collision is worked out from positions; `$D024`; the light pen; the
keyboard lines of `$DC01`.

## Strings

`kit/cpu/strings.py` finds no text in PETSCII or screen codes: every
text is in the game's own codes, decoded with the table under "Memory
layout". Decoded: the panel's `TIME`, `WEAPON`, `SCORE`, `TOP`
(`panel_text` `$2B08`); the title screen, drawn from the map at rows
`$24`-`$36` (`ELITE SYSTEMS LTD PRESENTS`, `PROGRAMMING BY CHRIS
BUTLER`, `GRAPHICS BY CHRIS BUTLER`, `SOUND EFFECTS BY MARK COOKSEY`,
`COPYRIGHT 1986 BY JAPAN CAPSULE COMPUTERS UK LTD`); the high score
screen (`hiscore_screen_text` `$0B88`); `WELL DONE YOU HAVE SAVED THE
PRINCESS` (`ending_text` `$0E0F`); `GAME OVER` and `PRESS FIRE TO
CONTINUE` (`game_over_text` `$0E78`); the default names `CHRIS`,
`MUSICMAN`, `ELITE`, `CAPCOM`, `ALISTAIR`, `DAVE`, `KAY` (`hiscore_names`
`$0D30`).

The name entry screen is in memory twice: `hiscore_screen_text`, which
`hiscore_name_entry` (`$0B0D`) prints, and an unused one with another
layout in map rows `$24`-`$35`, columns 40-79. `copy_map_to_screen` is
the only routine that draws from the map; outside play only the title
calls it, for column 0.

## The listing's error rate

Sample, seed 1612: 60 of the listing's 649 comments drawn at random
(`python3 kit/scripts/sample.py draw`), checked by one checker on
claude-opus-5-5 that wrote none of them. 8 were wrong in a detail and
none in their main claim: a test read the wrong way round (which objects
are parked off screen), a table described by most of its rows (the
dragon's starting heights, the weapons' left-facing blocks), the ground
pot left out of what scores 200 points, a caller list naming one of four
(the carried pot), a flag cleared on two paths described with one, a
command that adds filter bits described as setting them, and the
giant's four sprite blocks read as two poses. All 8 were corrected, and
two more comments holding the same beliefs (the giant on the ground, the
ground pot's sprite) with them. The estimate is 13.3 % wrong, with a 95 %
interval of 6.9 % to 24.2 % (Wilson); the checker may have missed some.
That is over the mark of 2 in 60, so an audit of every comment is
recommended.

## Live tests

- *live*: all four levels and the ending reached by setting
  `level_number` (`$3536`) at `set_level_limits` (`$0FD7`); screenshots in
  `reference/`.
- *live*: the high score table and the name entry seen after a game
  ended (`reference/high-scores.png`).
- *run* on the kit's machine (`kit/c64/machine.js`), level 4 with its own
  enemies: a hit near the top of a jump (`check_knight_hit` sets y speed
  -4 again) lifts the knight through the roof, because `knight_move`
  makes a solid cell a floor only while he falls. Above it the screen
  shows the title's text and the unused name entry. The recorded joystick
  is in `discoveries.html` (`roof`), held by `roof-browser.js`. A search
  of level 4 without enemies found no other way to bring the text into
  view. Not tried in VICE.

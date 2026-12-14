# Powerball — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The Mastertronic cassette of 1986 (code by Patrick Strassen), from the
raw tape file named in `orientation.md`, loaded on a 16 KB PAL Commodore
16 in plus4emu. A 256-byte boot file loads over the stack page at
`$0140`, Novaload's turbo loader reads one block, `$1000`-`$3FFE`
(12,287 bytes, the file `NOVA`), and the boot file calls `$1677`
(`start_game`). Nothing is loaded after that: the whole game is that one
block. *(live)*

The game takes its interrupt through the KERNAL's vector at `$0314`
(`init_video_and_irq`) and ends it with its own pulls and `RTI`
(`irq_handler`). It calls no KERNAL routine, and reads the keyboard and
the joystick through TED itself (`read_controls`). The ROMs stay paged
in: `$FF3E` and `$FF3F` are never written.

## Memory layout

| Thing | Where |
|---|---|
| Variables | zero page, `$02`-`$6A` (`joy_dx` to `cheat_on`) |
| The ball's working shape | `$0333`-`$037A`, three columns of 24 lines (`ball_shape`); the nine characters under it at `$037B` (`ball_under`) |
| The missile's and the meanie's working shapes | `$0384`-`$03A7` and `$03A8`-`$03F8` (`missile_shape`, `meanie_shape`) |
| The play area kept during GAME OVER | `$05F5`-`$06F4` and `$0800`-`$08FF` (`save_play_area_show_game_over`) |
| The play screen | colours `$0800`-`$0BE7`, characters `$0C00`-`$0FE7` |
| The BASIC line `0 SYS5751` | `$1001`-`$100F` (`basic_sys_line`) |
| Code and tables | `$1010`-`$17FF` |
| The character set | `$1800`-`$1FFF`, 256 multicolour characters (`charset`) |
| The panel screen | colours `$2000`-`$23E7`, characters `$2400`-`$27E7`, with code and tables in the cells that never show (`panel_colours`) |
| Code and tables | `$27E8`-`$30FF` |
| The map | `$3100`-`$3C63`: nine levels of 81 block columns, 4 bytes a column (`level_map`) |
| The events | `$3C64`-`$3F4C`: one entry for each block column (`level_events`) |
| Code | `$3F50`-`$3F92`; zeros to `$3FFE` |

## Screen

Two raster interrupts a frame split the screen (`irq_handler`). At line
57 the play screen (`$0800`) takes over, in multicolour with the
horizontal fine scroll, background black, colours `$D2` (red) and `$F7`
(yellow), and the cells' own colour blue (`fill_play_colours`). At line
153 the panel screen (`$2000`) takes over again, with no scroll, so the
play area is the play screen's rows 7 to 18 and the panel is rows 0 to 6
and 19 to 24 of the other screen. Both use the character set at `$1800`
(`$FF13` = `$19`). *(live: screenshots)*

The game's rows: game row r is screen row r + 4 (`row_addr_lo`,
`row_addr_hi`, `$0CA0` + 40r). Game rows 0 to 2 and 15 to 16 are play
screen rows hidden behind the panel; `pause_and_clear_edges` clears them
every frame, because the platforms move through them.

## Timing

A PAL frame is 49.86 a second (`kit/skills/c16/c16-reference`,
"Timing"). The interrupt moves and draws the ball once a frame
(`move_ball`, from the bottom split); the main loop runs once a frame,
waiting for `frame_flag`.

| What | How often | Source |
|---|---|---|
| A unit of the timer | 48 frames (`tick_timer`) | *live*: the timer changed at frames 104, 152, 200, 248, 296 |
| The first unit after the hand-over | 76 frames: `tick_timer` counts from a byte the loader leaves at `$54` | *live*; the Play tab adds the byte as the C16 holds it |
| The timer at the start of a level, and of each ball | 100 units, about 96 seconds | `clear_objects_add_time`, `refill_timer` |
| Points for staying alive | 1 every 5 frames, about 10 a second | `score_tick` |
| Gravity | `fall_gravity` added to `ball_dy` every 6th frame; `fall_gravity` itself grows by 1 every 6th frame and restarts at 0 at each bounce | `apply_gravity`, `step_gravity`, `add_gravity_now` |
| The scroll | 2 pixels a frame while the ball pushes at column 27; a whole character at a time when a level fills the screen (40 frames) and at each game over | `move_ball_right_shift`, `scroll_in_screen`, `shift_map_one_char` |
| A level | 243 columns of characters, the 40 that fill the screen included | `main_loop` |
| A lost ball | two noises, then 104 frames | `lose_ball` |
| The bonus at a level's end | four beeps, then one unit of the timer a frame, 10 points each, then 96 frames | `level_bonus` |

## Controls

The joystick in port 2, read through `$FF08` (`read_controls`).
Left and right are taken only when the ball bounces (`bounce_off_floor`,
`check_landed_inside`). Fire held at a bounce makes it a higher one:
-3 lines a frame on the first, -5 on each one after while fire stays
held (`big_bounce`), against -2 without fire. A push in the air waits
for the next bounce, up to 21 frames, 36 on a high bounce. *(live: right
pressed at frame 155 mid-air; the ball moved first at the bounce at
frame 172)* SPACE pauses and fire goes
on (`check_pause`); ESC starts a new game (`main_loop`). *(live: pause)*

`read_controls` reads ESC and SPACE last, leaving the keyboard latch
`$FD30` on row `$7F`, and selects the joystick the next frame without
clearing it. TED then reads that row's keys with the joystick, so 1,
CLR/HOME, CTRL, 2 and RUN/STOP work as up, down, left, right and fire.
*(live: each key read as its direction)*

On the GAME OVER screen, fire starts a new game and up or down on the
joystick continues (`game_over`). Fire is read first, so fire with down
starts a new game. *(live: continue)*

## Graphics

The ball is 8 multicolour pixels wide and 16 lines high, two characters
by two (`ball_bitmap`), drawn as nine characters, `$47` to `$4F`, three
by three, so it can move a pixel at a time within them (`draw_ball`).
`ball_x_shift` (0 to 4) and `ball_y_shift` (0 to 7) say where it sits.
The falling drop, the missile and the meanie are drawn the same way, as
characters built every frame from the background with the object laid
over it (`move_faller`, `move_missile`, `move_meanie`); the two moving
platforms are characters whose picture is shifted a line a frame
(`move_riser`, `move_sinker`).

## Mechanics

- **What the ball touches** (`classify_char`): characters `$50`-`$60`
  are solid, `$61`-`$69` the chalice, `$6A`-`$83` deadly, the rest
  empty. The falling drop, the missile and the meanie are found in a
  second way too: a character of theirs under the ball, or the ball's
  under theirs, sets `death_flag` (`check_char_under_ball`,
  `check_ball_below`, `move_missile`, `move_meanie`).
- **The ball's box** (`bounce_ball`): the tests look at the cells around
  the ball's three by three characters: the three under it, the three
  over it and the three beside it on the side it moves to. The picture
  is two characters high, but the box is three, so the ball needs three
  free rows to move into a gap.
- **Bounces** (`bounce_off_floor`, `bounce_off_ceiling`,
  `bounce_off_walls`, `check_landed_inside`): a floor sends the ball up,
  a ceiling turns it down, a wall turns its sideways speed round.
- **Bounce heights** (`bounce_ball`): over a floor, without fire, each
  bounce rises 18 lines and takes 21 frames (0.42 seconds). With fire
  held, the first rises 30 lines in 27 frames and each after it 66 lines
  in 36 frames (0.72 seconds), hanging 6 frames at the top. `ball_dy` is
  held between -7 and +5. *(`Power.bounce` in `reference/power.js` runs
  `bounce_ball` on the kit's 6502 and gives the Machine's level 1 arcs
  frame for frame, 249 frames with fire let go and 238 with fire held:
  `test_power.js`)*
- **Points** (`score_tick`, `level_bonus`): a unit of time spent in play
  is worth 9.6 points (a point every 5 frames, 48 frames a unit), and a
  unit left at a level's end 10, so a fast level and a slow one score
  nearly the same.
- **Losing a ball** (`death_flag`): something deadly, a falling drop,
  missile or meanie touching it, falling to game row 14
  (`fall_out_of_screen`), or the timer passing 000 (`tick_timer`).
- **Balls** (`lives`, `reset_score_and_lives`, `lose_life`): four
  spares and the one in play; the game ends when a ball is lost with no
  spare. Nothing gives a ball back.
- **The chalice** (`take_chalice`): 1,000 points, added as four of
  250, and the jingle, once a level. Each level has exactly one block
  column with chalice tiles, at block column 76, 39, 64, 64, 76, 65, 27,
  56 and 51 of levels 1 to 9. *(map searched)*
- **The restart** (`find_landing_place`): the next ball comes down above
  the first three free cells, from column 6 of row 17, with bricks
  (`$55`) under all three. With none by column 35 it takes an odd
  column from 1 to 15 from TED's timer (`landing_place_fallback`).
  The search finds bricks on every screen of levels 1 to 9, and fails on
  146 of the 204 screens of the level after the last. *(the search run
  on the 6502 for each screen of `Power.level`)*
- **Objects** (`level_events`, `draw_new_column`): each block column
  carries one event, read as it scrolls in: a falling drop (1, with its
  screen column), a missile at the ball's height (2), a rising platform
  (3), a sinking platform (4), a meanie (5, with its row). One of each
  kind can be on the screen at once: a new one takes the place of the
  last. Level 1 has none. Over the nine levels: 7 falling drops, 10
  missiles, 10 rising and 7 sinking platforms and 9 meanies. An object
  comes in at screen column 37 and an event is read when its block
  column reaches screen column 39. The two closest of a kind are level
  2's rising platforms (map columns 108 and 147: the first is at screen
  column -2 when the second comes in) and level 7's drops (156 and 189:
  the first at -3), so none is replaced while it shows. *(`Power.events`,
  held to `draw_new_column` run 243 times on the 6502: `test_power.js`)*
- **The cheat** (`check_cheat_keys`): on the GAME OVER screen, holding
  3, W, A and E sets `cheat_on` and turns the border red. Any key from
  the same columns of the keyboard rows `$FB`, `$F7` and `$DF` does as
  well, such as 5, R, D and T. With it on, nothing costs a ball, and
  falling to the bottom bounces the ball back up (`cheat_and_score_tick`,
  `cheat_bounce_up`). Only a new start of the program turns it off
  (`init_game_video`). *(live: both sets of keys)*

## The end of the map

- The map holds nine levels. Levels 1 to 8 end with an END sign; level
  9 ends with a brick mass whose lowest step leaves a gap two characters
  high over the floor (`level_9_map`). The ball's box needs three, so no
  ball gets in. *(live: with the cheat on and right held, the ball
  stopped at column 26 with `level_cols` at 239 of the 243 that end a
  level)*
- Each game over scrolls the map one character left before GAME OVER
  shows (`shift_map_one_char`), and a continue keeps it. Patrick
  Strassen added this after testers at Mastertronic got stuck, so a
  player would get past any obstacle in the end (his comment on the
  Mastertronic Collectors Archive, 3 September 2024). At the end of
  level 9 it is four game overs: `level_cols` went 240, 241, 242, 243,
  and after the fourth continue the level ended with its bonus. *(live)*
- After level 9 the map pointer runs on into the events and the code.
  The next "level" is built from the events read as block numbers, block
  255 again and again: a wall of chalice and deadly characters with no
  floor. Every ball falls through it. *(live)*
- `check_map_end` was meant to start the map again at level 1 when its
  pointer reached `$3FF0`, but it reads `$1111`-`$1112` instead of
  `$1112`-`$1113`, so it never does. Had it worked, it would still have
  let the game read 908 bytes of events and code as map first, 227 block
  columns, about 2.8 levels, since the map ends at `$3C63`.
- Plus/4 World's monitor command `F 0E75 0E7F 20` clears the play
  screen's row 15 from column 29: its first cell is the brick that stops
  the ball at the end of level 9 (`$0E75` is `$0C00` + 629, row 15,
  column 29). *(live: the ball, its box at columns 26 to 28, stopped
  against that cell)*

## Data tables

| Table | What |
|---|---|
| `tile_ptr_lo`, `tile_ptr_hi` | 40 blocks, each a tile of 3 by 3 characters, 9 bytes, by columns from the top |
| `level_map` | 4 block numbers a column, for the bands at screen rows 7, 10, 13 and 16 |
| `level_events` | `$FF` nothing; 1 col; 2; 3; 4; 5 row |
| `row_addr_lo`, `row_addr_hi` | game rows 0 to 14 on the play screen |
| `ball_cell_offsets` | the ball's nine cells, by columns |
| `game_over_letters` | the big GAME OVER, character `$1A`, and `$FF` for cells left alone |
| `jingle_notes`, `jingle_lengths` | the jingle's notes after the first |
| `sound_routine_lo` | the eight sound routines, two to each voice and job |

Where each level starts (`start_map_at_level_1` sets level 1's; the
others follow on):

| Level | Map | Events |
|---|---|---|
| 1 | `$3100` | `$3C64` |
| 2 | `$3244` | `$3CB5` |
| 3 | `$3388` | `$3D06` |
| 4 | `$34CC` | `$3D59` |
| 5 | `$3610` | `$3DAC` |
| 6 | `$3754` | `$3E00` |
| 7 | `$3898` | `$3E53` |
| 8 | `$39DC` | `$3EA7` |
| 9 | `$3B20` | `$3EFA` |
| after 9 | `$3C64` | `$3F4D` |

Blocks 6 to 9 (`tiles_6_to_9`) are floors of characters `$50`-`$54`,
which are blank but solid; the map never uses them. *(map searched, 2916
bytes)*

## Sound

TED's two voices. Voice 1 plays the bounce (a rising chirp, about 108
to 122 Hz, `bounce_sound_frame`) and beeps (`beep_sound_frame`): four
at pitch `$C4` at a level's end, then more at `$7F` while the time left
is counted (`level_bonus`). `resume_play` asks for a beep each time play
starts, but the ball lands within a few frames and its bounce takes
voice 1: at a level's start before the beep begins, so it is never
heard, and after a lost ball after three frames. Voice 2 plays the
jingle, seven notes, at the start of each level and when a chalice is
taken (`start_jingle`, `jingle_frame`), and noises: two when a ball is
lost (`noise_step` `$80`, then `$30`), one at 90, 80 and each ten down
to 10 units (`$BD`), and one at each unit below 10 (`2`)
(`start_noise_sweep`, `tick_timer`).

TED has one volume for both voices. Every effect sets it to 15 and lets
it fall by one a frame, and the jingle's notes last until it reaches 0:
`jingle_lengths` holds each note's starting volume. Alone, the notes
(`$342`, `$356`, `$371`, `$356`, `$342`, `$356`, `$32A`, close to D, E,
G, E, D, E and C above middle C, a little flat) last 16, 11, 16, 10, 9,
10 and 17 frames. With a bounce every 21 frames, as when a chalice is
taken, the last note starts at frame 60 instead of 72. *(`Power.sound`
in `reference/power.js` runs the game's sound routines on the 6502 and
writes the same registers and values as the Machine in play, in the
same frames, for the jingle, a bounce, a lost ball and the beep after
it: `test_power.js`)*

## Graphics shared by mistake

The missile's picture is 4 cells by 8 lines, its point on the left and
its last column empty. Its tail cell uses character `$7B`, the first of
the meanie's (`move_missile` counts its characters down from `$7B`,
`move_meanie` up from it), so while both are on the screen the cell
behind the missile shows the meanie's top-left corner. Level 8 brings
a missile and a meanie in close enough to show it in ordinary play.
*(live: `reference/missile-alone.png` at frame 2244 and
`reference/missile-with-meanie.png` at frame 2261 of a level 8 game; the
red outline marks the missile's four cells and the yellow square its
tail cell, drawn over the Machine's own screen)*

## Leftovers

Code no path reaches: `$12EA` (an older drawing of the ball), `$16F0`,
`$17B3`, `$209A`, `$2987`, `$29DC`, `$2EE8` (750 more units of time),
`$2F78` (an older GAME OVER), `$3057`, `$308E`, and three NOPs and RTSs
after jumps. Searched with the references search for every address;
none is named by an instruction or a pointer.

## The listing's error rate

Seed 1214 drew 60 of 361 written comments for a check by an Opus 5.5
agent that wrote none of them. Five details were wrong, an estimated
8.3% before corrections (95% Wilson interval 3.6–18.1%). The minimum
established was 5 of 361, or 1.4%. The checker may have missed errors.
All five were corrected: each of the four bands reads its own block's
tile; blocks 6 to 9 sit in row 21 of the panel's colours, under spaces;
two panel colour records named the wrong rows; the first life icon's
bottom half starts at `$27A8`; GAME OVER's skipped cells are `$FF`, not
`$80`. This was a sample, over the mark. The full listing still needs an
audit.

## The Play tab

The port in `port/src` runs in lockstep with the game's code on the
kit's C16 for nine sessions of 20,000 frames, one from each level and
one past the map's end, with the same memory and TED writes at every
pass (`port/test/lockstep.js`). The page's pacing (`cost.json`) was
fitted on sessions 1 to 6, 8 and 9, which it matches within 1.4% to
3.1% of the C16's frames; session 7, left out of the fit, is within
1.41%. `test_play.js` holds the published page to the game.

The tab's Skip to the tunnel plays level 9 from its start with a
recorded stick, one setting for each bounce, until `level_cols` reaches
239 with the ball at the tunnel's mouth: 110 bounces, 2,976 frames, no
ball lost, 42 units of time left. `port/scripts/tunnel-run.js` found the
run on the game's own code on the kit's C16. Given the same stick, the
C16 reaches the same frame, play screen, ball and time, and right held
then keeps the ball at the mouth on both (`test_play.js`).

## Live tests

All in plus4emu 1.2.11 from `work/entry.p4emu`, with the scripts kept in
`work/`:

- The jump to level 9: a stop at `scroll_in_screen` on a new game, with
  `map_read_ptr` set to `$3B20` and `events_ptr` to `$3EFA` (`work/lv9-start.p4emu`).
- The passage, the four continues and the level after it: above.
- The cheat, the pause, the timer and the keyboard keys: above.

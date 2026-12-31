# Buggy Boy — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Elite's 1987 disk release, protected with Para-Protect (the directory
says so). The game's own credits (`credits_text`, `$C6DD`) read
PROGRAMMING BY DAVE THOMAS, GRAPHICS BY BOB THOMAS, ELITE SYSTEMS LTD
1987, TAITO CORPORATION 1987, DEVELOPED BY TATSUMI. No music credit is
stored. A stray text after the course tables, `N0:BUGGFSPHASE3` at
`$9FF0`, is read by nothing.

## Memory layout

| Thing | Where |
|---|---|
| Game start, title, course menu | `$0800`-`$0D67` |
| The race's interrupts (four, chained) | `$10E3`, `$11C5`, `$134C`, `$141A`; common exit `$144C` |
| Roadside objects: streams, start and update routines | `$1577`-`$24FB`, tables `$16E1`, `$1737` |
| Course map drawing, course names | `$25C0`-`$2676` |
| Race set-up and main loop | `$2700`-`$2896` |
| Road drawing into the bitmap | `$289C`-`$3502`; geometry `$3508` |
| Steering, bends, ramps, walls | `$3628`-`$3F71`; road line tables `$3E00`-`$3F1F` |
| Sprite shapes (bank `$4000`) | `$4000`-`$43FF` (shapes 0-`$0F`), `$4800`-`$67FF` (`$20`-`$9F`), `$7000`-`$73FF` (`$C0`-`$CF`), `$7FC0` (`$FF`) |
| Text screen | `$4400`-`$47E7`, sprite pointers `$47F8` |
| Character set | `$6800`-`$6FFF`, inside the bitmap's unused rows |
| Bitmap shown as the road | `$7400`-`$7F3F` (rows 16-24 of the bitmap at `$6000`) |
| Tunnels: entrance, exit and their tables | `$8003`-`$8FFF` |
| Tables, timing, flags, score, clock, map marker | `$9000`-`$9D31` |
| Graphics stores (crash, riding up, course swaps) | `$A000`-`$AFFF` |
| Buggy, engine, end of game, high scores | `$B000`-`$C7FF` |
| Music and sound driver | `$C800`-`$CFEB` |
| Course data (all five) | `$D000`-`$EC88`, under the I/O and KERNAL; working area `$E095` |
| Clock rates, band lines, panel bits, buggy set-up | `$ECB0`-`$EFFF` |
| Course colours, bonus screen, streams, water, tunnels | `$F000`-`$FFF0` |

Every ROM is banked out in play (`$01`=`$35`); the game handles its own
interrupt through `$FFFE`, and points the NMI and reset vectors at an
RTI (`$0932`), so RESTORE does nothing. Video bank `$4000` throughout.

## Timing

- The race runs from the raster interrupts. The handler on line 0
  (`irq_top_of_frame`, `$11C5`) calls all the per-frame logic: controls,
  objects, flags, score, clock, music. The main loop at `$2861` draws the
  road, the hills and the structures as fast as it can.
- The clock (`count_down_clock`, `$9BF7`) takes one from TIME every 36 to
  56 frames, by course and leg (`clock_rates`, `$ECB0`): one unit of TIME
  lasts 0.72 to 1.12 seconds, under a second on every leg but North's and
  West's first (52 and 56 frames) and West's second (50). Offroad's is
  48 frames.
- A race starts with 70 units of TIME. The checkpoints that end legs 1 to 4
  add 70, 60, 50 and 50 (`$B3E0`, read by `add_leg_time`, `$B37F`, before
  the leg number goes up; seen on North), plus two units for each TIME gate
  taken since the last one.
- The engine steps the speed every 1, 2 or 4 frames by gear and speed
  (`speed_and_gears`, `$B4A2`).

## Controls

Port 2 only (`$DC90`, a mirror of `$DC00`, is read for the stick). Up
raises the target speed, down lowers it, left and right steer, fire
changes gear (`change_gear`, `$B586`). The keyboard is read once a
frame with every row selected (`$11C5`): a key on keyboard line PB1 (RETURN, W, R, Y, I, P, * or the
left arrow) abandons the game; a key on line PB7 (RUN/STOP, /, comma, N,
V, X, left SHIFT or cursor down) pauses, and a second press after a
release resumes.

## Graphics

- The screen is text above line 124 (the panel), a 24-row text band for
  the horizon's hills (`irq_horizon`, `$134C`, scrolled sideways with
  `$D016` as the road bends; when they move a whole character the free
  end is filled after the move, with the wrong cell, so one column is
  lost for good and the hills go round in 39 columns), and a multicolour bitmap below line 179.
- The road is drawn by `draw_road_rows` (`$289C`): 72 rows, four lines
  each (the two kerbs of the road, `$3E48` left and
  `$3E00` right, and the outer line of the verge on each side, `$3ED8` left
  and `$3E90` right) whose X on each row comes
  from straight lines in perspective (`compute_road_lines`, `$3508`)
  plus a per-row bend offset (`$0490`). Only the edges are drawn; each
  pass rubs out last pass's strips first.
- A bend is a record of the leg's bend stream (two distance bytes and a
  signed size in steps); `apply_bend` (`$3929`) makes one step a pass
  through `bend_rows_right`/`bend_rows_left` (`$9288`/`$92B7`), which add
  to each row's offset less the nearer the row: run on the site's 6502
  from `race_start`, eight steps one way moved the far row 42 pairs of
  pixels, the middle row (36) 3 and the bottom row 0; six the other way,
  36, 3 and 0. Offroad's eleven bends sum to 0 and stay within 9 steps
  either way. Nothing reads `bend_rate` (`$02B5`); the bend is read only
  by `compute_road_lines`, the hills' scroll (`$B62E`) and type $1B's
  update (`$BA41`).
- Steering (`turn_road_left`/`turn_road_right`, `$36F4`/`$3808`) changes
  only the four lines' slopes by the turn rate, so the far row stays and
  the near rows swing; three steps at the race's turn rate of 8 took the
  heading `$02B4` from 128 to 152.
- `race_start` (`$2700`), run from the listing's bytes on the site's
  6502 until its loop at `$2861`, gives the same four line tables and the
  same bitmap `$7400`-`$7F3F` as `work/play-offroad.vsf` (0 bytes differ).
- The rushing kerb stripes are not drawn: the kerbs are in the
  bitmap's background colour, 13 raster splits change that colour
  between the course's two kerb colours (`irq_ground_stripes`, `$10E3`;
  `kerb_colour_1`/`kerb_colour_2`, `$F01E`/`$F023`: red or orange, and
  white), and the set of lines moves through five sets
  (`band_line_sets`, `$ECC9`). The grass is its own colour (`$F019`) and
  does not change. Each colour swap also adds ten points (`$119C`).
- In a crash the buggy's two sprites stand one above the other
  (`crash_sequence`, `$9806`): pairs 1 and 4 put the second sprite 16
  lines above the first and 2 pixels right, pairs 2 and 3 21 lines above
  at the same X (`$98CF`, `$98F7`, `$9929`); read from VICE's sprite
  registers in a crash on Offroad, 18 December 2026, counts 2 to 96.
- Every object on the road is a sprite; it grows by stepping through
  larger shapes as it nears (`$1905` and the other update routines), and
  the perspective table (`$913C`) gives its line. The upper part of the
  screen reuses sprites for the start banner and the overhead beam.
- A tunnel is object type $13 (or $25) and then type $14. The entrance
  (`draw_tunnel_entrance`, `$8003`) recolours the screen's cells from the
  bottom up in ten stages (above the bitmap characters, in the bitmap its
  colour cells), leaving road cells alone; when complete it sets
  `sky_colour` (`$02B8`) to 0, so the panel goes black, unless
  `tunnel_lit` (`$033D`, type $25) is set. The exit (`draw_tunnel_exit`,
  `$8852`) puts the saved sky rows and the ground back and restores the
  sky colour. Seen live on Offroad leg 1 (record 39, types $13 then $14)
  and North leg 3 (type $25), 18 December 2026; frames in `reference/`.
- Types $28/$29 are a double bridge: water drawn into the road rows from
  the horizon down with a bridge on each side; a buggy in the middle lane
  splashed (North leg 1, 18 December 2026). Type $17 is a big wall over
  one side of the road (Offroad leg 1). Type $16 drives the ramp at
  `$395A` (`ramp_stage` 0 to 9 seen on East leg 1). No object type draws
  a hill.
- Tunnels by leg: every course, except North's legs 1, 2 and 4.
- Each course swaps two or three pages of sprite graphics into place
  (`swap_course_graphics`, `$F6B1`), so its trees and bushes differ.

## Mechanics

- The course data holds, for each leg, an object stream (records of
  distance, type, slot and lane) and a bend stream (distance and size).
  Legs 4 and 5 replay the streams of legs 2 and 3 on every course
  (`$9F8C`, `$9FBE`); Offroad's five legs use one bend stream.
- 43 object types (`$16E1`): lamps on poles, trees, a fallen fir, stumps, palms,
  thorn bushes, lampposts, cactuses, fences, boulders, logs, brick walls,
  stones, barrels, a football, five coloured flags, four gates (500, 250,
  100, TIME), water ($0E starts it, $15 ends it), a double bridge, tunnels,
  a ramp on the left bank ($16), a big wall over the right of the road ($17)
  or the left ($24, once, on North's first leg), a beam overhead. No course
  list holds type $26, which switches South's sea on.
- A record's lane (`$24FE`): 0 the right kerb, 1 the left kerb, 2 and 3 the
  outer lines right and left, 4 the road, 5 and 6 the left and right verge.
  A record comes up when the buggy is about 51 steps short of the thing.
- Gates add 500, 250 or 100 points when driven between their posts; a
  TIME gate adds to `$9BC1`, shown as a flag in the panel. Flags add 30
  each; five in the order the panel shows add 2,000 and turn the order
  round (`$9A95`, `$9B0C`). The football adds 2,000 when kicked.
- Logs throw the buggy into a jump of up to three bounces
  (`jump_sequence`, `$995F`); stones tip it onto two wheels
  (`$B000`); a crash runs 96 frames (`crash_sequence`, `$9806`).
- LO gear accelerates fast at low speed and loses speed above `$A5`
  (165 km/h); HI accelerates slowly from a standstill, fastest in the
  middle band, up to `$E2` (226 km/h) (`$B4A2`).
- Another vehicle (object type $1B, `$BA20`) drives at about 100 km/h
  (`road_speed` `$10`, 96 to 103 on the speedometer): the buggy catches
  it above that speed and loses it below. The lists hold 4 on Offroad, 3
  on North, 4 on East, 2 on West and 4 on South. Close up it
  takes six moves in turn, left, right or straight on (`$BE0C`), 24 pixels further left than right
  each time round. Its place starts at 1 and steps by 2, and the limits
  are tests for `$30` and `$D0` (`$BC6A`, `$BC89`), so neither ever stops
  it. Five of its 23 frames, `$A5C0`, `$A6C0`, `$A7C0`, `$A8C0` and
  `$A9C0`, are never copied (`$BD71`-`$BD96` take offsets 0, `$40`, `$80`). A touch
  crashes a buggy whose stick is centred; one that is steering is turned
  the other way with a thud. Water, a tunnel, a ramp or a wall in front
  of it hides it.
- Points come from the kerbs' colour swaps (10), gates, flags, the
  football and the bonus screen, and from nowhere else: those are the
  only writers of the two counters the score is added from (`$9BF5`,
  `$9BF6`). Time in the air and on two wheels scores nothing.
- In a structure's first stages the road drawer compares the right kerb
  with the wrong row when the structure's side is off the screen: the
  branch at `$29E4` skips the `LDX` that fetches the row.
- The bonus screen (`$F2C1`) shows 2,000, 3,000, 4,000 and 7,000 for legs
  one to four, 10,000 for the finish, 250 for each unit of time left and
  500 for each time gate. It pays a little more than it shows: each step
  of a leg bonus or a gate counts 500 off the screen and adds 510
  (`$F4C6` with A=`$32`), and each unit of time adds 260 (A=`$19`).
- Those are the figures of the other four courses. Offroad shows 2,000 for
  each of legs one to four and 5,000 for the finish, and pays 2,040 and
  5,100.
- `show_time_left` takes ten off the time only once, so a REST TIME of 20
  or more would print a character that is no digit. No fair race was seen
  to finish with that much.
- Each course keeps eight high scores of four digits and three letters
  (`$C557`); the title shows the top five.

- A crash starts by setting the speedometer to 50 (`$9806`, count 1), and then
  calls itself off when the road speed is under 8 (under 40 km/h). The 50
  makes the next frame's road speed 9, so the touch, still there, crashes the
  buggy. On the game's own code from the start line, input only: thing at
  Offroad's side met at 9, 20 and 39 km/h, 50 shown one frame later, 96
  frames of crash each time.
- TIME at 0 stops the engine and the race ends only when the speedometer is 0
  too (`$11C5`). It falls by one a frame: from 100, 150, 196 and 226 km/h the
  buggy rolls 26, 57, 93 and 122 steps. A checkpoint reached on the way adds
  its units and the race goes on. With input only from North's start line, in
  the port: TIME 0 at step 2743 at 195 km/h, leg 2 begun at 25 km/h.
- `test_hit_buggy` (`$EE3B`) lets everything by while the buggy's Y is above
  line `$D0`, so a jump clears walls: North leg 1, log at 1024, brick walls at
  1056. Flags and gates have tests of their own, without the height. A log met
  on two wheels is a crash (`$995F`).
- The other buggy's place across the road is a signed byte: followed on an
  empty road it reaches 127 pixels left after about 1,200 frames and goes to
  the right. The longest stretch a course gives it before water, a wall, a
  ramp or a tunnel is 256 steps, about 650 frames, so a race never shows it.
- The column the hills lose as they wrap is a blank one on every course, so
  a player sees the hills whole.
- Flags and gates set the counter of tens the score is paid from (`$9BF5`)
  and never add to it, so what a gate still owed is lost: with a flag 6, 16
  and 30 steps behind a 500 gate at 200 km/h the two pay 70, 180 and 340,
  and 60 steps behind, the full 530. Offroad's third leg has such a pair.
- The TIME gates counted on the bonus screen are those since the last
  checkpoint, which turns the earlier ones into units and clears them.
- A gate's post touched at 30 km/h or more takes 10 off the speed; the gate
  still pays (`$1E40`).
- **Shortcuts.** The end is reached only through the fifth checkpoint
  (`$F0B3` counts the legs in the panel's digit), and a checkpoint asks only
  for the distance: gates, flags and the lane are not tested. With both
  directions held, right is tested before left (`$B94D`) and up before down
  (`$B4A2`), so the first wins and the second is ignored; the menu wants one
  direction alone (`course_menu`). Neither gives a shortcut.
- A joystick in port 1 pushed down pulls keyboard line PB1 and ends a race,
  as RETURN does; the other four directions do not (the game's own code on
  the kit's C64, 31 December 2026).

## Data tables

- `course_score_tables` (`$C54D`) point at each course's table.
- `$9F80` gives each course's block of data; `swap_course_data`
  (`$ED40`) swaps it with the working area at `$E095`, where West lives.
- `course_colours` (`$F000`): five bytes a table, one per course.

## Sound

The driver at `$C800` has six entries: reset, tune, effect, effect
frame, engine start, engine frame. The engine is voices 2 and 3, a
pulse wave whose pitch follows the shown speed (halved in HI), voice 3 an
octave up (`$CB69`). Tunes take voice 1 alone (3, 6, 7, 8) or all
three: 2 a flag change, 3 a set of five flags, 4 the start screen, 5 a new
high score, 6 a flag, 7 a gate, 8 a time gate, 9 each step of the bonus
count, 10 the start lights. In a race only tune 1 silences the engine: under
the others the engine writes voices 2 and 3 again every frame. None of the 13 calls to `play_tune` (`$C803`) is in the title
screen's code; tune 4 comes from `start_screen_flash` (`$F42C`), before a race. `$C80C` starts the engine's voices, not a tune. Effects 1 to 5: the jump's rise, a fall, a thud, a splash, the
kick.

## The Play tab's port

`play.html` is the game written again in JavaScript on the game's own
memory (`port/src`), with none of the game's code on the page.

- **In step with the game.** `port/test/lockstep.js` runs it beside the
  game's code on the kit's C64 from the first instruction (`$0800`). At
  every checkpoint, in a race each routine of the main loop and each row
  of the road, all of RAM but the stack page, colour RAM and the
  registers written to the video chip and the SID are the same. The
  sessions: the title and its tables, races given up and run out,
  pauses, wild driving and clean on each of the five courses, a race to
  the goal, the bonus screen, the score table and a name. Thirteen of
  them ran 21,000 frames each, seven minutes of play.
- **One allowance.** A race ends in an interrupt that never returns
  (`$11C5` goes to `$BF7E`), so the main program is left in the middle
  of a row the port has drawn whole or not begun. At the next checkpoint
  the drawing's own bytes may differ there and nothing else may; the
  rows are made equal and the comparison goes on.
- **One routine at a time.** `port/test/routines.js` runs each routine on
  400 random states beside the game's own: no differences.
- **The pace.** Each routine and each stretch between two checkpoints
  costs its cycles on the game (`port/scripts/time-routines.js`), with
  the bytes drawn counted. In 821
  frames of driving from Offroad's start, with the same stick, the page
  made 122 passes of the road and the C64 123, and the buggies stayed
  within 2 steps of each other.
- **The picture.** Of 434 frames of the title and the menu on which both
  stood at the same moment, 433 were the same in every pixel.

## The pages' races

How it works, Discoveries, Controls, Levels and Graphics run the port too
(`port/page/stage.js` begins a race anywhere on a course, `view.js` draws
it, `scenes-*.js` are the demonstrations). `test_stages.js` holds each to
what its page says: a race begun at step 700 is at 860 the same as one
begun at 5 (road lines on four rows, the things on the road, the next
bend); and `pages-browser.js` drives the pages, wide and on a phone.

## The listing's error rate

Sample 1217 (17 December 2026): 60 of the listing's 1,090 comments drawn
at random with seed 1217 and checked by a separate agent on
claude-opus-5-5 (the session's stronger model needed usage credits).
20 were wrong, almost all in a detail: an engine call taken for a tune, a
tune for an effect, the splash and wall shapes the wrong way round, row
and byte numbers worked out wrongly for a family of sprite bytes, a
variable's range, a caller list, near and far swapped. Rate 33 %, 95 %
interval 23 % to 46 %. All 20 were corrected, with every other comment
that held the same belief (the engine call in four more places, the
whole sprite-byte family recomputed, the bonus amounts). The sample is
over the mark; an audit of every comment is recommended. The port of 24
December 2026 showed 28 more comments wrong or missing; they are
corrected.

## Live tests

- *live* (17 December 2026): from `work/entry.vsf` with the disk
  detached, the game went through course selection and raced East: the
  game is one load.
- *live*: up on the stick from the start line gave 51 km/h after 4
  seconds and 135 km/h after 8 seconds. Those figures match HI from a
  standstill (every fourth frame below 90, then every frame), so fire
  must have been pressed. A race starts in LO: on the kit's C64,
  `gear_high` is 0 as the lights go out, and up alone gives 50, 90, 113,
  125, 138, 150 and 163 km/h after one to seven seconds, then 165
  (24 December 2026).
- *live* (17 December 2026): from `work/play-offroad.vsf`, 480 frames took
  TIME from 37 to 27 on Offroad's first leg: 48 frames a unit, as
  `clock_rates` (`$ECB0`) says.
- *live* (17 December 2026): from `work/play-offroad.vsf`, RUN/STOP set
  `pause_state` to 2 and the speed to 0, TIME stayed at 36 for 3 seconds,
  and a second press resumed at speed 19 (the speed before the pause).
  SPACE did nothing.
- The bonus additions, on the kit's 6502 from the listing: `$F4C6` with
  A=`$19` added 260 to a score of 0, with A=`$32` it added 510.

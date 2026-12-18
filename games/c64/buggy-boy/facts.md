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
| Steering, tunnels, walls | `$3628`-`$3F71`; road line tables `$3E00`-`$3F1F` |
| Sprite shapes (bank `$4000`) | `$4000`-`$43FF` (shapes 0-`$0F`), `$4800`-`$67FF` (`$20`-`$9F`), `$7000`-`$73FF` (`$C0`-`$CF`), `$7FC0` (`$FF`) |
| Text screen | `$4400`-`$47E7`, sprite pointers `$47F8` |
| Character set | `$6800`-`$6FFF`, inside the bitmap's unused rows |
| Bitmap shown as the road | `$7400`-`$7F3F` (rows 16-24 of the bitmap at `$6000`) |
| Hills and crests | `$8003`-`$8FFF` |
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
  `$D016` as the road bends), and a multicolour bitmap below line 179.
- The road is drawn by `draw_road_rows` (`$289C`): 72 rows, four lines
  each (left edge, two lane lines, right edge) whose X on each row comes
  from straight lines in perspective (`compute_road_lines`, `$3508`)
  plus a per-row bend offset (`$0490`). Only the edges are drawn; each
  pass rubs out last pass's strips first.
- The rushing kerb stripes are not drawn: the kerbs are in the
  bitmap's background colour, 13 raster splits change that colour
  between the course's two kerb colours (`irq_ground_stripes`, `$10E3`;
  `kerb_colour_1`/`kerb_colour_2`, `$F01E`/`$F023`: red or orange, and
  white), and the set of lines moves through five sets
  (`band_line_sets`, `$ECC9`). The grass is its own colour (`$F019`) and
  does not change. Each colour swap also adds ten points (`$119C`).
- Every object on the road is a sprite; it grows by stepping through
  larger shapes as it nears (`$1905` and the other update routines), and
  the perspective table (`$913C`) gives its line. The upper part of the
  screen reuses sprites for the start banner and the overhead beam.
- Hills raise or lower the horizon by recolouring cells of the screen
  (which above the bitmap are characters, and in the bitmap are colour
  cells) (`$8003`, `$8852`).
- Each course swaps two or three pages of sprite graphics into place
  (`swap_course_graphics`, `$F6B1`), so its trees and bushes differ.

## Mechanics

- The course data holds, for each leg, an object stream (records of
  distance, type, slot and lane) and a bend stream (distance and size).
  Legs 4 and 5 replay the streams of legs 2 and 3 on every course
  (`$9F8C`, `$9FBE`); Offroad's five legs use one bend stream.
- 43 object types (`$16E1`): trees, bushes, boulders, logs, walls,
  stones, posts, barrels, a football, five coloured flags, four gates
  (500, 250, 100, TIME), water, bridges, tunnels, hills, ramps, walls and
  logs across the road, a beam overhead.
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
- The bonus screen (`$F2C1`) shows 2,000, 3,000, 4,000 and 7,000 for legs
  one to four, 10,000 for the finish, 250 for each unit of time left and
  500 for each time gate. It pays a little more than it shows: each step
  of a leg bonus or a gate counts 500 off the screen and adds 510
  (`$F4C6` with A=`$32`), and each unit of time adds 260 (A=`$19`).
- Each course keeps eight high scores of four digits and three letters
  (`$C557`); the title shows the top five.

## Data tables

- `course_score_tables` (`$C54D`) point at each course's table.
- `$9F80` gives each course's block of data; `swap_course_data`
  (`$ED40`) swaps it with the working area at `$E095`, where West lives.
- `course_colours` (`$F000`): five bytes a table, one per course.

## Sound

The driver at `$C800` has six entries: reset, tune, effect, effect
frame, engine start, engine frame. The engine is voices 2 and 3, a
sawtooth whose pitch follows the shown speed (halved in HI), voice 3 an
octave up (`$CB69`). Tunes take voice 1 alone (3, 6, 7, 8) or all
three: 2 a flag change, 3 a set of five flags, 4 the start screen, 5 a new
high score, 6 a flag, 7 a gate, 8 a time gate, 9 each step of the bonus
count, 10 the start lights. `$C80C` starts the engine's voices, not a tune. Effects 1 to 5: the jump's rise, a fall, a thud, a splash, the
kick.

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
over the mark; an audit of every comment is recommended.

## Live tests

- *live* (17 December 2026): from `work/entry.vsf` with the disk
  detached, the game went through course selection and raced East: the
  game is one load.
- *live*: up on the stick from the start line gave 51 km/h after 4
  seconds and 135 km/h after 8 seconds. Those figures match HI from a
  standstill (every fourth frame below 90, then every frame), not LO:
  the buggy starts a race in HI.
- *live* (17 December 2026): from `work/play-offroad.vsf`, 480 frames took
  TIME from 37 to 27 on Offroad's first leg: 48 frames a unit, as
  `clock_rates` (`$ECB0`) says.
- *live* (17 December 2026): from `work/play-offroad.vsf`, RUN/STOP set
  `pause_state` to 2 and the speed to 0, TIME stayed at 36 for 3 seconds,
  and a second press resumed at speed 19 (the speed before the pause).
  SPACE did nothing.
- The bonus additions, on the kit's 6502 from the listing: `$F4C6` with
  A=`$19` added 260 to a score of 0, with A=`$32` it added 510.

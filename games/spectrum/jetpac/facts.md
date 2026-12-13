# Jetpac — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The original 1983 Ultimate tape, written for the 16K Spectrum: a BASIC
  program, the loading picture and four code blocks, all on the ROM's own
  loader (`orientation.md`, `media.json`).
- The 8,192-byte code block loads at `$6000` and runs four bytes lower. Its
  first four bytes (`DI`, `JP $5B80`) enter the 15-byte relocator, tape block
  "1" at `$5B80`, which copies `$6004`-`$8003` down to `$6000` and jumps to
  `$61E5`. The last four bytes of the program (`$7FFC`-`$7FFF`) therefore
  come from `$8000`-`$8003`, past the end of a 16K machine's memory.
- Tape block "2" is one byte, `JP (HL)` (`$E9`), loaded into the system
  variable NMIADD at `$5CB0`. The main loop dispatches every object through
  it (`JP $5CB0` at `$6371`).
- Tape block "3" sets the middle byte of FRAMES to `$83`. The start
  (`$61E5`) returns to BASIC unless it finds that value.

## Memory layout

| Thing | Where |
|---|---|
| The screen and its colours | `$4000`-`$5AFF` |
| The relocator | `$5B80`-`$5B8E` |
| `JP (HL)` for the object dispatch | `$5CB0` |
| High score, options, both scores | `$5CF0`-`$5CF9` |
| Jetman's record | `$5D00` |
| Four laser records | `$5D08`-`$5D27` |
| The sound effect's record | `$5D28` |
| The rocket, its two loose parts or a fuel pod, the bonus item | `$5D30`, `$5D38`, `$5D40` |
| The take-off puff, six alien slots, Jetman's explosion | `$5D48`, `$5D50`-`$5D7F`, `$5D80` |
| The waiting player's rocket and parts | `$5D98`-`$5DAF` |
| Drawing state, pass counter, random number, flags | `$5DC0`-`$5DD7` |
| Level and lives: the player in play, then the waiting one | `$5DF0`-`$5DF1`, `$5DF8`-`$5DF9` |
| Shifted sprite buffers (the level's alien, the next part) | `$5E00`-`$5F2F` |
| Code, tables, sprites and texts | `$6000`-`$7FFF` |

Each object is an 8-byte record whose first byte is its type (bits 0-5)
and its facing (bits 6-7); the handlers by type are in the table at
`$6374`.

## Timing

- The interrupt is the ROM's own, in interrupt mode 1: it moves FRAMES on
  and scans the keyboard into system variables the game never reads.
- The main loop (`$6345`) runs every record from `$5D30` to `$5D87` once a
  pass. Before each record it compares FRAMES with its own copy (`$5DD4`);
  when FRAMES has moved on, it runs the frame tick (`$6965`), with the
  interrupts off, over the records from `$5D00` to `$5D2F`: Jetman, the
  lasers and the sound. Jetman and his lasers therefore move once a frame,
  and the aliens, items and rocket once a pass.
- The frame tick patches the main loop (`$69B5`, `$69D3`) so that its
  records end at `$5D30` and its end of pass returns into the tick;
  `unpatch` (`$698B`) undoes both.
- The pass counter (`$5DCC`) moves on at the end of every pass and of every
  frame tick (`end_of_pass`, `$69BD`). *Live*: in eight sessions of 20,000
  passes, menus and game overs included, a pass took 2.9 frames on
  average.
- An empty slot runs a delay loop of 192 turns, outside the frame tick
  only (`empty_slot`, `$691B`).
- A pass grows longer with every alien alive, so the aliens, which move a
  fixed step a pass, slow down as more of them come, while Jetman keeps
  his speed. *Live* (`port/scripts/pass-length.js`, seed 5, 20,000 frames,
  Jetman alive), median frames per pass: 2.85 with one alien, 2.99 with
  two, 3.10 with three, 3.33 with four, 3.82 with five and 4.08 with six;
  1.43 with none, mostly while Jetman waits to start.

## Controls

- Left: Z, C, B, M. Right: X, V, N, SYMBOL SHIFT (`$733E`).
- Fire: any key of the A-G or H-ENTER half-rows (`$7374`); a laser is
  fired only when FRAMES is a multiple of four (`$6F91`).
- Thrust: any key of the Q-T or Y-P half-rows (`$7393`). Hover: any key of
  the 1-5 or 6-0 half-rows, or the stick's down.
- Kempston: port `$1F`, inverted by the game so that its bits are clear
  when held (`$733A`).
- Pause: CAPS SHIFT held, at the end of every pass and frame tick
  (`$69BD`).
- Every keyboard read writes the half-row's number to port `$FD` first
  (`OUT ($FD),A` with A the row, then `IN A,($FE)`), so the port's full
  address is the row's number then `$FD`. A 48K ignores an odd port. On a
  Spectrum 128 the read of the bottom-right half-row (`$7359`), with A
  `$7F`, is a write of `$7F` to port `$7FFD`, the 128's memory paging
  port: bank 7 at the top of memory, the second screen (bank 7) shown,
  and paging locked until a reset. The game goes on drawing on the first
  screen, which is no longer shown, so the picture goes black.

## Graphics

- A moving sprite is redrawn a pixel row at a time, upwards: a row of the
  old frame erased with AND NOT, then a row of the new one drawn with OR,
  in turn (`$773A`).
- Jetman has eight frames flying (`$7796`) and eight walking (`$79A6`),
  four positions across in each direction.
- The level's alien is copied into two shifted buffers per frame
  (`$6929`); waves 1 to 3 have two frames, waves 4 to 8 one frame drawn
  twice (`$6945`).
- An object drawn above the top of the screen writes its rows below
  `$4000`, into the ROM, which ignores them; its colour is left out above
  the top (`$71CF`).
- Both flame sprites of the exhaust are stored with 16 rows and drawn with
  15 (`$7F8C`, `$7FAF`). The first one's 16th row is empty; the second
  one's holds `$1F $FC`, 11 pixels that are never seen.
- Unused: two shift entries (`$6F31`, `$6F3B`), a draw with no erase
  (`$72B5`), a move up a character row (`$7303`), and two copies of the
  copyright notice (`$6061`, `$7FD2`). Both read "COPYRIGHT 1983 A.C.G.
  ALL RIGHTS RESERVED", 41 characters with no end mark, where the printed
  line reads "(C)1983 A.C.G. ALL RIGHTS RESERVED" (`$6040`); the copy at
  `$7FD2` is followed by the byte `$8F`.
- Code: 5,488 of the block's 8,192 bytes are instructions. With the
  relocator (`$5B80`, 14 bytes) and the `JP (HL)` at `$5CB0`, the program
  is 5,503 bytes.

## Mechanics

- A new rocket comes every fourth level (level number's two low bits 0):
  its base on the pad, its middle and top on two ledges (`$6018`,
  `start_level` `$60A9`). The other levels keep the rocket and fill it
  with six fuel pods.
- Lives: four in reserve at the start. A rocket that takes off with
  Jetman aboard adds one (`$6707`). Each time Jetman is placed for a new
  life one is taken (`place_jetman` `$619A`), and he waits `$80` frames
  (`$FF` in a two-player game) before he can move. A level with a new
  rocket adds one first, to pay for its own placing (`$60A9`).
- Aliens: a new one when fewer than three are alive, or fewer than six
  when the random number's low five bits are 0, and never while Jetman
  waits (`$69DB`). The type per wave is in `alien_types` (`$6A64`): 3, 17,
  6, 7, 15, 5, 3, 15. Points when shot, by wave: 25, 80, 40, 55, 50, 60,
  25, 50.
- The wave 4 alien scores its 55 points however it is destroyed: shot,
  crashed into a ledge or out of time (`$6481`).
- A laser hit is judged at the first segment of the beam's tail, only
  when it moves (`$6E52`). The tail fades in three steps of its mask
  (`$6FFC`).
- In the top half of the screen (a row below 128), a laser's head stops at
  the first byte of its row that already holds pixels, such as a ledge's
  end; in the bottom half it is not tested (`$7016`-`$701F`).
- Items fall at one of 16 places across (`$6620`), 13 different ones: x
  8, 88 and 96 appear twice. None is between x 137 and 191, so nothing
  falls onto the rocket's pad at x 168.
- Parts and pods score 100, bonus items 250 (`$655A`, `$6498`).
- Bonus items: kind 8 half the time, the other four an eighth each
  (`$65DF`). Kinds 2 and 4 are cyan for 8 counts of the pass counter in 32
  and black on black for the other 24 (`$64F9`).
- Standing still near a ledge's end, Jetman steps a pixel the way he faces
  each frame, so he walks off it by himself (`$7584`).
- The random number (`$69C7`): the refresh register R, plus the ROM byte
  at the pass counter's low byte, plus the byte the instruction at `$69D3`
  reads. As loaded that is the last random number (`$5DCE`), but `unpatch`
  (`$698B`), which every new game calls before its first pass, makes it
  the ROM byte at `$0244`, always `$C1`.
- GAME OVER waits four counts of 65,536 (`$612B`), about two seconds.

## Data tables

| Table | Where |
|---|---|
| Platforms: colour, x, y, width | `$6000` |
| Jetman's starting record | `$6010` |
| A new rocket's three records | `$6018` |
| Fuel pod and bonus item templates | `$6030`, `$6038` |
| Object handlers by type | `$6374` |
| Item x positions (16, 13 different) | `$6620` |
| Item sprites | `$67C3` |
| Explosion frames | `$690F` |
| Alien frames by wave | `$6945` |
| Alien types by wave | `$6A64` |
| Laser colours | `$6FE9` |
| Sprite frames for the four moving types | `$76FA` |

## Sound

- All sound is the beeper, toggled from the game's own timing loops.
- The laser: 48 clicks, each a little further apart (`$681E`).
- The engine, for the rocket and for a destroyed wave 4 alien: pitch from
  the object's y, `$40 + 16 × (y AND 3) + y / 16` (`$67ED`).
- Pick-up, part landed and bonus sounds (`$6803`, `$67FD`, `$6809`).
- Two effects play over three frame ticks from the record at `$5D28`: the
  rising sound (type 12, `$6854`) and the low sound (type 13, `$684B`).

## The listing's error rate

A sample of 60 of the listing's 277 comments, drawn with seed 1983 by
`sample.py`, was checked by a separate agent on claude-opus-5-5 that wrote
none of them. 15 of the 60 were wrong (25.0 %; 95 % interval 15.8 % to
37.2 %, Wilson). Fourteen had a wrong detail and one was wrong outright.
Most misread timing: what the pass counter counts (it also counts frame
ticks), how often a routine runs, and how fast a thing moves. Others
misread a register (sprite C for A), a table's contents (two frames for
every wave), a drop rule, a label's direction (`moved_up` for a downward
move) and a picture (the life icon is a whole figure, not a head). All
15 were corrected, with the other comments that said the same thing.
An audit of every comment is recommended.

## Live tests

- The tape loaded in ZEsarUX 13.0 on a 48K, stopped at `$61E5`
  (`work/entry.sna`), and played to wave 1 (`work/play-level1.sna`).
- Wave 4's aliens, left alone, scored 275 points with no shot fired.
- The port in lockstep with the game on the kit's 48K machine from the
  hand-over: eight sessions of 20,000 passes (one and two players, keys
  and Kempston, the pause, rockets sent up, levels 0 to 8), every byte the
  same at every checkpoint (`port/test/t-battery.js`).
- The Play page's pace against the game: 36 windows of 40 passes, within
  2 % in each session (`port/test/t-page.js`).
- On a Spectrum 128 (ZEsarUX 13.0, machine 128k, the tape through the
  128's Tape Loader, `work/scripts/try128.py`): the game selection showed
  as on a 48K. Port `$7FFD` held `$10` at the hand-over and `$7F` once play
  began, and the screen went black. In the next 100 frames the game
  changed 138 bytes of the first screen (bank 5), which was no longer on
  show; bank 7, the screen shown, stayed zero.

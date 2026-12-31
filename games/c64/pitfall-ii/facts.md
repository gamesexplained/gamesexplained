# Pitfall II — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The disk carries one build: a 16 KB cartridge image (`$8000`-`$BFFF`,
header `CBM80` at `$8004`, start `$8009`) wrapped in an encrypting loader
with a disk protection (`orientation.md`). No build string or version
number is stored in it. The attract screen's credits name David Crane and
Tim Shotter.

## Memory layout

| Thing | Where |
|---|---|
| Zero page: Harry, the view, the bands, the score, the music | `$02`-`$A7` (`symbols.json`) |
| The KERNAL's IRQ and NMI vectors, used | `$0314` (`irq_band`), `$0318` (`$FCE2`, reset) |
| Five base rows of 40 characters, built at start | `$1000`-`$10EF` (`build_rows`) |
| 64 row strips of 40 characters, built at start | `$10F0`-`$1AEF` (`build_rows`) |
| Video bank 1: sprite shapes $00-$65 | `$4000`-`$597F` (`unpack_sprites`) |
| The score box (shape $66), the bottom sprites, the score digits | `$5980`, `$5A80` and `$5B80`, `$6000` and `$6040` |
| The character set (copied from `$B3C1`) | `$7000`-`$77FF` |
| Two screen buffers, each with its sprite pointers | `$7800`-`$7BFF`, `$7C00`-`$7FFF` |
| The program | `$8009`-`$9E1A` |
| Tables, tunes, map, rows, templates, shapes, character set, digits | `$9E1B`-`$BFFF`; `$BBC1`-`$BF77` is unused `$FF` |

The processor port is `$06` throughout (`cold_start`): BASIC banked out,
the KERNAL and the I/O in. The game calls no KERNAL routine; it uses the
KERNAL only for its IRQ entry, which saves the registers and jumps
through `$0314`.

## Timing

- The main loop (`main_loop`) runs once a frame: `wait_frame` waits until
  the interrupt has done the frame's bands.
- The raster interrupt (`irq_band`) runs once per band of 48 lines, plus
  once at line `$F6` and after, through the KERNAL's IRQ entry.
- `cold_start` measures PAL or NTSC by looking for raster lines past 280
  (`pal_flag`), and `start_tune` plays the music one frame per step
  faster on PAL.

## Controls

- Joystick in control port 1 (`read_stick`, `$DC01`), not port 2.
- F1 starts a game and RUN/STOP pauses: the keyboard is scanned by
  driving port B and reading port A, the reverse of the usual direction.
- RESTORE: the NMI vector is the KERNAL's reset; the reset finds the
  cartridge signature in RAM and starts the game again.

## Graphics

- Multicolour text mode, 40 x 25, background colours set per band by the
  interrupt (`band_sprites`): `$D021` light green above map row 0, orange
  below; `$D022` brown; `$D023` green down to row 0, blue below. Colour
  RAM is all 8 (multicolour, black).
- The view scrolls vertically by the fine scroll in `$D011` and a coarse
  step every eight lines. Two screen buffers alternate (`buffer_of`):
  each frame `copy_block` copies a block of six rows of the shown screen into the
  hidden one a row up or down, so a coarse step needs only one new row
  drawn (`draw_top_row`, `draw_bottom_row`).
- A change of screen sideways (`go_right`, `go_left`) draws the next
  column into the hidden buffer over two frames (rows 0-12, then 13-24)
  before showing it (`main_loop`, phases 1-4).
- Sprites are re-used once per band (`band_sprites`): sprite 4 is Harry,
  5 his balloon, 6 the band's creature, 7 its item, 3 a floor slab over a
  hole, 0-2 the score at the top and the Activision logo or credits at
  the bottom.
- The sprite shapes are stored facing right and mirrored at start
  (`unpack_sprites`): 51 records make 102 shapes.

## Mechanics

- The cavern is a map of 8 columns (screens) by 29 rows; each cell is
  one band of 48 lines (six character rows) drawn from a template
  (`map_template`, `templates`), with floor flags (`map_flags`) and a
  creature and an item (`map_things`). `map_template` has three more rows
  than the others, at the top: the sky, the canopy and the trunks above
  the surface, so its row N is map row N - 3.
- A band's floor is the top of its own picture, and what stands in the
  band (its creature, its item, Harry) is drawn over the bottom of the
  picture above.
- Sideways, Harry and the creatures move in steps of `harry_x`, two pixels
  each: Harry walks a pixel a frame, bats, condors and eels the same, the
  scorpion half that and the rat twice it.
- In column 4, with `view_row` 7 or more, a standing jump rises 33 pixels
  and not 11 (`jump_arc_high`), on every ledge of the shaft. A balloon's
  lowest line passes between 11 and 33 pixels over his head there, so only
  this jump reaches it. A running jump always uses `jump_arc`.
- Flag bit 7 says a band has a floor; its holes come from
  `hole_zones_ladder`. A band without it has only the ledges of
  `hole_zones` at the ends of the screen. A fall that lands on a floor
  costs 100 points (`st_fall_r`, `lose_100`).
- Harry is a state machine of 30 states (`harry_update`, `state_lo` and
  `state_hi`); `harry_state` bit 7 marks a state's first frame.
- A touch from a creature sends Harry to state 24 (`st_hit`): 128 frames
  frozen and flashing, then he floats to the last cross, losing 7 points
  a frame. Each frame of the float moves `harry_x` one step (two screen
  pixels) and Harry's line one line, both at once, so the float lasts
  as many frames as the longer of the two; he flashes, shown only when
  bit 3 of `frame` is set, until he stands. He never dies.
- The game ends when the three cells of check_won's test are taken:
  map row 1 column 0 (Quickclaw), row 5 column 3 (Rhonda), row 14
  column 1 (the Raj diamond). Harry then jumps while the opening tune
  plays, and the game stops (`game_mode` 0).

## Data tables

- `check_won` tests the taken bits of three map cells (map row 1
  column 0, row 5 column 3, row 14 column 1), not the items' types: those
  cells hold Quickclaw, Rhonda and the diamond.
- Templates 26, 27, 28 and 37 are never placed in `map_template`; the
  map uses the other 42.
- The waterfall in the upper river is item 7 (map row 2, column 4), a
  sprite stretched to double height; `check_hits` ignores it.
- Creatures heading right wrap from the right edge to the left; one
  heading left turns at the left edge (`move_creatures`).

- `taken_bits` (`$74` + map row + 3, a bit per column) remembers taken
  items; bit 1 of `$77` is reused as the rat's caught flag.
- Item points (`item_points`): Quickclaw and Rhonda 10,000, gold bars
  5,000, the diamond 20,000; the rat (`check_hits`) 15,000.
- The map holds 28 gold bars, 6 checkpoint crosses, 12 scorpions, 51
  bats, 26 condors, 6 frogs, 6 eels and one rat (`map_things`).

## Sound

- Four tunes of three voices (`tune_ptrs`), all on the triangle wave:
  0 the opening (192 steps, chains to 1), 1 the loop (128 steps),
  2 floating back (128 steps, chains to 1), 3 the balloon (192 steps,
  loops). Tune 4 is silence.
- Five sound effects on voice 3 (`play_sfx`): 1 the jump, 2 a pick-up,
  3 a burst balloon, 4 a hard landing, 5 a checkpoint.

## The listing's error rate

Sample 1, seed 20261203: 65 comments drawn at random from the 397 in the
listing (60 written by hand and 5 from the 51 packed-shape comments a
script wrote), checked by an agent on claude-opus-5-5 that wrote none of
them. 13 were wrong in a detail, none wrong in the main claim: a reused
scratch byte described by one of its two uses, left and right swapped for
the two bottom sprites, eight water phases that are four, the window of a
jump's turn into a running jump (two frames, not two steps), a mirror
state that is not a full mirror, the tune a burst balloon starts, the
rat's trigger at x $8D (its own x, and it fires without a push), the
floor tables (one lists ledges, the other holes, and flag bit 7 marks a
band with a floor, not a shaft), the digit table's direction, and three
rows of leaves named for their place in memory rather than where they
are drawn. That is 20 % (95 % interval 12 % to 31 %, 18.9 % weighted by
the strata); the checker may have missed some. All 13 were corrected,
with every other comment that said the same (the floor flags in six
state handlers and tables, the map rows of `check_won`, the template
rows' offset from the map's). The sample is over the mark, and the
listing has had no full audit; an audit is recommended (`TODO.md`).

## Live tests

All from `work/play.vsf` in VICE v4.0.0 (PAL), 3 December 2026.

- The ending (`work/live_win.py`): Rhonda's and the diamond's taken bits
  set and a gold bar put in Harry's band; taking it scored 5,000, set
  `won`, and Harry jumped on the spot, turning each time, for about 760
  frames while the opening tune played; when tune 1 took over,
  `game_mode` became 0 and he stood. The opening tune was already playing
  in that run, and `check_hits` does not start it again when it is; from
  its start it is 960 frames (192 steps of 5 on PAL), and so is the
  celebration, give or take a jump (`test_stages.js`). *live*
- A creature's touch (`work/live_hit.py`): a scorpion put in Harry's
  band; state 24 for 128 frames without moving, then a pixel a frame
  back to the cross's screen and x $31, the score falling exactly 7 every
  frame (196 frames, 1,372 points), state 1 at the end. *live*
- RUN/STOP sets `pause` to $80 and the creature clock stops; a push of
  the stick clears it. RESTORE ends at `$8009` (`work/live_keys.py`). *live*
- Idle (`work/live_idle.py`): `idle_lo` counts up once every 256 frames;
  at 35,000 frames without input all three voices' gates were off. *live*
- Idle to the end (`work/live_blank.py`, warp): at 262,000 frames without
  input `idle_hi` became $80 and `$D011` read $07, display off: the screen
  blanks after 4 x 65,536 frames, about 87 minutes on PAL. *live*
- A score of 0: four minutes of random play brought the score to 0, and
  the game went on with Harry standing (no game over). *live*
- The rebuilt frame (`frame.py compare`, `work/frame-play.json`): 104,447
  of 104,448 pixels match the emulator's picture; the one that differs is
  on line 101, where `$D021` changes at cycle 56 of the line. *live*

## The demonstrations

The pages beside Play run the port (`port/page/stage.js`) from a place in
the cavern, drawn from above (`port/page/draw.js`) or as the game's own
screen. `test_stages.js` plays each scene in node and holds it to its
page's numbers; `pages-browser.js` drives them in Chromium. Checked on 31
December 2026:

- The cavern drawn from above is the game's screen pixel for pixel at ten
  places (the jungle, the caves, the shaft, both rivers), but for the score
  box and the logo, which it leaves out, and the eel, black or white by
  chance. The interrupt changes a row's colours 43 lines before its
  characters begin, so all but the first few lines of a row have the next
  row's colours: the trunks are orange and brown, where the Map tab
  used to draw them light green.
- The trip home from the river's right corner to the first cross: 1,345
  frames, 9,415 points; to the cross of map row 26, column 5: 364 and 2,548.
- The rat throws Harry once its x passes $8D, whenever he is to its right:
  standing at x $98 he is thrown with the rat's shape 2 pixels short of his
  body. A player can stand there: `port/test/to-the-rat.json` is a stick
  route from F1 (the jungle floor, the river, its left bank) found by a random
  search on the port, and `test_stages.js` replays it.
- At a score of 0 in a game the score box shows a single 0; it is blank
  only outside one (`draw_score`).
- `copy_block` fills the hidden screen twice in eight lines of scroll, a
  row up for four of them and a row down for the other four, by the fine
  scroll alone, so the last four are right whichever way the view moves.
- A straight fall with the stick held: 0 pixels aside down the open shaft of
  column 2; 14 in 1,000 through the holes of column 7.
- All the treasure is worth 195,000 points, 199,000 with the 4,000 a game
  starts with.
- 27 of the 102 shapes hold a picture and are never shown: mirror images,
  and the balloon's shape $0A.

## The port

The Play tab runs a port of the whole game (`port/src`), written routine
by routine on the game's own memory and checked against the game's code
on the kit's C64 (`kit/c64/machine.js`), started at `$8009` from
`listing.json`. Checked on 23 December 2026:

- Nothing outside the cartridge image is read before the game writes it:
  a run from `work/entry.vsf` with all other memory zeroed reached the
  same state as the snapshot's, cycle for cycle, over 1,500 frames of
  play. The page carries the image alone, every instruction byte zeroed.
- Each routine alone (`port/test/units.js`): 34 routines on states from
  real play with Harry's state, the stick, the view and the creatures
  made random, 154,800 cases, memory and every write to the chips the
  same as the game's. Together with the lockstep's sessions, they reached
  every instruction of the game but those nothing reaches (`hide_credits`,
  for a `game_mode` of $81 no instruction stores; the unused delay loop;
  `new_game_vars`; the carry at `$883C`, since the water pattern's offsets
  never cross a page; and the carry at `$8127`, since each shape's slot
  starts inside a page), and two places play can reach that neither met:
  `$863D`, where Harry lands four steps (eight pixels) further in on the
  next screen when the band he leaves holds the rat alone, and `$8D0D`,
  the climb out of the river onto a bank on the right at x $81.
- The whole program in lockstep (`port/test/lockstep.js`): 11 sessions of
  5,000 passes from the cold start, memory, colour RAM, the video
  chip's and the SID's registers the same at the start of every pass
  (`port/test/coverage.js` says what each session reached).
- `move_creatures` does not always run its loop from band 4 down to 0:
  when the rat pushes Harry off the screen, `go_right` leaves X at the
  new column, 2, and the loop goes on from there (`$99DF`). The port does
  the same.
- One pass of the main loop a frame in play, the band interrupt five
  times a frame. The page's pacing (`port/cost.json`), fitted on the
  game's cycles: each stretch between two checkpoints within about 360
  cycles of the game's on 98 % of the stretches not fitted on.
- `test_play.js` holds the published page: its changes of state within
  three frames of the C64's, its passes within a percent, and its own
  port in lockstep with the game's code.

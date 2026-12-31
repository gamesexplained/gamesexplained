# Qix — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in `work/title.vsf`, the snapshot named in
`orientation.md`.

## Build

Taito America's Qix for the C64, 1989; the loading screen names Alien
Technology Group. The image is the North East Crackers crack distributed
by c64.com: the crackers' intro `QIX/NEC` and a fast loader, which loads
four files (`-`, `TITLE1`, `TITLE2`, `ALIEN`) and jumps to `ALIEN`'s entry
`$8000` (game_entry). The loader works only on an NTSC machine (*live*:
on PAL it stalls in its wait at `$0181` or jams the CPU at `$0154`).

The game itself loads three more files during play, through the KERNAL's
LOAD (load_prepare puts the KERNAL's vectors back first), which the
crack's hook turns into its fast loader:

| File | When | Where it lands | What it is |
|---|---|---|---|
| `ALIEN` | after every game (reload_alien) | `$0800`-`$DFFF` | the whole game again: play has overwritten the title, the menu and the music |
| `SCENE` | after the attract demonstration (attract_demo) | `$6000`-`$7F3F` (*live*: 37 segments) | the title picture's bitmap, which play overwrites |
| `TAITO` | between levels (load_taito) | `$6200`-`$6300`, 257 bytes from 134 packed | an older-looking copy of next_level's code; nothing runs it (no execution at `$6000`-`$7FFF` in the code map) |

Three tries, then "DRIVE ERROR / CHECK THE DISK / AND PRESS FIRE"
(msg_drive_error).

## Memory layout

| Thing | Where |
|---|---|
| Sprite shapes (pointers `$20`-`$3F`, VIC bank 0) | `$0800`-`$0FFF` |
| Fill patterns, level tables, plane address tables, variables | `$1000`-`$15D2` |
| Messages, panel, loads, extra lives | `$15D3`-`$1FFF` |
| The visible multicolour bitmap | `$2000`-`$3F3F`, screen matrix `$0400` |
| Music player and tunes, as loaded | `$4000`-`$5F3F` (copied to `$E000` by copy_music_to_E000) |
| Title picture bitmap | `$6000`-`$7F3F` |
| Engine: interrupts, marker, Qix, enemies, fill, sound effects | `$8000`-`$BC37` |
| Font (from `(`) | `$BD00`-`$BFFF` |
| Attract demonstration, title and menu routines | `$C000`-`$C852` |
| Demo Qix path, title and menu colours | `$CA00`-`$CFFF` |
| Menu and title colours, packed menu picture, under the I/O | `$D000`-`$DFFF` |
| Music player and tunes, where they run | `$E000`-`$FF3F` |

During play three 8 KB planes hold the field: the visible bitmap at
`$2000`, and work planes at `$6000` and `$E000` (pixel_addr reads the
`$E000` one, plot_all writes all three). A pixel is a multicolour pixel
(160 across); its colour in the `$E000` plane says what it is
(pixel_masks): 3 the edge the marker walks, 1 the line being drawn, 2 a
burnt line that kills. Because play overwrites `$6000` and `$C000`-`$FFFF`,
the title image (`title.vsf`) is the one state that holds the whole
program.

## Timing

- The play interrupt (irq_play) runs once a frame at raster line 252.
  The main loop (level_loop) sets frame_tick to 1 and waits until the
  interrupt has counted it below 0, so a pass takes two frames at least.
  *Run* on the kit's machine, with PAL's frame and with NTSC's: 50 passes in
  100 frames of steady play, 30 a second on NTSC and 25 on PAL.
- The music runs from the interrupt (music_frame). On NTSC it skips one
  frame in six, so the tunes step 50 times a second on both systems: the
  start-up patches two bytes of the player (`$410D`, which become `$E10D`)
  to `LDA #$06` on NTSC and `BEQ +5` on PAL. *Live* (NTSC): 600 frames gave
  600 calls of music_frame and 500 voice updates.
- The game reads `$D030` to 0 throughout (wait_bottom_sprites_off, the
  interrupts), keeping a C128 at 1 MHz.

## Controls

- The stick, in either port: read_stick EORs `$DC00` with `$DC01`. Bits
  0-3 directions, bit 4 fire. A diagonal keeps the last straight direction
  (last_dir), so the marker never moves diagonally.
- Fire leaves the edge and draws; with fire held the line advances on
  alternate passes (draw_step), so a slow draw moves at half the speed of a
  fast one; letting go of fire keeps drawing fast. The points do not follow
  step by step (Scoring). *Live*: 120 frames of
  fire and up drew about 30 pixels; 10 frames of fire then 110 of up drew
  about 58.
- RUN/STOP pauses (pause_check, from the interrupt): sound off, wait for
  RUN/STOP to be let go, then for any stick movement. *Live*: the main loop
  made 0 passes in 150 frames after RUN/STOP, and resumed after the stick
  moved.
- RESTORE does nothing: the NMI vector points at an `RTI` (nmi_rti).
- The menu: up and down move the bar, fire chooses (menu_start).

## Graphics

- The play screen is a multicolour bitmap (`$D016` = `$D8`, `$D018` bit 3)
  with a raster interrupt only at line 252: no split.
- The menu's highlight bar is a raster split: three interrupts in a chain
  (irq_title_top, irq_menu_band_top, irq_menu_band_bottom) change the
  background colour between two lines (menu_raster_vars).
- The title picture is a multicolour bitmap shown by show_title_picture:
  bitmap from `$6000`, screen colours from `$D400` (RAM under the I/O),
  colour RAM two nibbles to a byte from `$CE00`. The menu picture is
  packed at `$D800`-`$DFFF` with `$DB`, count, value runs (unpack_menu).
- Text is drawn into the bitmap from the font at `$BD00`, each pixel
  widened to a solid multicolour pair (xor_glyph, font_char); inline text
  follows each `JSR $8360` (print_inline) as bitmap address, characters, 0.
- Sprites: 0 the marker, 1 the Fuse, 2-7 the edge walkers in pairs (or
  the roamers on 2-3 and 6-7). The death and the start of a life are four
  sprites flying between the marker and the field's corners (marker_burst).
- Sprite shapes are at `$0800`-`$0FFF`, pointers `$20`-`$3F`: `$21` the
  marker, `$22`-`$25` the walkers, `$26`/`$27` the Fuse, `$28`-`$2B` the
  roamers, `$30`-`$37` and `$38`-`$3F` the burst's two pairs. `$2C`-`$2F`
  are empty, and no store to a sprite pointer puts `$20` (the stores are
  immediates, the tables at `$159F`-`$15C6`, the Fuse's EOR, the burst's
  INC that stops at `$37` and `$3F`, and two screen copies that put 0).
- The walkers are black multicolour sprites; their two shared colours
  (`$D025`/`$D026`) step through three pairs taken from the round's byte
  of qix_colours (`$0205`, picked from `$121B` at `$8974`) by
  level_params. The roamers are high-resolution and their own colour
  steps through the same three. sprite_anim steps both every `$1568` + 1
  frames (2), with no store to `$1568`.
- *Run* on the kit's machine, the attract demo for 7,900 frames
  (`test_graphics.js`): every sprite's look matches the Graphics tab's
  run of sprite_anim in the round's colours, and walker, roamer and Fuse
  shapes hold 2 frames. Its two bursts (a death from 29, 134 and a life
  starting from the marker's starting place, 67, 198) match the tab's run
  of marker_burst and round_intro move for move. They take 10,581 and
  11,830 cycles a move, 1.10 times the 9,606 and 10,784 the routines
  take alone: the video chip's and the interrupt's share, on PAL; NTSC's
  shorter frame makes it about 1.12.

## Mechanics

- **Lives**: 3 at the start (`$1567`), at most 5 (`$1566`); an extra life
  each 50,000 points (extra_life_p1/p2, thresholds `$1F90`-`$1F95` raised
  by 50,000 each time a life is given). At five lives neither happens, so the
  threshold waits and the life is given after the next death. *Run* on the
  game's code: five lives and 60,000 points leave 5 after one death and 4 after
  the next.
- **The trail after a death**: unwind_line erases the trail and leaves the lines
  in its tables, and life_lost does not reset the Qix, which goes on from where
  it was (qix_reset runs at a level's start alone). The next eight steps of
  each Qix erase lines that are not there, and one that crosses the new line
  kills. *Run* on the game's code, three deaths: 21 of 24 slots kept their
  lines, 20 of them off the screen. On the port, 3 million frames of play had
  4,097 deaths, 128 of them by a line being erased, 123 of those within the
  first eight steps of a life.
- **The pattern and the tune**: fill_pattern_pick takes the pattern from the
  tunes' shuffled list at the place next_tune takes the level's last tune from,
  so pattern n means tune n. *Run*: 9 of 9 levels on the game's code; on the
  port 805 of 900, the rest where the list ran out and was shuffled again,
  every ninth level.
- **The claim**: when a line reaches the edge, finish_line turns it into
  edge, fill_find_side follows the edge from Qix 1's point to find its
  region, and the fill (fill_column) fills the other side, counting pixels.
  The claimed percentage is the high byte of the player's claimed pixel
  total (claim_check, capped at 99): one percent is 256 pixels, and the
  field's inside is about 25,000. *Live*: with the requirement poked to 1 %,
  a 6 % claim ran claim_check and then level_end.
- **Scoring** (score_fill): points = pixels / 2, doubled for a slow line.
  A fast line is one drawn with fire released at any of its steps: draw_step
  sets `$23` at every second pixel plotted with fire up, and only
  fill_vars_reset clears it (the two stores to `$23` in the program). *Run* on
  the game's code (`test_stage.js`), the same box pays 626 slow, 313 fast and
  313 slow with fire up for 8 frames; on the port, 6 frames up are always
  caught and 2 are caught half the time. The marker is red while `$23` is set.
  Each split of the Qix this game ($0291) doubles again, but the doubling
  adds only the low byte to itself: from 256 points on, a split adds less
  than double (a bug, by reading the code). At the level's end, 1,000
  points for each percent over the requirement (claim_check).
- **Trapped roamer**: a roamer walled in on all sides sets `$154D`, after
  which every line scores and fills as slow, until the player dies
  (roam_next_dir, life_lost): the manual's "All FAST fills will now
  generate SLOW points until you die".
- **The Qix** (qix_step, `$946A`, once a pass; on two-Qix levels the
  two take turns): a line between two ends, each with a speed across
  (3 or 4 multicolour pixels a step) and a speed down (4 or 5 lines),
  kept as signed bytes. Every change of a speed draws a new size and
  flips its sign (negate_speed, random_speed1). A speed changes only:
  - when the turn timer `$0271` passes zero: a new time (a random byte
    kept if `$20`-`$3E`, about one draw in eight, else cut to 0-3, then
    masked by the level's `$6F`), and each speed reversed three times in
    four; no pull;
  - when an end would leave the box two pixels inside the field
    (qix_limits): that speed reversed, plus the level's pull towards the
    marker (`$6E` if the first end is left of or above the marker, `$6D`
    otherwise, chosen after each step); the end stays put for the step;
  - when an end's move crosses a claimed edge (colour 3 in the `$E000`
    plane; qix1_check_line): the move across and the move down are tested
    on their own, and each that crosses is bounced as at a wall.
- **Qix line length**: the second end is stepped 5 towards the first
  while they are 30 or more apart on either axis; there is no minimum
  (the test against `$156F` can never decide alone). *Live*: the largest
  span seen in 1,000 steps was 29 on each axis.
- **Turn times by level**: 1-4 steps on level 1 (`$6F` = 3); one turn in
  eight 1-8 steps on level 3 (`$07`), 1-31 on levels 2 and 4-6 (`$1F`),
  33-48 from level 7 (`$2F`). *Live* with level 7's values: times up to 45.
- **Bounce turn time**: a bounce calls new_turn_time, which stores at
  `$0273`; nothing reads `$0273`, so a bounce leaves the turn timer
  running. *Live*: a read watch on `$0273` stayed silent for 1,600 steps.
- **Qix fallback**: when the new line itself still crosses a claimed
  edge (only possible in a concave field), the Qix takes the line in
  trail slot `$B5`, the oldest, erased at the start of the step, and the
  turn timer is cleared. *Live*: with a claimed peninsula, 5 fallbacks in
  500 steps, each onto the line of exactly eight steps before.
- **Qix trail**: the last eight lines stay on screen (tables at
  `$021E`-`$026D`, eight of ten slots used, `$156B` = 7). pixel_op tests
  each pixel against the line being drawn (colour 1 in the `$6000` plane)
  when drawing and when erasing. The marker dies as it moves on to or beside
  a line of the trail (draw_check), so a line it has drawn lies under an old
  one only where the old one is not on the map: after a death (The trail
  after a death). *Live*: a colour-1 pixel placed under
  trail lines of different ages, six times; five kills came from the
  erase. Erasing clears every Qix pixel of the old line, crossings with
  newer lines included; drawing XORs the pattern into the bitmap, so
  crossings change colour (by reading pixel_op).
- **Two Qix** (`$BB` bit 7): qix_step serves Qix 1 and Qix 2 on
  alternate passes (`$027A`), so each moves half as often; both use the
  same planes, and qix_reset puts both on the same line. Qix 2's copy of
  the edge test reads Qix 1's y2 (`$028A`) at `$982F` in place of its own
  (`$028E`), when it tests its second end's move across alone (a bug, by
  reading; *live*: a two-Qix replay without the slip drifts from the game
  at step 288 of 400, and with it every step matches).
- **Qix colour**: a random 0-3 each step, 0 read as 1, so pattern `$55`
  half the time and `$AA` or `$FF` a quarter each (qix_colour,
  qix_pattern).
- **Port**: `work/page/qixmove.js` follows qix_step for one Qix with the
  line routine it uses. Fed the random numbers the game drew, it gives
  the same line, speeds, turn time, pulls, trail index and colour as the
  game for 1,000 recorded steps (3 runs: level 1 in the open field; level
  7's values with a claimed peninsula; level 3's with a claimed box and a
  spur), 4,256 random numbers, 112 bounces off claimed edges and 4
  fallbacks among them. With two ports sharing the planes and the
  `$982F` slip kept, a fourth recording of two Qix (level 7's values,
  claimed peninsula, 400 steps, 201 of them by Qix 2) matches every step
  of both. The minisite's viewer runs it, with two Qix on the levels that
  have them.
- **Sparx timer**: the bar right of the field shortens from both ends
  (timer_bar_tick); each time it runs out it counts (timer_runs) and the
  edge walkers are released by those counts: pair A after lvl_91D5 runs, pair
  C after `$91D7`. Pair B is on the edge from the start of every level; its
  count (`$91D6`) is when, from level 3, the alarm sounds, the pair goes back to
  its starting point and may chase up the line from the marker's last corner
  (timer_bar_empty, chaser_b1_step, chaser_b2_step). *Run* on the port, PAL: a
  run of the bar takes 65 s on levels 1-4, 50 s on 5-8 and 34 s from 9.
- **Sparx** (walker pairs, sprites 2-7) walk the edge pixel by pixel; at a
  fork walker_step_cw takes the branch most to its left and walker_step_ccw the
  one most to its right; where that turn is closed by claimed ground,
  walk_choose measures the ways from Qix 1 and mostly takes the nearer. In the
  port's play (`test_stage.js`, 60 seeds of 8,000 frames), 2,016 of 2,116 forks
  went by the hand, and 79 of the other 100 towards the Qix. Edges between two
  claims stay edges, and the Sparx walk them. They start
  halfway round the edge from the marker (sparx_start_point). Touching the
  marker kills (place_enemy_sprite).
- **The Fuse**: when the marker stops while drawing, after a delay the
  Fuse runs along the line from its start, two pixels a pass; it paints the
  line behind it in colour 2 on the screen alone, and kills on reaching the
  marker (fuse_tick, fuse_advance). The delay is 16 passes, and 8 once it has
  burnt on this line (`$5F`). It goes out when the marker moves, up to level
  10; from level 11 `$8B0B` keeps it burning to the line's end. *Run* on the
  game's code: 20 passes after the marker moved on, it had burnt 0 pixels on
  level 10 and 40 on level 11.
- **Spritz / roamers**: from level 5 (`$BE` bit 7: sprites 2-3, in place of pair C;
  from level 7 bit 6 as well: sprites 6-7, in place of pair A), creatures start at a Qix's
  middle, wait 32 passes (roamer_delay) and then their own counts (the first
  515 passes, the second 772), and roam the open field diagonally, turning by a table of 28
  wall patterns (roam_next_dir); touching the line being drawn kills.
- **Practice** plays one level and returns to the title (next_level). It has no pair B walkers, and its roamer setting is forced to `$80`, so the first roamer pair always appears (level_params, enemies_step).
- **Two players**: each keeps a board; switch_player swaps zero page and
  page 2 with `$5E00`/`$5F00` and the planes through `$C000`/`$E000`.

## Data tables

The level tables (lvl_tables, `$1181`), indexed by level; from level 12
on, levels alternate the settings of 10 and 11 (level_params).

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Claim needed (`$B8`) | 65 % | 65 % | 65 % | 65 % | 70 % | 70 % | 75 % | 75 % | 80 % | 80 % | 80 % |
| Two Qix (`$BB`) | | | yes | yes | | yes | | yes | yes | | yes |
| Timer may run out (`$91D9`) | 2 | 2 | 3 | 3 | 2 | 2 | 1 | 1 | 1 | 1 | 1 |
| Pair A after runs | 1 | 1 | 1 | 1 | 1 | 1 | never | never | never | never | never |
| Pair B may chase after runs (never on levels 1-2) | 3 | 3 | 3 | 3 | 2 | 2 | 1 | 1 | 1 | 1 | 1 |
| Pair C after runs | 2 | 2 | 2 | 2 | never | never | never | never | never | never | never |
| Pair B chases up the line (`$159B`) | | | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| Roamers (`$BE`) | | | | | one pair | one pair | two pairs | two pairs | two pairs | two pairs | two pairs |
| Qix pull to the marker (`$6E`) | 0 | 1 | 0 | 1 | 1 | 1 | 2 | 2 | 2 | 2 | 2 |
| Hint at the level's end | | split | | Spritz | | | | | | | |

## Sound

- The music player (`$E000`, 3,370 bytes of code and tables) plays eleven
  tunes; tune 10 is the title's. A tune is three streams of notes and
  21 commands (repeat, call, jump, transpose, waveform, filter, vibrato,
  pulse sweep and others, dispatched through mus_cmd_lo/hi). The tunes at
  the end of a level are shuffled (shuffle_tunes). The Internet Archive
  credits the C64 music to Tim Follin; nothing in the program names him.
- Sound effects (`$B800`) are twelve scripts of notes and seven commands
  on the three voices (sfx_read); 3 and 4 are the Qix's hum, 5 the alarm,
  6 the extra life, 7 and 8 a slow and a fast fill, 9 a death, 10 and 11
  the Fuse.
- Voice 3 is set to noise at the start (sprite_colours_init) and read at
  `$D41B` by shuffle_tunes and by the random generator (random_range).
- **The random generator ignores the noise it reads.** random_range adds up
  CIA 2's timer A, the noise, CIA 1's timer A and the raster line, then
  `LDA #$A5` and `SEC` (`$A5A6`) throw the sum and its carry away. What
  counts is its own state (`$1571`, `$1572`) with CIA 1's timer A read twice
  more and the raster line once. *Run* on the kit's 6502, 3,000 random
  states each: changing CIA 2's timer or the noise never changed the number
  or the state; changing CIA 1's timer always did, and the raster line did
  in 2,991.

## The disk's files

- The loader's format, read off the image: a file's first two bytes are the
  address it jumps to; then segments, each an address, a one-byte count of the
  stream bytes that follow, and those bytes, where `$D7 $01` is the byte
  `$D7` and `$D7 n v` is `n` times `v`. An address of `$0202` ends the file.
- `ALIEN` decoded so gives 45,389 bytes, all of them the listing's but 24,
  which the title had already written (`port/test/lib.js`, RUNTIME, lists
  them). *Run* on the kit's machine, 9,004 frames with three games and
  their reloads: a start from the disk's file and one from the listing with
  those 24 put back hold the same memory at each of 18 checks.

- The six files' chains take up every used sector but the directory, the stub
  and `QIX/NEC`; `media.json` answers each.
- **The original's loading screens are on the disk.** `-` unpacks to a
  program at `$5000` and two multicolour pictures, each 8,000 bytes of
  bitmap, 1,000 of screen and 1,000 of colour: at `$6000` an arcade, FUN TIME
  ARCADE, with cabinets marked OPERATION WOLF, GLADIATOR, DOUBLE DRAGON and MAT MANIA, and at
  `$9000` the same arcade behind Taito's sign. The program shows them, clears
  the high score (`$5DF0`-`$5DF2`) and loads the next file. `TITLE1` and
  `TITLE2` each unpack to 10,273 bytes at `$7F00`: a small program that shows
  the picture at `$8000`, CONVERTED BY and then ALIEN TECHNOLOGY GROUP. Drawn
  from the disk's bytes; none of the four programs' code was run here. None
  writes to the SID, so there is no loading tune.

## Live tests

- PAL against NTSC with the crack's loader: stalls on PAL, loads on NTSC.
- The loads: segment addresses logged at the loader's segment start
  (`$02B1`) for `-`, `TITLE1`, `TITLE2`, `ALIEN`, `SCENE` and `TAITO`.
- Music tempo: 600 frames, 600 music_frame calls, 500 voice updates.
- Pause: RUN/STOP froze the main loop until the stick moved.
- Slow against fast draw: line lengths over 120 frames.
- Level end: requirement poked to 1 %, a 6 % claim ended the level.
- Lives and requirement at the start of a game: lives 3, level 1, `$B8` =
  `$41`.
- The Qix, after each qix_step: speed sizes (3-4 across, 4-5 down
  without a pull), turn times, the largest span, the pull against the
  marker's position (600 of 600 steps on level 7's values), fallbacks,
  kills on erase, and a read watch on `$0273` (Mechanics).
- The Qix port: 1,000 steps of one Qix and 400 of two replayed with the
  game's random numbers, every step equal.

## The listing's error rate

A sample of 60 line comments (seed 20261010), drawn from 651 hand-written
comments (45 drawn) and 375 generated by a script (15 drawn), was checked
against the bytes by an agent that wrote none of them. 6 of the 45
hand-written comments were wrong (13 %; 95 % interval about 6 % to 26 %)
and none of the 15 generated ones (0 %; interval 0 % to 20 %); weighted by
the two populations, about 9 % of the listing's comments. The errors were
in what a routine does, not in what calls it: four edge-walk routines
named a quarter turn off, a colour the code can never choose, a walk
described in the wrong direction, a music command's operands, and one
register. The listing carries the fixed text for all six, and the families
they came from were audited: the eight edge-walk routines (`perimeter_*` and `fill_follow_*`,
renamed by the direction they go straight on) and the music source's
block descriptions (re-derived from the tune pointers). The generated
comments are true but thin ("part of a table, referred to by a routine"),
and they are what a Gold pass would most improve. The Qix's movement
routines, from qix_reset to pixel_op, were audited against the port
(Mechanics): six of their comments were wrong, among them the fallback
line (the oldest, not the newest), the line length (a maximum only) and
the erase (a clear, not an XOR), and the listing carries the checked text.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### index.html (Overview)

- The Overview rests on the sources each section lists. On 21 December 2026 every review was read off the scanned page: Info 28 page 45 (Mark R. Brown, three stars), Computer Gaming World 64 pages 39-40 (Russell Sipe, $34.95), Compute! 113 pages 14-15 (Neil Randall, $29.95, Taito's address in Bothell, Washington), Compute!'s Gazette 78 pages 72-73 (Joe Poggiali), RUN 72 page 66 and the price list on page 69 (Bob Guerra), and VG&CE December 1989 pages 190 and 192 (Michael Holda, who names Alien Technology Group as the converter). The table where history meets the code was checked against the listing: reload_alien loads $0800-$DFFF; score_fill's doubling (Discoveries, section 03); the high score at $5DF0 is the only one, and no routine calls the KERNAL's SAVE ($FFD8) or SETLFS/SETNAM for a save (the only callers of $FFBA/$FFBD are the three loads); the pull towards the marker is added at every bounce off a wall or a claimed edge (qix1_move_*, the viewer's log). MobyGames' credit of the C64 version to Threshold Research is set against the Game Developer Research Institute's record of that company, the Pfeiffers', dissolved in February 1983; the page says the credit probably belongs to the arcade game.

### The demonstrations

- Those on How it works, Discoveries, Controls, Graphics (sections 03 to 05) and Music (section 02) run the port's routines, one video frame at a time, on a stage without a beam (`port/page/stage.js`). `test_stage.js` holds them and the claims beside them to the game's own code, and `pages-browser.js` plays each to the outcome its page promises.
- Three on Discoveries are moments of the page's own player, found by searching seeds, and played again from the seed and the stick: level 7 seed 923 (the unseen lines), level 8 seed 484 (the jump back), level 9 seed 44 (the second Qix's slip).
- The loading pictures are the disk's, unpacked as "The disk's files" says, and packed again in the page; their SHA-256 is in `test_stage.js`.

### mechanics.html (How it works)

- The page's earlier picture, one frame of level 1 drawn by the site's renderer from the memory and register writes recorded in the emulator.
- 94,822 of its 94,848 pixels match the emulator's own picture; the 26 that differ are on the Qix's newest line, which the game draws while the beam is passing.
- In 1,600 steps watched in the emulator, nothing read `$0273`.
- The viewer's port of qix_step: given the random numbers the game drew, it repeats 1,000 steps of one Qix and 400 of two, recorded in the emulator, exactly, in an open field and in fields with claimed corners.

### controls.html

- The three scenes run the port on the stage (`port/page/stage.js`), with a stick in each port.
- The same test checks the code the copy names: every read of the joystick ports in the program is `LDA $DC00` then `EOR $DC01` (read_stick, the menu at `$821C`, the pause at `$81EB`, the level's end at `$163F` and `$1657`, the drive-error wait at `$1C66`), apart from read_runstop's keyboard read; the start-up points the NMI at an RTI (`$1180`); draw_step sets `$23` at `$999F`, and fill_vars_reset clears it at `$B374`.
- `test_controls.js` runs the port's read_stick beside the game's for all 1,024 ways of holding two sticks and five remembered directions, and finds the two stores to `$23`.

### music.html

- The tunes played by the game's own music player: its bytes from `$E000`, run once a frame on the kit's 6502 simulator inside the page and heard through the site's model of the SID.
- Checked against the original code in a 6502 simulator: every register write of every frame of all eleven tunes, 14,159 frames, matches. `test_music.js` checks it again on every run, from the listing: the page's 8,000 bytes are the listing's, and the page's driver writes what the game's code writes, frame by frame.
- The sound effects: the page carries `$B800`-`$BC37` from the listing, and its driver starts an effect with `$B800` and `$B806` and runs `$B803` once a frame. Before the effect it writes `$4F` to `$D418`, as sprite_colours_init (`$9EAF`) leaves it in play, because sfx_reset clears it. `test_music.js` compares every SID write of every frame of the twelve effects with the game's code run directly, and the table's lengths: 3, 101, 51, 72, 47, 73, 73, 57 and 1 frames, and effects 3, 4 and 10 repeating. It also checks that every call to play_sfx loads its effect number (`LDA #n`, or 3 and 4 in qix_step), that 2 is never among them, and that no effect's script starts another (sfx_load runs once, for the effect asked for, in 600 frames of each).

### discoveries.html

- The arithmetic of `$8E60`, ported and checked against the game's own routine in a 6502 simulator over 3,150 cases (areas from 0 to 65,535, slow and fast, 0 to 4 splits): every result matches.
- In the emulator, a pixel of a line being drawn was placed under trail lines of different ages, six times.
- In the emulator, a peninsula of claimed edge was added to the field; in 500 steps the Qix fell back five times, and each time it landed on its line from exactly eight steps earlier.
- The second Qix's slip at `$982F`: a replay of the 400-step two-Qix recording drifts from the game at step 288 with the line read correctly, and matches all 400 steps with the slip.
- The unused effect 2: `test_music.js` (above).

## The port (Play tab)

- `port/src` holds a routine of the port for each of the game's, but for the
  code nothing calls and the pieces the port folds into their callers. It is
  *run* in lockstep with the game's own code on the kit's C64 (PAL) from
  `$8000`: at every checkpoint all of RAM but the processor port and the
  stack, colour RAM and the registers written to the video chip and the SID
  are the same. The sessions cover the title, the menu, two rounds of the
  demonstration, one player, two, practice, pauses, every level to 15, the
  hints, the split, the Sparx that chase, extra lives, the high score and
  the crash screen (`port/test/lockstep.js`).
- `port/test/routines.js` *runs* 63 routines alone against the game's, 1,500
  random cases each, and all eleven tunes and twelve effects frame by frame.
- Of 9,329 instructions in the game, the sessions and cases leave 122 not
  run: code nothing calls, the traps for a disk error and a crash, branches
  that cannot be taken, and the instructions the tests stand in for.
- The page's pace: 50 passes in 100 frames of play on the page and on the
  C64. With the same numbers for chance on both, the title and the
  demonstration stay within 8 frames of the C64 over 7,300, and a game
  within 5 passes of 735; the pictures differ only at the sprites, whose
  flicker can be on another step (`test_play.js`).
- **After the crash screen the game jams.** *Run* on the kit's machine: a
  Sparx given no direction brings up `fatal_error`; the border runs for
  32,768 frames; `$8013` then calls title_screen_setup at `$C7ED`, which
  menu_fire zeroed when the first game was chosen (its fill of the plane at
  `$C000`), and the processor meets a jam opcode (at
  `$D00B`, among the I/O chips). The port loads its data again there.
- RUN/STOP's pause fades the sound for 80 frames before it looks at the
  stick, so a push in the first second and a half does not end it.

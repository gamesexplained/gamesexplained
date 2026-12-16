# Leaderboard — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`
(`work/entry.vsf`, the hand-over at `$081D`).

## Build

- The disk holds one directory entry, `*` (591 bytes, loads at `$0302`):
  a fast loader. It reads one chain of 250 sectors, starting at track 17
  sector 1, that is in no directory entry, into `$0800-$FFFE`, and jumps
  to `$081D`. The chain is the whole game as one memory image (every
  byte of it equals the hand-over snapshot), so the game is one part.
- The image is a crack of the dongle-protected original. `$081D` jumps to
  `start_up` (`$0F9E`). Many calls go to `rts_stub` (`$0820`, a lone RTS)
  where the original called its security-key checks; several fragments
  of removed checks are left unreached (`cut_fragment_9ad2` and others,
  named `cut_*` in the listing).
- `load_game_files` (`$CB00`) is a load sequence left in memory: it loads
  files K, L, H, B, S and P by name through the KERNAL and jumps to
  `$081D`. Nothing in this image runs it; the disk has none of those
  files.

## Memory layout

| Thing | Where |
|---|---|
| Start-up, interrupts, golfer animation, text and picture unpackers | `$0820-$0FFF` |
| Game logic, 3D view, physics, scoring | `$1000-$3E32`, `$9300-$ABC7` |
| Multicolour bitmap (VIC bank 1, `$DD00` bits = 2) | `$4000-$5F3F` |
| Screen colours (`$D018` = `$80`) | `$6000-$63E7`, sprite pointers `$63F8-$63FF` |
| Ball, shadow, aim marker and splash sprites (built at run time; the splash shows blank $99, then $9A-$9D) | `$6400-$677F`, blocks `$90-$9D` |
| Golfer sprite buffers | `$6800-$6AFF` (blocks `$A0-$AB`), `$6B00-$6DFF` (blocks `$AC-$B7`) |
| Packed golfer poses 0-16 | `$6E00-$925F` (`pose_ptr_lo/hi` `$0A17/$0A28`) |
| Scorecards, totals, names | `$9F68-$A026` |
| Menu text | `$A353-$A452` |
| Sound records | `$A879-$A8C8` |
| Shape vertex arrays and edge lists (run time) | `$AF30-$B115` |
| Course data: hole tables, slopes, pars, shape origins, outline pointers, outlines | `$B117-$BF05` |
| Variables | `$C000-$C1FF` (cleared by `clear_scores`) |
| Picture streams and fonts, in the RAM under the KERNAL | `$E000-$F8F5` |
| KERNAL's last two pages, copied from ROM by `copy_kernal_top_page` | `$FE00-$FFFF` |

- In play `$01` holds `$35`: RAM under BASIC and the KERNAL, I/O
  visible. `read_key` banks the KERNAL in (`$36`) to call SCNKEY and
  GETIN.
- The interrupt runs through the RAM copy of the KERNAL's IRQ entry
  (`irq_entry` `$FF48`) to `$0314`, which `install_interrupts` points at
  the game's handler (`$0856`).

## Conventions

- `rts_stub` (`$0820`) is an RTS. A `JSR $0820` is a removed check and
  does nothing.
- The code often hides a second entry inside a `BIT abs` (`$2C`): the
  BIT's operand bytes are an `LDA #n` entered from elsewhere
  (`wait_40_frames`, `course_times_18`, `print_number`,
  `read_line_to_buffer`, `print_text_line`).
- Many routines patch their own operands (`load_hole_shapes`,
  `sum_scores`, `read_rle_line`, `fill_screen_colours`, `plot_pixel`).
  The listing labels each patched operand.
- Several places store `$2F` into `$0000` (the port's direction
  register) through disguised indexed stores (`take_shot` `$14F9`,
  `show_units` `$3327`, `work_out_shot` `$965D`); some also clear bit 3
  of `$01`.

## Timing

- The raster interrupt at line `$FB` runs the frame work; CIA 1 timer A
  times the power and snap meter (`install_interrupts`).
- `set_wind` (`$133A`) takes the hole's wind from CIA 1 timer A as it
  runs: direction `$C109` from the high byte, strength `$C108` = low
  byte AND 7.

## Controls

- Joystick in port 2. Left and right aim, up and down change club, fire
  held builds power, released sets it, pressed again sets the snap
  (`take_shot`, `watch_snap`).
- Title: 1-4 players (`choose_players` `$A0C5`). D, or a minute with no
  key (CIA 1 time-of-day clock, `reset_tod_clock`), starts the demo
  (`demo_driver` `$2AFD`). R opens the driving range (`range_mode`
  `$C19F`). P plays again with the same settings. Shift+RETURN loads the
  file B (another disk's courses) through the KERNAL (`$A174`).
- Menus: type a name (A-Z, space, DEL, RETURN; `enter_names`), then P, A
  or N for the level (`choose_skill`: 2 professional, 1 amateur, 0
  novice), F1, F3, F5 or F7 for 18, 36, 54 or 72 holes (`choose_holes`),
  and 1-4 for each 18 holes' course (`choose_courses`).
- `/` during play or the menus abandons the game (`poll_quit_key`).

## Graphics

- The play screen is a multicolour bitmap drawn as text: each code is an
  8 by 8 multicolour tile of 8 bytes in one of three fonts
  (`font_address`): font 1 `$EDAB` (64 tiles, panel), font 2 `$E8AB`
  (160 tiles, sky, mountains, shore), font 3 `$EFAB` (201 tiles, sign,
  title, menus, names).
- Picture streams are run-length packed: in a text stream a byte `$FF`
  is followed by a count and a code; in a screen or colour stream the
  marker is `$44` (`read_rle_line`). The pointer tables are
  `text_stream_hi/lo` (`$0EC1/$0ED1`), `colour_stream_hi/lo`
  (`$0EE2/$0EF2`) and `screen_stream_hi/lo` (`$0F02/$0F12`).
- The course is drawn in perspective from outlines: each hole has up to
  six shapes, each an outline (signed steps in feet) placed at an origin
  (`load_hole_shapes`), rotated to the aim (`transform_hole`,
  `rotate_point`), projected (`project_point`), clipped and filled
  (`build_edge_list`, `plot_pixel`).
- The golfer is six hires sprites; each pose holds two frames per
  sprite in adjacent blocks (`golfer_block_table`, `set_golfer_pointers`).
  Poses are packed as (value, offset) pairs per 256-byte page
  (`unpack_pose`). Pose 16 is the putting stance (`show_putter`).

## Hardware use (register census)

From every absolute operand in `$D000-$DFFF` in the listing's code:

- VIC: sprite positions (`$D000-$D010`, some through `$D000,X`),
  control (`$D011`, `$D016`, `$D018`), the raster compare (`$D012`) and
  interrupt (`$D019`, `$D01A`), sprite enable, priority, multicolour and
  expansion (`$D015`, `$D01B`, `$D01C`, `$D017`, `$D01D`), border and
  background (`$D020`, `$D021`) and sprite colours (`$D027-$D02E`). The
  one routine that would turn sprite multicolour on
  (`sprites_multicolour_unused`) is not called, so every sprite is hires.
- SID: the three voices through stores indexed by the voice's offset
  (`play_voice`, `release_voice`, `silence_sid`), and filter and volume
  by absolute address (`$D415-$D418`).
- Colour RAM: single stores for the tee markers and panel cells
  (`$D800-$DBE8`).
- CIA 1: keyboard and joystick (`$DC00-$DC03`), timer A for the meter,
  the wind and random seeds (`$DC04/$DC05`), the time-of-day clock for
  the demo's one-minute wait (`$DC08-$DC0B`), interrupt control and
  timer control (`$DC0D-$DC0F`). CIA 2: the VIC bank (`$DD00`).

## Strings

The game has no PETSCII text. Every word on screen is a tile code in one
of the three fonts: the menus in `menu_text` (`$A353`, large letters
`$A0`+letter, large digits `$96`+digit, space `$94`), the panel and the
board in the picture streams, and the club names in `club_names`
(`$137F`). The only PETSCII is the file name `B` (`course_file_name`
`$A18C`) and the six names in `load_game_files` (`$CB00`).

## Mechanics

- Distances are kept in inches. `to_shown_units` shows under 24 in
  inches (lie 0), under 768 in feet (lie 1, on the green, a putt), and
  otherwise in yards (lie 2).
- Course data is in feet; `to_view_units` multiplies by 12. The tee is
  at (512, 106 2/3) feet (`take_turn` puts the ball at X `$1800`, Y
  `$0500` inches). The flag is the last shape's origin moved back
  towards the tee by the hole table's second byte (`load_hole_shapes`);
  for hole 1 of course 1 that is (512, 1158) feet, 350 yards from the
  tee, as the panel shows (*live*).
- On the green (lie below 2) `draw_green_slope` draws the slope arrow
  from the hole's slope direction (`green_slope_dir`) and strength
  (`green_slope_strength`), and `apply_slope` adds that push to the
  ball's speed each time frame timer 6 runs out, so the slope keeps
  pushing the ball as it rolls.
- The wind arrow (`draw_wind`) has length `$C108` for a professional and
  0 at the other levels.
- `next_turn` (`$A2BF`): on the tee players go in the order the last
  hole ranked them; after that, the player furthest from the hole plays.

## Data tables

- Courses: `hole_table_c1-c4` (`$B117`, 2 bytes a hole: shape count, and how many
  feet the flag stands back from the last shape's origin towards the
  tee), `green_slope_dir` (`$B1A7`), `green_slope_strength`
  (`$B1EF`), `par_c1-c4` (`$B237`, every course par 72),
  `shape_origins_c1-c4` (`$B27F`, 432 bytes a course),
  `shape_ptrs_c1-c4` (`$B93F`, 216 bytes a course), 35 shared outlines
  `$BC9F-$BEF5` and one no hole uses (`$BEF6`).

## Sound

- No music. Effects use SID voices 0-2 with ten instrument records
  (`sound_instruments` `$A879`): holed (`sfx_holed`, with a three-step
  jingle), the drive (`sfx_drive`), the putt (`sfx_putt`), the ball
  hitting the cup (`sfx_cup`), the splash (`sfx_splash`), a key click
  (`sfx_click`), a long-shot whoosh (`sfx_long_shot`) and a beep
  (`sfx_beep`).

## The listing's error rate

Sample, seed 1612: 80 of the listing's 827 comments (60 written by
hand, 20 from the decoder's templates), checked by one checker on
claude-opus-5-5 that wrote none of them. 15 were wrong (18.8 %, 95 %
interval 11.7 % to 28.7 %; 19.0 % weighted by stratum), 2 of the 20
generated and 13 of the 60 written. The checker may have missed some.
The errors were details: two bytes of a shared work area named for its
X when they hold Y, a draw limit described as a stop when the line
carries on, the plot colour described as a choice of object, a club
count off by one, the length of an unused fragment, the splash's
sprite blocks ($99, cleared, then $9A-$9D; not $99-$9A), the slope push said to act once
per shot when frame timer 6 repeats it, two calls described as sounds
that print, and where the starting order is stored. All 15 were
corrected, with three other comments that said the same things. A full
audit is recommended.

## Live tests

- *live*: the title, the four menus, hole 1 from the tee and a swing
  (`reference/title.png`, `menu-*.png`, `play-hole1-tee.png`,
  `play-swing.png`), with the player named ACE.
- *live*: the demo plays hole 1 of course 1 by itself, changing clubs
  and views (`reference/demo-water-hazard.png`,
  `demo-view-over-water.png`, `demo-approach.png`).
- *live*: no picture appears while the game loads; the load stripes run
  until the title.

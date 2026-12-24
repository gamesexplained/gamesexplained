# The Last V8 — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The Mastertronic (MAD) disk release of 1985, PAL. The game is F1
(`$0900-$B5FF`), F2 (`$9000-$C1FF`) and F3 (`$E800-$FFFF`), started at
`game_entry` `$0D00`. The listing is built from `work/play-start.vsf`,
with `work/entry.vsf` (the hand-over) as its second image.

## Memory layout

| Thing | Where |
|---|---|
| Variables | `$0340-$03A0` (`joy_dx` to `demo_flag`) |
| Map window (screen, VIC bank 0) | `$0400-$07E7`, car sprite pointers `$07F8-$07FA` |
| BASIC loader, left in memory | `$0801-$08FF` (`basic_loader`) |
| Explosion sprite shapes | `$0900-$0CFF` (`explosion_shapes`, pointers `$24`-`$33`) |
| Game code and its tables | `$0D00-$1FF2` |
| Car sprite shapes | `$2000-$37FF` (`car_shapes_0`-`5`, pointers `$80`-`$DF`) |
| Map character set (a copy) | `$3800-$3FFF` (`charset_copy`) |
| Dashboard bitmap (VIC bank 1) | `$4000-$5F3F` (`dash_bitmap`); hidden rows hold the BASE screen's shapes `$4000-$413F`, the colour RAM source `$4000-$43FF`, the colour matrix `$4400-$47E7` and the needles `$4800-$4B3F` |
| Countryside map | `$6000-$7BFF`, 128 x 56 (`country_map_0`-`6`) |
| Demo recorder, player, music pacing, protection helpers | `$7E00-$7EB8` |
| Demonstration moves | `$7F01-$7FCF` (`demo_moves`) |
| Cartridge header | `$8000-$8008` (`cart_header`) |
| Music driver, tunes and speech glue | `$8009-$8D8A` |
| Colour tables | `$8E00` city, `$8F00` countryside |
| City map | `$9000-$BFFF`, 128 x 96 (`city_map_0`-`11`) |
| Speech player | `$C000-$C108` (`speech_play`) |
| Speech samples | `$C200-$E7FF` (`speech_header`, `speech_word1`, `speech_word2`) |
| Character sets | `$E800` city, `$F000` countryside, `$F800` white-out |

## Timing

- `irq_handler` (`$0FEE`) runs three times a frame, at lines `$38`, `$7C`
  and `$FC`; `main_loop` (`$0D0E`) runs once a frame, waiting on
  `frame_flag`. *Live*: 1,004 passes of `main_loop` in 1,004 frames.
- `read_controls` reads the stick every fifth pass (`poll_countdown`).
- `dashboard_jobs` runs one of ten jobs a frame, so each job comes round
  every ten frames. *Live*: `time_bar` and `fuel_bar` 101 calls in 1,004
  frames.
- Time: `time_bar` moves the bar a pixel every seventh call, 70 frames,
  from `$B2` to `$86`: 44 pixels, 3,080 frames, about 61 seconds on PAL.
  The warning comes at `$8A`, about 56 seconds in. Countryside only.
  *Live*: 14 pixels in 1,004 frames.
- Fuel: `fuel_bar` a pixel every twentieth call, 200 frames, `$B2` to
  `$86`: 8,800 frames, about 176 seconds; warning at `$89`. Both stages.
- Shield: `radiation` takes a pixel every eighth frame on a radiation
  character, `$A8` to `$86`: 34 pixels, 272 frames, about 5.4 seconds in
  all on radiation.
- Music: `music_pace` (`$7EAB`) calls the driver on five frames of six.
  *Live*: 837 calls in 1,004 frames.
- `delay` (`$1B96`): 64 x 255 loops. *Live*: `reached_base`'s 224 delays
  took 1,563 frames, about 31 seconds.

## Controls

Joystick in port 2 only (`read_joystick`, `$DC00`). Each poll, a push adds
one to the speed in that direction (`push_right` and the others), or, when
the car is moving the other way, takes one off that speed instead; so the
stick accelerates and brakes, and the car keeps its momentum. Speeds are
in eighths of a pixel a frame. Fire is not read in play; it starts a game
from `game_over`'s wait. A reset jumps back into the game (`cart_header`,
*live*).

## Graphics

- The car is three hi-res sprites (white details, light blue outline, red
  body; `car_sprites`), 32 headings of 11.25 degrees (`car_frames`),
  chosen from the speeds by `update_heading` with a long division and
  `tangent_table`.
- Sprites 0-2 draw the car above the dashboard and the speed and rev
  needles below it; sprites 3-6 are the time, fuel, turbo and shield
  bars; sprite 7 the BASE screen (`base_shape`: distance, skull, fuel can,
  warhead, YOU MADE IT!).
- The explosion is 39 frames from 16 shapes (`explosion_frames`).
- `animate_colours` flashes lights by changing colour table entries `$8E12`,
  `$8E88`, `$8E98` and `$8F84`.

## Mechanics

- What the car is over is the character at `$04DB`, row 5 column 19 of
  the window, looked up in `ground_level1` or `ground_level2`
  (`intro_and_ground`): 0 drive on, 1 crash, 2 hang (`flash_forever`), 3
  and 4 in front of or behind the scenery (bridges, characters 5 and 4),
  5 the city's gate (character 9), 6 radiation (`$13`-`$15`), 7 the base
  (`$46`).
- The countryside's distance starts at 4.5 km and changes by a tenth
  every 20 characters the window moves sideways (`count_dist_left`,
  `count_dist_right`); in the city it comes from the window's row
  (`city_distance`).
- The city starts with the window at `$B969` and the car moving right at
  speed 3 (`start_level2`).
- Win: `reached_base` plays tune 2, shows YOU MADE IT! and, after the
  pause, goes to `game_over` as a crash does.

## Data tables

- `demo_moves` (`$7F00`, read from `$7F01` on): a byte a move, the stick in the high nibble and
  the time in polls in the low nibble; written by `demo_recorder`
  (`$7E00`), which nothing calls.
- `ground_level1`/`ground_level2`: one action byte per character.
- `tune_table` (`$8797`): three tunes of three track addresses each;
  29 patterns from `$88AE`, 19 instruments at `$85A1`, 12 effects at
  `$8699`.

## Sound

- Rob Hubbard's driver, entered through a row of jumps at `$8009`: `music_start` `$8010`, `music_stop` `$8013`, `effects_on`
  `$8016`, `effects_off` `$8019`, `effect_cut` `$801C`, `sound_effect`
  `$801F`.
- Tune 0 plays through the game, tune 1 at game over (`game_over`, after a crash, the base or the demonstration), tune 2 at the
  base; 1 and 2 end with `$FE` and play once.
- Effects asked for: 2 and `$0B` in the crash, 6 for the time and fuel
  warnings, 4 for radiation.
- Pattern 11 (`$88B0`) has seven bytes, `$88C4-$88CA`, that are not
  pattern data. They make it 211 ticks long against 128, and voice 0's
  track 3,539 ticks against 3,456 for the other two, so voice 0 falls
  83 ticks further behind on each repeat of the tune.
  Measured on the kit's 6502 with `music_pace`: voices 1 and 2 come round
  every 8,294-8,295 frames (about 2 minutes 46 seconds), voice 0 every
  8,494 (200 frames, 4 seconds, later each loop). With pattern 10's
  bytes 20-26 written over `$88C4-$88CA` all three wrap on the same frames
  (`test_music.js`).
- Speech: `say_word` plays word 2 ("V8, return to base, immediately") at
  the start of a game and word 1 ("Caution, avoid radioactive zones", as
  Aaron Bell heard it) at the city's gate, with the screen blanked and interrupts off. `speech_play`
  writes one bit at a time to voice 1's control register (`$49` or `$41`)
  about every 91 cycles (some 10,800 bits a second, measured on the
  kit's 6502 with the timer modelled), paced by CIA 2's timer A, with each
  17-byte block's volume in `$D418`. Word 1 is 3,655 bytes, word 2 5,695.

## The listing's error rate

Sample seed 2112: 60 of the 520 comments, drawn after the listing reached
100 %, checked by one checker on claude-opus-5-5 that wrote none of them.
15 were wrong in a detail (25 %, 95 % interval 15.8 % to 37.2 %): zero-page
bytes the music driver shares with the speech player named for one use,
rows of the dashboard bitmap off by one, the car sprites' colours swapped,
a pattern's byte format, carried comments that named the wrong
instruments, a signed comparison, the interrupt never seeing `speaking`,
and the win pause's length. All 15 were corrected, with the comments
beside them that said the same. A full audit is recommended.

## Live tests

- Timing: 1,004 frames from `play-start.vsf` with the car stopped, counted
  with checkpoints: `main_loop` 1,004, `time_bar` 101, `fuel_bar` 101,
  `music_play` 837; time bar 14 pixels.
- Reset from play lands at `$0D00` (`cart_header`).
- The base: character `$46` under the car with `level_flag` set shows YOU
  MADE IT! and reaches `game_over` 1,563 frames later.
- The city: character 9 under the car starts `start_level2`
  (`work/level2.vsf`).

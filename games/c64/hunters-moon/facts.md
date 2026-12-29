# Hunter's Moon — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Thalamus's own disk: the game is one file, packed with Trilogic's V2.9
packer, which rebuilds all of memory and returns to the cold start at
`$190C` (`orientation.md`). No build identifier is stored. Two
`(C)1987 MATT GRAY` signatures sit after the music driver (`$0DAE`,
`$124A`), and the default text screen at `$0400` still holds the
programmer's assembler session: `* PASS (2) *`, `COMPLETE ***`,
`START ADDRESS = $0500`, `END ADDRESS = $05C2`, `READY.` and the cursor
(`dev_screen_pass`, `dev_screen_report`). `$0500` is the end sequence's
`end_shimmer_main`, assembled into that screen memory.

## Memory layout

| Thing | Where |
|---|---|
| End sequence's helpers and message, in the old text screen | `$0400`-`$07FF` |
| Music driver, its tables, three tunes | `$0800`-`$125A` (`music_voice`, `music_play`) |
| End sequence and its multiplexer | `$125B`-`$184D` |
| The play engine | `$1900`-`$4426` |
| Title character set | `$4800`-`$4BFF` |
| Sound-effect tables and driver | `$4C00`-`$505D` |
| Bonus rounds, 8 of 64 bytes | `$5080`-`$527F` |
| Sprite frames (panels, explosion, ship, icons, radar) | `$5280`-`$6F7F` (bank 1: frame n at `$4000` + 64n) |
| Two play screens | `$7000`, `$7400` (swapped every step by `steer_flip`) |
| Play character set, panel font at `$7900` | `$7800`-`$7FFF` |
| Messages, starmap, title, game over, pause menu, renderer | `$8000`-`$98EC` |
| Tables and the live level record (`$9D10`-`$9D4F`) | `$9A00`-`$9FFF` |
| World map, 128 columns by 64 rows, column by column | `$A000`-`$BFFF` (`map_put`) |
| Starcell and gate animations | `$C000`-`$CFFF` |
| End-sequence shapes, under the I/O chips | `$D000`-`$DFFF` (`end_prepare`) |
| 128 levels of 64 bytes, under the KERNAL | `$E000`-`$FFFF` (`level_load`) |

The processor port is `$35` in play: ROMs out, I/O in. Video bank 1
(`$4000`-`$7FFF`) in play; the end sequence uses bank 2.

## Timing

- The play interrupt `irq_play` runs four times a frame (`$19` counts 3
  to 0, lines from `irq_lines`: `$F9`, `$F0`, `$37`, `$00`). The joystick
  is read once a frame (`read_input`).
- The world moves on a coarse step of four frames (`step_frame`, `$0A`):
  the fine scroll moves a pixel or two each frame (`scroll_fine`), and
  every fourth frame the map is drawn into the hidden screen (`render`)
  and the screens swap (`steer_flip`).
- The main loop's routines run once a step, each guarded by its own
  done-flag (`$14`, `$2B`, `$2C`, `$2D`, `$2E`, `$33`, `$20`, `$0C`),
  cleared together by `cells_erase`.

## Controls

- Joystick in either port: both are ANDed together (`read_input`).
  Pushing the way the ship points speeds it up, against it stops it, to
  either side turns it half a heading (`steer`, `steer_read`,
  `steer_turn`). Fire shoots, at most three shots and one every six
  frames (`shots`).
- RUN/STOP pauses (`pause_check`); in the pause the stick opens the menu
  (ENGINES, RESPRAY, SHIELDS, OFFDUTY, `pause_menu`), fire resumes, Q
  quits to the cold start.
- In Off-Duty mode the stick edits the four loopspace co-ordinates, C=
  returns, RUN/STOP freezes (`offduty`).
- At the title: left one player, right two, up and down the music's
  volume, fire starts (`title_controls`).
- Held as fire starts a game at the title (the cold start reads them as the
  title returns, `$19BA`): 2, 3 or 4 starts the game in star system 1, 2 or
  3 instead of 0, at levels 5, 10 or 16. Joystick port 1's lines are the
  same as those keys' columns, so right on port 1 reads as 2 and up as 3:
  up and fire on port 1 starts at level 10 (*live*: up gave level 10,
  right level 5, none level 1).

## Graphics

- Multicolour characters on two double-buffered screens; the world map
  is drawn into the hidden one each step (`render`).
- Both panels are eight X-expanded sprites each, reused by the raster
  interrupt below the upper panel and for the lower (`sprites_top`,
  `sprites_bottom`); their text is drawn into the sprites' pixels from
  the font at `$7900` (`panel_char`).
- The ship is four sprites at the screen's centre: three for its heading
  (16 half-steps, `heading_frames`) and a top layer (`ship_layer_anim`).
- Stars are four characters (3 to 6) whose pixels are redrawn every
  frame to drift against the scroll, in ten cells a page (`stars`,
  `stars_pixels`).
- Spores are characters `$11`-`$18` filled with random bits every pass
  (`spore_noise`).

## Mechanics

- **Workers** (`workers`, `cells_place`): eight per level at most, from
  the level record. A type below `$10` is a builder that lays 3 by 3
  bricks of its type's characters (`type_bricks`, `map_brick`) behind
  it; `$10` and up is a single cell that launches spores (`cell_spores`).
- **Shots** (`shot_hit`): spores die for 25 points; ordinary bricks
  crumble (`bricks_crumble`); `$81`-`$89` and `$9C`-`$A4` need two hits,
  `$8A`-`$92` six (`shot_tough`). One count serves every hard brick, with the
  heading of the last hit: a hit from another heading sets the heading and
  the count to 0 and is not counted, so a two-hit brick takes three shots
  after a turn; `$1B`, `$5D`-`$77`
  never break; on a flag-bit-5 level nothing breaks.
- **Collisions** (`ship_collide`): five cells round the centre. Starcell
  characters are taken; spores (`$11`-`$18`) kill unless the ship glows
  or is shielded; any other character from `$19` to `$BF` kills.
- **Starcells** (`starcells`): 250 points each, 500 more for the last,
  which wins the level. A glow follows each (`glowing`).
- **Darkcells**: on the 19 levels with flag bit 6 the starcells are laid as
  characters `$5D`-`$65`, which are blank and stay so. The ship takes them by
  touch and the radar shows them. The third colour there is purple (colour RAM
  12), and white (9) on the other levels (`colour_ram_fill`).
- **False starcells**: builder type 0 lays the starcell's characters
  (`type_bricks`). The ship flies over them and nothing happens, since
  `starcell_hit` looks for the place on the level's list. On levels 30 and 86
  they travel round walls of bricks that never break, and are the only way
  through; on 77 and 93 they are laid as whole figures, and on 37 every
  builder changes between them and bricks.
- **Loopspace**: one starcell flashes for a countdown of 8 (12 steps a
  digit, `countdown`); taking it in time earns a co-ordinate
  (`loopspace_gain`). Four earned, or a system with no unknown node left,
  sends the player to the bonus round (`starmap`).
- **Lives**: six at the start (`game_new`), one more every 10,000
  points (`score_add`), and one for clearing a bonus round
  (`level_over`). A bonus round also gives a Perma-shield.
- **Star systems**: 16, holding 4 to 11 levels each, 128 in all
  (`system_first_level`); each system's map is 16 node bytes
  (`system_maps`), and the player chooses the next level on it
  (`starmap_choose`).
- **The end**: the last level done (`level` reaching 128), or a game
  over after reaching system 10, runs the end sequence (`game_over_check`,
  `end_prepare`).
- **The loopspace pattern** (`pattern_step`): eight pens turn by
  co-ordinates 2 and 4 every co-ordinates 1 and 3 steps, a Spirograph;
  it is drawn between levels, in Off-Duty and behind the title.

## Data tables

- The level record, 64 bytes (`levels`, copied to `$9D10`): worker
  types for switching, colours, workers, type, timer, flags, pre-build
  steps, starcells and their places, then eight workers' types,
  directions, columns, rows, speeds and turns.
- Level 127's record ends at `$FFFF`: its last six bytes are the
  processor's NMI, reset and IRQ vectors, which the game writes. The
  level has three workers, so its third worker turns by `$F8`, the NMI
  vector's low byte (`levels_112`): no turn by either rule, as the other two
  workers have.
- The flags (`lvl_flags`): the number of levels that set bits 0 to 7 is
  34, 0, 11, 18, 0, 11, 19 and 24. Bit 4 swings the count of steps between
  a cell's turns between two limits (`workers_home`) and is never set; no
  code reads bit 1. The 128 records hold 105 different sets of workers'
  places, directions and turning rules.
- The 16 star systems' names (`system_names`): CUBIC, CROSS, HOMER, MAZE,
  WORM, CUTTA, HEART, LANDA, ARROW, ANKAR, LUDO, TWIST, STEER, FISH,
  UMBRA, ARIEL; the enemies they announce (`system_enemy`): ATTACKERS
  in system 2, then HOMING IN, PUZZLES, WORMCELLS, DARKCELLS, STARGATES,
  SWITCHERS and from system 9 ALL TYPES.

## Sound

- Music: Matt Gray's driver, three voices, three tunes (`music_tune1`,
  `music_tune2`, `music_tune3`): tune 1 on the title, 2 in the end
  sequence, 3 at game over. 19 instruments of two 8-byte tables, 26
  patterns.
- Effects: 32 effects described by 13 tables at `$4C00`
  (`sfx_start`); the interrupt plays them whenever no music plays
  (`music_on`). The game never asks for effects 5 and 6: they are in none of
  its requests, nor in the gates' tables (`gate_sound_v2`, `gate_sound_v3`) or
  the pattern's (`note_sounds`).
- Effects 1, 3, 5 and 7 are silent alone: waveform `$10` (triangle, gate off)
  in both `sfx_wave` and `sfx_wave_after`, and an envelope of 0. Each is the
  ring-modulation source for the effect on the next voice (2, 4, 6 and 8 have
  waveform `$15`, ring modulation on). Observed by running `sfx_play` for each.
- Voice 3 runs as a noise generator at its top pitch from the cold start
  (`$D40F` = `$FF`, `$D412` = `$80`); `$D41B` is read 22 times as the
  game's random numbers. The filter registers are never written.

## Register census

From `kit/cpu/census.py` on `work/play-level1.vsf`: 368 instructions name
61 registers. The video chip: every sprite register, the raster and its
interrupt, `$D016`/`$D011` for the fine scroll, `$D018` for the screen
swap, `$D022`/`$D023` for the level's colours (38 writes). The SID: the
three voices through `sta $D400,x` in both drivers, the volume, voice 3's
oscillator as above. CIA 1 for the keyboard and sticks, its interrupt
switched off; CIA 2 for the video bank. Never named: the SID's filter,
`$D41C`, the CIAs' timers.

## The listing's error rate

Sample, seed 31203: 60 of the listing's 1,039 comments drawn at random
(`kit/scripts/sample.py`) and checked by an agent on claude-opus-5-5
that wrote none of them. A checker on claude-fable-5-2 was tried first
and could not run. 7 of the 60 were wrong in a detail, none wrong
throughout: 11.7 %, 95 % interval 5.8 % to 22.2 %, over the mark of 2.
They said a value counted in steps where it counts in groups of three, a
slot was the next where it was the last, a counter ran on the bonus game
where it runs while the play is frozen, and left out values a table or
byte also takes. All 7 were corrected, with the comments that repeated
the same beliefs and four more the checker noticed outside the sample.
The checker ran on the model that wrote the comments and may have
missed errors that model cannot see. An audit of every comment is
recommended.

## Bugs

- **A hit on a bonus round runs a loop off its tables.** `flyers_move`
  (`$313C`) and `cells_place` (`$35B6`) count in X and call `shot_hit` at
  each turn. When the shot hits a worker, `bonus_hit` draws the workers
  left with `panel_char`, which leaves X at 8 times that number plus 8.
  The loop goes on from there: from 64 after the first hit, 56 after the
  second, down to 8 after the last, in place of 7. It treats the bytes
  after its tables as flying cells or workers. In `cells_place` the test
  that leaves out waiting workers skips most of them; two bytes seen to
  change were `$9D6A` and `$9D72`. Seen on the game's own code on the kit's
  C64, with the hits forced.
- **A busy crumble slot would do the same.** `bricks_crumble` (`$3ED7`)
  finishes the brick of a slot still in use through `crumble_step`, which
  leaves X at `$FF`, and then stores the new brick's place 255 bytes past
  the tables. A slot is busy for seven steps and there are eight, one new
  brick a step at most, so play does not reach it.
- **A rest sweeps the pulse by the wrong speed.** After a note 0 the music
  driver enters `music_effects` with Y at the place in the pattern, not at
  the instrument, and reads the sweep's speed from there.

## The pages' demonstrations

- They run the Play tab's port without a clock (`port/page/lab.js`) on the
  listing's memory. `test_lab.js` holds them: the cities of all 128 levels
  equal, cell for cell, those the game's own code builds from the same random
  numbers; ships flown at the walls of levels 30 and 86 got through 123 times
  in 1,380, each time over a false starcell; the hard bricks' counts; the 19
  darkcell levels. `pages-browser.js` drives the pages in Chromium.
- The ending on Discoveries is the game's own code from `end_prepare` on the
  site's C64.

## The Play tab

- `play.html` is a port of every routine, in `port/`; `port/src/core.js`
  gives its conventions. `port/scripts/build-play.js` makes the page.
- **In step with the game** (`port/test/lockstep.js`, 24 December 2026).
  51 sessions of 4,000 to 9,000 frames, 84 million comparisons, from the cold
  start: the title,
  one player and two, the four starts, the pause menu, Off-Duty mode,
  levels of every type, starmaps, bonus rounds, names, the ending, Q on
  every screen that looks for it. RAM (but the stack and two bytes a
  routine saves a register in, `$32BC` and `$2C35`), colour RAM and the
  registers written to the video chip and the SID were the same at every
  checkpoint, a stop before each routine of the main loop.
- Of the listing's 8,128 instructions, 50 never ran in those sessions, 13 of
  them zero page read as code. The rest are short branches: a slide and a
  pitch effect that no sound uses, a hit at the map's edge, and the like.
  `port/test/routines.js` runs 15 routines on 2,000 random
  states each, with the same result as the game's code.
- **The pace** is each routine's own cycles (`port/cost.json`). On 14 levels
  the page moved the world the same number of steps as the C64 in ten
  seconds, on every one (`test_play.js`).
- **The picture**, compared with the kit's C64 frame by frame where both
  stood at the same moment: 463 of 553 frames of the title, 406 of 730 of
  play and 311 of 446 of the ending were the same in every pixel. Those
  that differ in play are the ship's top layer and the shield gauge blinking
  a frame apart, and the pattern's colours.

## Live tests

- The rebuilt frame (`work/frame-city.json`, level 1 a few seconds in):
  104,424 of 104,448 pixels match the emulator's picture; the 24 that
  differ are in the lower panel, lines 261-263 (`kit/c64/frame.py compare`).

- Booted from the disk through the menu, and from the game file put
  straight into memory; both reach the title (*live*, 3 December 2026).
- The end sequence, started by setting the program counter to `$125B`
  from a play snapshot, shows WELL DONE THE HUNTER! / THE DARK SIDE WILL
  AWAIT / ..UNTIL WE MEET AGAIN ! and fire returns to the title (*live*).
  Its sprites need `end_prepare` first, which that start skipped.
- Random play with fire: the ship shoots twin bolts, the status digit
  counts 8 down to 0, and the game ends after the lives run out and goes
  back to the title's pattern (*live*).

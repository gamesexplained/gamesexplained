# Citadel — verified technical facts

Current truth for this game. Every fact names the routine or table it
comes from. Unless marked *live* or *simulator*, a fact comes from
reading the code in `work/entry.vsf` (`orientation.md`).

## Build

One load, entered at `$1000`. No version or build string was found in
the game; the disk's unpacker is signed "2075 TRILOGIC V3.2".

## Memory layout

| Thing | Where |
|---|---|
| Variables, sorting page, small tables | `$0000`-`$0FFF` |
| Sound effects | `$0400`-`$05FF`, driver `$0642`-`$08C7` |
| Engine | `$1000`-`$3AD2` |
| Row and column tables | `$3C00`-`$3FFF` |
| Sprites, 192 | `$4000`-`$6FFF` |
| Two screens | `$7000`, `$7400`; the panel is rows 0 and 1 |
| Character set | `$7800`-`$7FFF` |
| The level's map, 128 columns of 64 | `$8000`-`$9FFF`, built by `build_level` |
| Drawing, multiplexer, title | `$A000`-`$B459` |
| Drones' page text, city characters, lids | `$B4DE`-`$BFFF` |
| Music driver and tunes | `$C000`-`$CE2E` |
| Title picture | `$D000`-`$DFFF`, under the I/O chips |
| Blocks, tiles, headers, maps, traps | `$E000`-`$FB7C` |

Three alphabets: the title's (`$81` = A, `$A0` = 0, `$80` = space, `$9B`
full stop, `$9E` dash), the intro screen's (`$61` = A, `$22` = space) and
the panel's (`$00` = 0).

## Timing

- PAL, one raster interrupt chain a frame. `frame_phase` counts four
  frames; `run_guards`, `fire_or_launch`, `animate_beams` and the stick's
  reading run once in four frames (*live*: 100 times in 400 frames).
- The Monitor crosses a cell of 32 pixels in 16 frames, 2 pixels a frame.
- A round of four frames redraws the hidden screen by quarters, then
  `scroll_and_move` swaps the screens.
- The split under the panel uses two timer interrupts. `time_the_split`
  picks the delay from 64 entries, by fine scroll and sprites near the
  edge.

## Controls

Port 2. A direction moves; fire with a direction shoots and does not
move; two presses with the stick centred, within 16 frames, start the
probe. SPACE fixes the captured robot, RUN/STOP pauses, Q quits while
paused. On the title: F1 normal traps, F3 random traps, F5 drones, F7
start, SPACE next page, RETURN ends a name.

## Graphics

- Multicolour characters. A map cell is 4 by 4 characters, a block 4 by 4
  cells, a level 8 by 4 blocks: 32 bytes a level, 16 levels.
- Sixteen objects on sprites 2 to 7, sorted by `sort_sprites` on the
  processor's stack. Sprite 0 is the Monitor, 1 the lid or the probe.
- The Monitor's shots are characters `$FC`-`$FF` written into the screen.
- `draw_dome_icon` writes into the Monitor's own sprite pictures.

## Mechanics

- Energy is 0 to 16. A touch costs 4 (`check_rammed`); below 4 the
  Monitor is destroyed. Four Monitors in all (*simulator*).
- `fire_or_launch`: at most four guards and two enemy shots. A guard or
  gun fires only within three cells each way, only along its lines, and
  only while the Monitor moves or the stick is pushed, and not while the
  probe is out. Levels 12 and 13 leave out the last two conditions
  (*simulator*, 3,000 frames on each of 13 levels: 0 shots standing still
  and 0 with the probe out on the 11 outside the seventh city, 0 to 107
  moving; on level 13, 29, 29, and 76).
- The homing shot (`steer_homers`, `aim_homer`) flies straight at speed 2
  for 40 frames, is aimed once, at speed 1 along the longer distance only,
  and ends after 64 frames; with equal distances it stands still
  (*simulator*: shots followed frame by frame with the Monitor moved).
- Guards come to within three cells, Watchers to within one, Assassins
  all the way. `choose_step` treats characters from `$80` as walls, so
  the forcefields, `$7C`-`$7F`, are open to guards (*simulator*: on five
  levels an Assassin with a lit forcefield before it walked in and was
  destroyed, and the score did not change).
- Forcefields are lit on alternate rounds (`animate_beams`), and on
  levels 6 and 7 they also rest for 20 rounds in 40. Those two levels hold
  no switch at all; all sixteen of their doorways name trap 0, which is
  a floor gun on one side and an energy pod on the other.
- On levels 14 and 15 `check_traps` opens a hatch or gun only for 50
  frames after the Monitor is within one cell of a shut pod or switch
  (*live*).
- A hatch holds 6 guards, the Watcher's 12. When it is empty, from the
  second city on or with random traps, it sends a Destroyer if the
  clock's seconds end in 7. The time-of-day clock runs because the disk's
  unpackers write into its registers; the game never writes them (*live*:
  13 Destroyers in 491 tries with the clock running, 0 in 966 with it
  stopped). The clock is set for 60 Hz, so on a PAL machine its second
  lasts 1.2 seconds.
- With random traps `load_traps` starts at the clock's tenths of a second
  in two tables of sixteen. The tenths run 0 to 9, so a level has ten
  arrangements, all different on all sixteen levels. Hatches and floor guns
  are dealt from one list, `random_hatches`; pods from `random_pods`, half
  of it energy. The Void city has no floor gun in the normal game and 7 to
  11 a side when dealt.
- What leaves a level with the Monitor (*simulator*): a captured guard
  within one cell, by lift only; the weapon, by lift or shaft; energy is
  full after a shaft. A captured floor gun always stays. A new Monitor has
  the basic weapon and full energy.
- Capturing a second robot frees the first (`use_probe`). The probe turns
  a switch's forcefields off and on again.
- Weapons (*simulator*): basic, a shot every 8 frames; rapid, 144 shots,
  every 4; two-way, 176, every 4 or 5, one in four backwards; three-way,
  240, every 4, a fan; burst, 240, four on four frames and then a gap
  until they land.
- A finished city scores 1,000 and the eighth 10,000 in all; an opened
  trap 100.

## The game's own slips

- Entering a high score: `enter_name` calls `store_high_score` before the
  name is spelled and again after RETURN. In between `draw_high_scores` has
  used `score_low` (`$66`) as the high byte of `text_pointer`, so the stored
  score ends in 76 (first and second place) or 77 (third and fourth)
  (*simulator*: 123450, 083450, 063450, and 033450 entered, stored as
  123476, 083476, 063477, and 033477). Every award is a
  multiple of 25, so the stored score is 1 to 77 points too high. Tune 1 ends after 6,374 frames, and
  a name with no RETURN by then is lost: the table keeps eight dots (*simulator*).
- `check_background` shifts `lid_x_high` by one bit, and the bit in use is
  the second, so a lid past sprite position 255 is looked for 256 pixels too
  far left. `remove_offscreen` compares `monitor_y` where the lid's height was
  meant, so a lid that leaves at the top or bottom is not put away early.

## Data tables

`type_energy_cost`, `capture_armour`, `type_points_low` and
`type_points_high`, `type_speed`, `type_hits`, `type_alert_distance`,
`type_launches`, `shot_directions`: one entry for each type. Level
headers at `$EC00`, doorways at `$ED00`-`$EFFF`, traps at `$F400`-`$FB7C`.

## Sound

- Music: four tunes, 73 pattern slots (2 empty), 16 instruments, one call
  a frame. The loader plays a fifth tune with an earlier copy of the
  driver at `$B000`.
- Effects: 32 of 16 bytes, three voices. Each city replaces effects 30
  and 31 with its own hum from `city_hums`.
- Voice 3's oscillator (`$D41B`) roughens effects whose twist asks for it.

## The listing's error rate

A sample of 60 of the listing's 1,083 comments (seed 2212), checked by a
separate agent on `claude-opus-5-6`, found 7 wrong, 11.7 % (95 % interval
5.8 % to 22.2 %), which is over the kit's mark of 2 in 60. Each was wrong
in a detail: a sprite named that is not moved, table indexes, a second
value held by a variable, what a zero sign byte means, a colour that
changes, and a column that is 8 pixels in. All 7 were corrected. An audit
is recommended.

The port showed two more wrong, on `change_level` and `enter_level`, which
said that a level always begins in `enter_level`. After a lift or a shaft it
begins at `$3280`, so the Monitor keeps its weapon. Both are corrected.

## Tests beside the pages

`test_pages.js` holds the pages' ports to the game's own routines: maps
(131,072 characters), who fires (11,616 cases), the homing turn (2,176),
random deals (6,390 traps), switches, the sort (2,000), weapons (16,000
frames), walks into forcefields (1,252 frames) and the dome (900).
`test_music.js` compares 45,382 frames of sound. `pages-browser.js` works
the controls in Chromium.

## The Play tab

The page runs the whole game rewritten in JavaScript (`port/src/`), started
at `$1000` on the listing's memory. It was checked against the game's own
code on the kit's C64 (`kit/c64/machine.js`, with the video chip's cycles,
the timers, and the time-of-day clock).

- In lockstep (`port/test/lockstep.js`), at up to some 250 checkpoints a
  frame: RAM but the stack, colour RAM, and the registers written to the
  video chip, the SID, and CIA 1. In 21 sessions of 10,000 frames, with
  41,047,162 comparisons, and one of 24,000 on the title, nothing differed.
  They cover the title's pages and keys, play, the probe on everything that it
  can use, lifts with a captured robot along, every city, the deeper levels,
  traps with random contents, empty hatches, every weapon, pauses, Q, and names.
- The frame's work is done in an interrupt, which can come in the middle of a
  step of the main loop. In the sessions above it waits for the step's end,
  which is where the page runs it. With the interrupts where they fall
  (`REAL=1`), 10 sessions of 5,000 frames matched too. An eleventh (`robot`,
  seed 2) differed in one step at frame 2,988: the Monitor moved while
  `check_monitor` was working out its box.
- The routines alone (`port/test/routines.js`): 34, on 3,000 states each.
- Between them the tests run 7,443 of the game's 7,455 instructions. The
  others are three returns that the game never reaches, the Monitors' figure
  held at 9 as a life begins, two ways out of a loop, and a track entry that
  starts a tune over, which the tunes do not use.
- The page's picture against the C64's, from nine moments of play with the
  same stick: 865 of 882 frames the same in every pixel, lines 62 and 71 left
  out. There the timer splits the panel off, and on the C64 the cut comes 0 to
  8 cycles after it is due. Those of the 17 that were looked at had one sprite a
  frame early or late.
- The pace: the frame's work done 909 times on the page and 906 on the C64 in
  the same frames, and the title's pages apart for 3 frames of 2,600.

## Live tests

- Counts over 400 frames of the rounds' routines.
- Guards' fire with the Monitor still, moving, and with the probe out,
  on 13 levels in the simulator and four in the emulator.
- The eighth city's traps, still for 800 frames and then walking.
- Destroyers with the clock running and stopped.
- Every write to the clock's registers from a cold boot.
- The probe on a switch, a Diagun, an Aggressor, a Stunner and a Blocker:
  costs 0, 2, 4, 3 and 4, and the panel's figure for armour 7, 13, 11 and
  15 reads 3, 6, 5 and 7.
- The exit of the eighth city: the message, 10,000 points, the first city
  again in its other colours.

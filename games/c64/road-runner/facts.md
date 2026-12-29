# Road Runner — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Mindscape's US disk of 1988. The title credits Sean Townsend
  (programming), Martin Calvert (graphics) and Fred Gray (sound), "BY
  CANVAS FOR MINDSCAPE INC", and Warner Bros and Tengen for the licence
  (`text_programming`, `text_by_canvas`, `text_trademark`).
- No version number or date was found in the image.

## Memory layout

| Thing | Where |
|---|---|
| Variables | zero page, `$8003`-`$80A4` |
| Map of the landscape, 24 rows of 512 characters | `$0A00`-`$39FF` |
| Machine track, object track of the level | `$3A07`, `$3C0F` |
| Two screens | `$4000`, `$4400` |
| Characters of the landscape (letters on text screens) | `$4800`-`$4FFF` |
| 192 sprites, pointers `$40`-`$FF` | `$5000`-`$7FFF` |
| Program | `$8000`-`$CF9E` |
| The letters, while a landscape is shown | `$E000`-`$E7FF` |
| Music driver, tunes, effects | `$EC00`-`$FEB0` |

`$01` ends in `%01` in play (`init_machine`): RAM everywhere with the
chips visible. The KERNAL comes back only for `load_file`. The video chip
uses the second bank, `$4000`-`$7FFF`.

## Files and levels

`load_level` loads three files, each named by one letter: a character set
(`@` to `C`), a map (`D` to `G`) and a level (`H` to `W`). The level
number's low two bits choose the first two, so there are four landscapes
and 16 levels. The road runs from map column 471 (`reset_level`) to 0.

The machine track has a byte for each column: kind in the low four bits,
height `$6C` + 8 × the high four. The object track has a byte for each
column: kind in the low three bits, row in the high five
(`scan_machine_track`, `place_objects`).

| Level | Seed | Mines | Glasses | Paint | Pellets | Machines and traps |
|---|---|---|---|---|---|---|
| 1 | 20 | | | | | 3 vehicles |
| 2 | 35 | | | | | 7 boulders, pogo, rocket |
| 3 | 14 | | | | | 3 cannons |
| 4 | 21 | | | | | helicopter |
| 5 | 35 | 17 | 2 | | | 13 vehicles |
| 6 | 47 | 27 | 2 | | | 12 boulders, pogo, rocket |
| 7 | 35 | 16 | 1 | | | 3 cannons |
| 8 | 47 | 16 | 6 | | | helicopter |
| 9 | 68 | 57 | 5 | 1 | | 16 vehicles |
| 10 | 65 | 58 | 6 | 1 | | 27 boulders, pogo, rocket |
| 11 | 66 | 49 | | | | 3 cannons |
| 12 | 69 | 55 | 4 | | | helicopter |
| 13 | 53 | 107 | 3 | | 17 | 16 vehicles |
| 14 | 82 | 86 | 5 | | 5 | 55 boulders, pogo, rocket |
| 15 | 111 | 66 | | | 11 | 3 cannons |
| 16 | 103 | 62 | 3 | | | helicopter |

## Timing

- Six raster handlers a frame in a chain: `raster_top` (line 50),
  `raster_window` (58), `raster_sprites` (103), `raster_ground` and
  `raster_road` (from `landscape_splits`), `raster_bottom` (40).
  `raster_road` scrolls and plays the music.
- The main loop waits for one of three events a frame and makes two
  passes a frame on level 1 (*live*: 399 passes in 200 frames), about 100
  a second on PAL. A jump is 35 passes, a third of a second.

## Controls

Joystick in port 2 (`read_stick`). Fire jumps, once for each press
(`start_jump`). While `jump_timer` runs the stick is not read.

## Graphics

Multicolour characters. The scroll has four steps of two pixels and draws
the hidden screen in the two steps between (`scroll_left_steps`,
`scroll_right_steps`). The eight sprites are used twice a frame: first as
the window at the top (`raster_window`), then as the characters
(`raster_sprites`, from the table at `spr0_x`).

## Mechanics

- Points: 10 every 64 passes (`main_loop`); seed 100 × the streak, 1 to 9
  (`score_seed`); lemonade 1,000 (`drink_lemonade`); a taunt 2,000
  (`check_taunt`); Wile run over 200 to 900 (`flatten_wile`), on a mine
  200 to 900; end of a rocket, pogo or helicopter ride 1,000 to 8,000.
- Extra life when a sum ends at the ten-thousands digit and leaves 3, 6 or
  9 there (`add_score`): 30,000, 60,000, 90,000, 130,000 and so on.
- Hunger: five dishes (`dishes_left`). One empties for each heap that
  is 20 columns beyond the picture's right edge, or as many as the road can
  still go back (`check_passed_objects`), and after 1,024 passes without
  eating. Below 0 the Road Runner starves (`runner_starves`).
- Summary: 10,000 for no heap missed, 500 for each time Wile was
  destroyed, 500 for each mine hopped, 10,000 for no glass missed
  (`end_of_level`, *live*).
- A lost life moves the road back up to 10 columns and gives Wile his
  rocket, pogo stick or helicopter again, not the skateboard (`lose_life`).
  On the maze landscape a life lost right of column 383 starts the level
  again, and one lost at columns 208 to 335 gives him a pogo stick (*live*
  at columns 400, 360 and 300, with the column poked).
- The taunt: 60 passes in reach, standing or running left. Up, down and
  right set the count to 0 (`runner_runs`); giving the points does not, so
  2,000 more follow every 152 passes (*live*, 76 frames apart).
- Fire does not jump while the stick is straight up or down: `runner_runs`
  ends the jump on its first pass (*live*, stick only). While he is
  invisible the count runs at half speed and a jump lasts 70 passes.
- The rocket comes back in the lane below the Road Runner's, a lane being 24
  lines from Y `$80`. The third time running that the lane is the same as
  the time before, it takes his exact height (`choose_rocket_lane`).
  `rocket_lane_way` is `$FF` from the file and only ever set to 1, so the
  lane above is never taken.
- From the helicopter Wile catches only a Road Runner who is burnt, starved
  or drinking (`wile_in_helicopter`, *live*). On foot, with a rocket, pogo
  stick or helicopter on the picture, he catches nobody (`wile_on_foot`).
- A vehicle or boulder that flattens Wile sets a burnt or dazed Road Runner
  back to normal (`flatten_wile`).
- Speeds: the Road Runner a pixel a pass; Wile up to 3 pixels every fourth
  pass on foot, every second on the skateboard, which he gets after 20
  scroll steps at the edge of the picture (`pinned_steps`).
- The shortcut: `check_shortcut` looks for map columns 463 to 466 above Y
  `$82` on level 1 when `shortcut_level` is not 0. `game_over` stores the
  level reached; `finish_game` clears it. *Live* with the stick alone
  after `shortcut_level` was set: left for 69 frames, then up.
- Rubble on the canyon landscape: he moves on the passes where
  `frame_random` is `$C8` or more, 56 values in 256 (`move_runner`).

## Text

Two alphabets. Small letters: message code less `$40`, in the characters
from `$20`; `{` is a space and `[` a full stop. Big letters: four
characters each, through `big_letter_chars`; `@` is a space. `$FF` ends a
message.

## Data tables

Runner states `runner_handlers`, Wile's `wile_handlers` and
`wile_special_handlers`, machine starters `machine_starters`.

## Unused in the game

- `wile_has_idea` (state 6), `wile_falling` (state `$84`),
  `wile_falls_unused`: complete, and no instruction sets the states
  (every store to `wile_state` was listed). *Live* when poked.
- `demo_mode`: `title_wait_credits` sets it and no path starts a level
  with it set. *Live* when poked: the stick is ignored, no points, fire
  returns to the title.
- Machine kind 7, a cannon that fires left: no level's track holds it
  (all 16 were searched). *Live* when poked into level 1.
- Sound effects 2, 15 to 21, 25, and 27 to 31 (14 in all) of `sound_effects`: no
  store to `sound_effect` names them (all 31 were listed) and no used
  effect leads to them.
- Sprites `$46`, `$88`, `$BA`-`$BD`, `$C0`, `$C1`, `$C4`-`$C7`, `$FA`,
  `$FE`, `$FF`.

## Bugs

- `hit_by_vehicle` saves the Road Runner's state in
  `window_runner_pose`, which `raster_window` writes once a frame. A
  burnt Road Runner on a bumper is black for two frames at most and then in
  colour, and the window shows picture 1, which is screen memory, for as
  long (*live*, with the stick alone from the start of level 13).
  `runner_blown_up` has swapped the two colours for the burnt pictures,
  black on black, so he is orange with blue legs.
- `place_objects` counts Y up for the second character of a pot of paint and
  does not put it back, so it passes over the next column. On level 10 the
  object track has a mine at column 156, behind the paint at 155, and the map
  never gets it (*live*: the map of the running level holds `$1E $1F` there
  and no `$2E $2F`). Level 9, the other level with paint, has an empty column
  there.
- "THAT'S ALL FOLKS": the apostrophe's code `$27` reads
  `big_letter_chars` + `$E7`, byte `$09` of the instruction at `$84A8`
  (*live*).
- RUNLOADER is loaded at `$6000`-`$6035`, over sprite `$80`
  (`overwritten_shrug`). Memory before that load holds the picture
  (*live*).

## Leads

- `check_taunt` subtracts the two low bytes and takes the size of an
  eight-bit difference, so a gap of 232 pixels or more also passes its
  test for 25. A Wile on foot at the left edge and a Road Runner at X
  `$F7` would qualify for 60 passes only while the road also scrolls
  right. Found by the test of the chase on How it works; not reached by
  input in the runs tried.

## Sound

Three voices at one call a frame (`play_music`). Tunes use voices 1 and
2, effects voice 3 (`sound_effect`). 32 tune numbers; some are sections
of one piece (`tune_routines`).

## Registers

| Register | Use | Routine |
|---|---|---|
| `$D000`-`$D010`, `$D015`, `$D017`, `$D01C`, `$D01D`, `$D025`-`$D02E` | sprites, set twice a frame | `raster_window`, `raster_sprites` |
| `$D011` | picture on or off; raster bit 8 kept 0 | `screen_off`, every handler |
| `$D012`, `$D019`, `$D01A` | the chain of raster interrupts | every handler |
| `$D016`, `$D018` | fine scroll, screen shown | `raster_bottom`, `raster_top`, `raster_window` |
| `$D020`-`$D023` | border and backgrounds | `init_machine`, the handlers |
| `$D400`-`$D418` | sound | `play_music` |
| `$DC00` | joystick | `read_stick`, `read_stick_only` |
| `$DC04`-`$DC0F` | timers, for loading | `save_timers`, `kernal_timers`, `restore_timers` |
| `$DD00` | video bank | `init_machine` |

The sprite collision registers `$D01E` and `$D01F` are never read: every
hit is worked out from positions.

## The listing's error rate

Sample of 24 December 2026, seed 1988: 60 of the 1,050 comments, checked by
claude-opus-5-6, which wrote none of them. 7 had a wrong detail and none was
wrong about its subject: the order of two pictures in a turn, legs taken for
the end of a spring, a spring he was said to bounce on, a bit that also marks
a boulder still waiting, two high bytes named after their own labels, and a
glass said to be lifted. All seven were corrected, with the other comments
that made the same mistakes. The review of the pages then found seven more: on the heaps left behind, the
road's way back, the cannonball, the lost life, the helicopter, and two on the
rocket's lane. They are corrected too. The share of all comments wrong before
those corrections is between 5.8 and 22.2 per cent (95 % interval), so the listing
is worth an audit.

## Ports

- `test_chase.js` holds the chase on How it works to the game's own code:
  60,000 steps of the chase, 60,000 positions for the catch and for the
  taunt, 80,000 passes of the taunt with a moving stick, and 20,000 returns
  of the rocket.
- `test_music.js` holds the music player to the game's own driver: 39,759
  frames of the tunes and effects, every write to the sound chip.
- `test_levels.js` holds the objects on Levels to `place_objects`, run on the
  data of all 16 levels: 1,559 objects.

## Live tests

VICE v4.0.0, from the snapshots in `orientation.md`:

- With the stick alone: the short cut (with `shortcut_level` set first), the
  bumper bug on level 13, the taunt's 2,000 points.
- By poke: the scene with the idea, the fall, demo mode, the left-facing
  cannon, the ending, the summary's bonuses.
- All 16 levels started and run in motion, each with its machines.

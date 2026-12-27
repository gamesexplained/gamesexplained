# B.C.'s Quest for Tires — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

No version number. The credits (`text_credits`) read "Programmed by CHUCK
BENTON, Copyright 1983, Sierra On-Line Inc."

The program is a 16 KB block, `$6000`-`$9FFF`, with a cartridge header at
`$8000`, and a 1 KB block in front of it, `$5C00`-`$5FFF`, that holds
only the hero list's disk code. FRGCB says the cartridge release has no
hero list.

## Memory layout

| Thing | Where |
|---|---|
| Hero list code | `$5C00`-`$5FFF` |
| Program and data | `$6000`-`$9FFF` |
| Variables | `$4002`-`$407C`, cleared by `start_life`; `level` at `$4000` |
| Scores, wheels, players | `$1200`-`$1212` |
| Hero list | `$4300`-`$43FF` |
| Screen | `$0400` |
| Character sets | `$2800` sky, `$3000` playfield, the ROM's for the panel |
| Water map, gorge heights | `$3800`-`$3AE7`, built by `build_water_map` |
| Sprites | `$0800`-`$0FFF`, pointers `$20`-`$3F` |
| Saved games of two players | `$4800`-`$50FF` and `$5200`-`$5AFF` |
| Pointers | `$E0`-`$E9`; `$FB`-`$FF` for the disk |

## Timing

A pass of `main_loop` moves the ground one pixel. It waits by a counting
loop (`wait_a_pass`), and every eighth pass waits for the beam. *Live*,
PAL, on level ground, passes counted over 400 frames:

| Panel's speed | Delay | Passes (pixels) a second |
|---|---|---|
| 10 | 39 | 88 |
| 20 | 34 | 94 |
| 30 | 29 | 97 |
| 40 | 24 | 100 |
| 50 | 19 | 117 |
| 60 | 14 | 128 |
| 70 | 9 | 148 |
| 80 | 4 | 187 |

At a river, where nothing scrolls, 61 passes a second.

The panel shows 2 × (44 − delay) (`print_speed`). A scene is 256 counts
of `progress`, one every seven passes: 1,792 pixels.

## Controls

Joystick port 2 (`read_joystick`); a throttle step every eleventh pass
(`read_throttle`). The function keys are read from the KERNAL's `$C5`.

## Graphics

Twelve raster interrupts a frame, in this order: `split_sky` (line 0),
`sound_interrupt` ($10), `split_balloon` ($51), `split_mountains` ($69),
`split_mountain_foot` ($81), `split_ground` or `split_cave_wall` ($8A),
`split_rocks` ($91), `split_grass` ($C1), `split_water` ($C8),
`split_ground_end` ($D0), `split_above_panel` ($D9), `split_panel` ($E1).
One of the pair at $8A runs. Twelve were counted in a frame of the meadow
in the kit's model.

Clouds move 3 pixels and mountains 2 for every 7 of the ground.

Sprites: 0 head, 1 body, 2 legs and wheel, 3 the loose wheel, 4 the stars
or the bird's wings, 5 the bird, 7 the boulder or the heart. Sprite 6 is
not used.

## Mechanics

- **Jump and duck.** `action_timer` starts at 32 and counts on the passes
  whose `progress` is odd, seven of every fourteen, until it reaches 8;
  eight more passes must go by before the next one. A jump lasts 46 to 53
  passes, by where in the fourteen it starts (all fourteen run through
  the port, `Ride`). An obstacle stays under him for 34, so he can leave
  the ground up to 12 passes early at worst and 19 at best. Obstacles on
  open ground are never closer than 8 columns, 64 passes, and a jump and
  its rest take 61 at most: a search over every choice of jumps in the
  port gets through rocks 8 columns apart for as long as they last, and
  7, and fails at 6.
- **What hits.** A ground obstacle is under Thor for 34 passes and only a
  jump is safe (`check_ground_obstacles`); an overhead one for 24, and
  only a duck is (`check_overhead`). The test uses positions, never the
  pictures. The boulder uses the video chip's sprite collision.
- **Obstacles** (`roll_obstacle`). `obstacle_pressure` grows by 1 a
  column on level ground and in the forest, by 5 for each hill step going
  up and each cave pattern, by 10 going down. Below the floor (12, 10, 8,
  8 by level) there is none; from the ceiling (40, 32, 24, 24) there is
  one for certain; between them there is one when twice the pressure is
  at least a byte from `$D41B`. The byte's bit 3 picks the kind.
- **The random byte.** `$D41B` reads voice 3's oscillator. Voice 3's
  frequency is written only by sound effects. *Live*: until the first
  effect that writes it (a jump or a duck) the frequency is 0, `$D41B`
  read 0 on 80 frames of 80, and in the kit's model the first obstacles
  come exactly 12 columns apart and are all rocks. The crash's sound ends
  by writing 0 to voice 3's high byte, so after a crash the byte stops at
  whatever it had reached (in the model 186, 198, and 126 after three
  crashes, the same on every read) until the next jump or duck.
- **Rivers** (`stand_on_turtle`, `move_turtles`). Turtles repeat every
  152, 176, 160 and 168 passes from a start fixed by level. A turtle is
  under water from count 112. The Fat Broad and the dinosaur take turns
  of 128 passes, dangerous first. Everything restarts the same way at
  each arrival. Quickest crossings, in passes, for levels 1 to 4: first
  river 136, 166, 169, 143; second river 193, 136, 174, 136. Each was
  played through in the game's own code by `test_pages.js`.
- **Gorge** (`leap_gorge`). At the edge he must be jumping with a delay
  no more than the level's base: speed 40, 50, 60, 70 for levels 1 to 4.
- **The bird** (`update_bird`, `bound_bird`). It starts at X 0 with speed
  1, held back until `progress` is `$40`, flies right and stops at the
  level's right-hand limit. Five steps of the throttle up make its speed
  one less, six down one more, between -2 and 2 and never 0. If he
  arrives on the hilltop with a delay under 8 (speed 74), it starts with
  speed 0 and stays at X 0. A jump catches it from 24 to 47 pixels left
  of it; Thor's X goes to 239 at most, so the resting places of levels 3
  and 4 (320 and 336) are out of reach. Held to the game over 20,148
  passes by `test_pages.js`.
- **Boulders.** On the climb one at a time, 2 pixels a pass
  (`roll_boulder`); a byte from `$D41B` of 128 or more sends none, so a
  byte stopped there by a crash sends none until the next jump. In the
  valley one at a time falls at a random place and becomes a rock in the
  ground (`move_boulder`).
- **After a loss.** Uphill: the second hill step. Lava: the hilltop.
  Gorge: the downhill. Elsewhere: the start of the same scene. So a crash
  in the first half of the climb moves him on: in the model, ridden with
  the stick at rest from the start of step 4, he crashed after 611 of its
  1,792 pixels and started again at step 5.
- **Score.** `score_obstacle`: 10, or 15 for a boulder and for
  everything in the valley, times 1, 2, 3 or 4 from speeds 10, 30, 50, 70.
  River 200, bird 200, gorge 8 × 25. Score is six BCD digits, of which
  the player's line shows five (`print_scores`), so 100,000 reads 00000
  there.
- **Wheels.** Five, one taken at the start; the panel shows those left
  over. A rescue gives one more.
- **Levels.** 1 to 4. After level 4 the game stays on level 4.

## Data tables

| Level | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Slowest speed on open ground | 10 | 20 | 30 | 40 |
| Slowest in the forest and cave; needed for the gorge | 40 | 50 | 60 | 70 |
| Pressure floor / ceiling | 12 / 40 | 10 / 32 | 8 / 24 | 8 / 24 |
| Bird's range (sprite X) | 168-176 | 96-264 | 48-320 | 1-336 |

## Sound

`sound_interrupt`, once a frame. No music during play: ten effects by
number in `sound_request` and one 32-note tune at the ending. Requests:
1 rumble, 3 jump, 5 duck, 9 splash, 11 crash, 13 hop, 15 club, 17 jingle,
19 tune. A fall (7) has no effect of its own there; `draw_falling` writes
voice 1 itself, the pitch following the heights of Thor and his wheel.
Voice 3 is cut from the output and serves as sync source for the jump and
the duck, and as the random number generator.

## Register census

57 chip registers named by 252 instructions. `$D400`-`$D418`: voice 1
does nearly everything; voice 2 only the crash's noise; voice 3 only its
frequency, with its gate off. `$D41B` is read by `roll_obstacle`,
`release_boulder` and `drop_boulder`. `$D01F` is never read, `$D01E` by
`check_boulder` and to clear it. `$DC0E` is written once, to stop the
timer. No access to CIA 2.

## The listing's error rate

A sample of 60 of the 447 comments (seed 1983), checked by a separate
agent on claude-opus-5-6, found 21 with a wrong detail and none wrong in
its main claim: 35 %, with a 95 % interval of 24 % to 48 %. The mistakes
were counts out by one, a cycle told in the wrong order (the Fat Broad's
club comes down first), glyphs credited to the neighbouring character
set, and variables described from one scene. All 21 were corrected, with
15 more comments that said the same things. The rest of the listing has
not had an audit, and one is recommended.

## Leads

- `save_game` leaves its pointer in `$E0`-`$E1` at `$DC00`. The hill's
  column code draws through the same pointer, so after a crash on the
  hill it writes its first glyphs into CIA 1's ports. *Live*: `$E0` read
  `$DC00` after a crash; the hill's edge is set right within four
  columns, while the screen is still dark, so a player sees no sign.

- `read_hero_sector` sends the wrong command when it has to try again.
  `$FF` picks the command's digit through X, but the loop goes round
  below the load of X, and the KERNAL leaves X at 8, which picks the byte
  `$22`. *Live*, with the first attempt sent round again by setting the
  program counter: the digit was `$22`, the drive answered `00`, and the
  disk image had been written to. So a read error on the hero list at
  start-up makes the game write to that sector. Not seen without the
  forced second attempt.
- On level 4 a bird at X 1 flying left at speed 2 would pass the
  left-hand limit, 1, and go on (`bound_bird`). Not met in play.

- The sound interrupt never clears the processor's decimal flag. When it
  lands while the main loop is adding in decimal (`print_speed`,
  `add_points`), the sums for that frame's pitch come out in decimal too:
  in the kit's model one frame of a hop wrote `$26` for `$32`.
  `test_music.js` clears the flag to compare the rest. Not looked for by
  ear.

## Live tests

- Speeds: checkpoint counts on `main_loop` against `split_sky`, 400
  frames at each of eight delays (table above).
- `$D41B` before the first jump: 80 reads, all 0.
- `POKE 40464,0`, `POKE 39009,96`, F7, RESTORE and a soft reset: each as
  the text says; after the reset the title and the attract screen came up
  as from the disk.
- Hero list: with a writable image the list went to track 34 sector 15
  and the game went on. With the drive's image read-only, the game was
  still sending the write 1,500 frames after the third initial.
- The whole journey: every scene run and photographed in the emulator.
  In the kit's model (`kit/c64/machine.js`), played by joystick input
  with spare wheels, levels 1 and 2 ran from the meadow to Cute Chick and
  on to the next level, and `roll_obstacle` never met Y = `$AA` in 1,903
  calls.
- The gorge paid 200 points, 1605 to 1805, in the model.

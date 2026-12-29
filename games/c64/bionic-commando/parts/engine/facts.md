# Bionic Commando: the engine — verified technical facts

Current truth for the engine part, with stages 1 and 2 in memory. Every
fact names the routine or table it comes from. Unless marked *live*, a
fact comes from reading the code in `work/entry.vsf` (hand-over at
`$0500`) or `work/play-level1.vsf`.

## Build

- The hand-over is `game_start` at `$0500`, entered once `P` has put
  memory back. It sets the processor port to `$35`, copies 47 start
  values into the VIC (`vic_start_values`), and later reuses its own
  bytes `$0580`-`$05AF` as the multiplexer's sort tables.
- Stage files are loaded by name with the KERNAL (`load_stage_pair`,
  `load_file_under_rom`): the name is `"0"` plus twice the pair number
  `$81`, then that plus one, for the maps at `$7800` and the sprites at
  `$EC00`. Zero page is saved to `$CE00` around the load.

## Memory layout

| Thing | Where |
|---|---|
| Engine code and tables | `$0200`-`$7801` |
| Music driver | `$6600`-`$7098`; tunes 0-3 `$715C`-`$7801` |
| Stage file (maps, charsets, attributes, tunes 4-6) | `$7800`-`$BFFF` |
| Block buffer (next columns) | `$84D0`-`$88EF` |
| Blocks, 256 of 4×4 characters, a page per character | `$B000`-`$BFFF` |
| Screens (double buffer) | `$C000`, `$C400` |
| Play charset | `$C800` (200 characters from the stage, 56 for the arm and panel) |
| Panel charset | `$D000` (RAM under the I/O) |
| Sprite frames `$48`-`$AF` | `$D200`-`$EBFF` (with the game) |
| Sprite frames `$B0`-`$FE` | `$EC00`-`$FFBF` (from the stage file) |

## Timing

- The main loop `stage_frame_loop` runs once a frame, each pass one of
  eight steps (`frame_step`, `$0F`) from `frame_step_handlers`: the
  double-buffered screen is built over the eight steps, so the coarse
  scroll moves every fourth frame while the fine scroll moves two pixels
  a frame (`apply_scroll`), and every sprite moves the opposite way to
  stay with the map.
- The clock (`clock`, `$22`) starts at 200 and `tick_clock` counts it
  down one second every 50 frames; at zero `time_up` shows TIME OVER and
  takes a life.

## Controls

- Joystick in port 2. Fire with the stick up or diagonally up throws the
  arm (`player_fire_test`); fire alone shoots the weapon
  (`player_shoot`). Down crouches.
- The Commodore key pauses (GAME PAUSED flashes, `draw_pause_text`); Q
  during the pause quits to the title.

## Mechanics

- **The arm.** It is drawn into the screen as characters `$F2`-`$FF`,
  copies of the background characters it crosses merged with masks
  (`arm_masks`, `draw_arm_chars`), with a claw sprite at its tip
  (`arm_tip_sprite`). Hooked to a character whose attribute has bit 6
  set (`arm_hooked`), the commando swings through seven angles
  (`start_swing`, `swing_angle_tables`) and lets go with a speed taken
  from the swing (`swing_release`).
- **Enemies.** Fifteen slots (`$122F`-`$12EC`), each with a type whose
  handler is called every frame from `enemy_handlers` and whose start
  routine is in `spawn_handlers`. Each stage places enemies from start
  lists as the map scrolls (`spawn_from_lists`) and adds random ones
  (`random_spawn`, `spawn_routines`).
- **Weapons.** Four, picked up from crates dropped by parachute:
  `weapon_tables` gives each its bullet frame, colour, lifetime and
  most bullets in flight (2, 3, 1 and 1).
- **Scoring.** A shot enemy is worth 100 points (`add_100_points`), the
  stage end 5,000 plus 100 a second left (`stage_end_bonus`), and the
  ending adds 1,000,000 (`ending`, 100 steps of 10,000).
- **Lives.** `lives` (`$59`) falls in `lose_life`. A hit starts a
  knock-back (`player_knockback`, counters `$53` and `$54`), and the life
  is lost when `$54` reaches zero. An enemy or its bullet sets both to 8
  (`knock_player`), and so does a character with attribute `$10` underfoot
  (`$1C6B`), so those cost a life. A wall (attribute bit 5) sets `$53` to 7
  (`player_fall_start` at `$1C68`), so the knock-back ends with `$54` at 1
  and only pushes the commando back.
- **Restarts.** `start_stage_setup` runs the stage's own setup after every
  lost life. Stage 3's setup starts at map row `$46` the first time and at
  row `$8C`, the bottom, after that (`start_rows`).
- **Stage exits.** Stage 1: the map pointer reaching `$A543`; stage 2:
  `$972C` (`stage2_frame`); stage 4: the three guns destroyed
  (`stage4_frame`); stage 5: the missile's map block reaching `$D0`
  after six hits, and then its four guns destroyed (`stage5_frame`).

## Sound

- One driver (`play_tune`, `music_frame`) plays seven tunes from the
  table at `$7802`, three voices each, called from the raster interrupt
  (`irq_top`). Tunes 0-3 are the engine's (title, stage clear, game over,
  high score); tunes 4-6 come with each stage file.
- Commands `$80`-`$92` in the music data set pulse sweeps, repeats,
  pattern calls, filter, transposition, slides, hard attack and vibrato.

## The listing's error rate

See `game.json`, `accuracy`.

## Live tests

- *live*: all five stages reached through the game's own stage change at
  `$17C7` with `$58` and `$81` set; each loads and plays.

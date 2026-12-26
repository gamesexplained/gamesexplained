# Uridium — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Hewson's disk release, the protected original's GCR image (disk name
`gma240286`). One load: the main file, decoded with the protection's key
`$97`, is `$0900`-`$BEFF` of the hand-over snapshot byte for byte, and
nothing else is read from disk after it (`orientation.md`). No version
string or build number is stored; the title page reads
"© Graftgold Ltd. 1986." (`str_copyright`, `$3597`).

## Memory layout

| Thing | Where |
|---|---|
| Zero-page variables | `$0002`-`$00FF`, every one labelled |
| Generator port lists, players' saved state | `$0200`-`$026F` |
| Random byte table | `$0800`-`$08FF`, a copy of the sound driver's own bytes at `$1000`, stirred with noise (`stir_random`) |
| Code | `$0900`-`$3109`, the raster handlers `$3F00`-`$3FD6`, the library `$B000`-`$B35F` |
| Tables, strings, sound data | `$310A`-`$3E98` |
| Sprite shapes (video bank 1) | `$4000`-`$4FFF` transporter, bullets, mines, explosions; `$5000`-`$5BFF` the Manta's frames `$40`-`$6D`; `$5C00`-`$67FF` their shadows `$70`-`$9D`, built at every restart (`thicken_shapes`); `$6800`-`$6FFF` sixteen fighters and their mirror images |
| Screen | `$4800`, sprite pointers `$4BF8` |
| Status font | `$7000`-`$77FF`, double height: top halves `$00`-`$7F`, bottom halves `$80`-`$FF` |
| Playfield characters | `$7800`-`$7BFF` fixed (`$00`-`$7F`), `$7C00`-`$7FFF` the level's tile set (`$80`-`$FF`) |
| Map | `$8200`-`$A3FF`, 17 rows of 512 columns, row r at `$8200 + $200 × r`, built per level |
| Stars, shots, enemy sprites | `$A400`-`$A55F` |
| Fuel rod chamber screen | `$A600`-`$A9FF` |
| Level map lists | levels 7-8 `$AA00`, 10-14 `$B3D0`-`$BEFF`, 15 `$CE00`, 1-6 and 9 `$F000`-`$FFC1` |
| Waves and paths | `$C100` wave-list pointers, `$C120`/`$C190` path pointers, `$C200` 57 wave records, `$C590` wave lists, `$C648` 40 paths |
| Tile sets (under the I/O) | `$D200` chamber, `$D400`, `$D800`, `$DC00` the three Dreadnought sets |
| Level tables and pieces | `$E010`-`$E06F` per-level tables, `$E100`-`$EF54` 148 map pieces, names at `$E070` and `$EF55` |

The start-up (`game_start`, `$0900`) moves the loaded blocks into this
layout; `orientation.md` lists the moves, each compared byte for byte.

## Timing

- PAL, 50 frames a second. In play the raster interrupt is a chain of
  three handlers: `irq_playfield` at line 82, `irq_frame_start` at line
  97, `irq_bottom` at line 252 (*live*: recorded with `frame.py
  capture`, and each counted 199-200 times in 200 frames).
- The play loop (`play_loop`, `$0CF9`) starts its frame when
  `irq_frame_start` clears the frame flag `$2F`, and every pass fits in
  its frame: *live*, 550 passes in 550 frames of play on Zinc.
- Outside play `title_irq` fires twice a frame, at lines 128 and 0; the
  sound driver runs once a frame on every screen (*live*: 400
  interrupts and 200 calls of `sound_frame` in 200 frames of the title,
  200 in 200 frames of play).
- The music steps every fifth call of the sound driver (`music_tick`,
  `$F2`), ten steps a second.
- The play loop's eight rotating calls (`rotating_lo`/`rotating_hi`)
  run one each frame: `status_line`, `wave_control`, `print_score`,
  `pause_check` (twice), an RTS, `spawn_mine`, `port_colour`.
- The fuel rod chamber's countdown steps every 256 - `$AE` frames:
  112 frames at level 1 (`chamber_speeds`), 16 at the fastest.
- The chamber panel's colours: the three backgrounds fade in to white,
  light grey and dark grey (`$D021`-`$D023` = `$F1`, `$FF`, `$FB`;
  `chamber_fade`), and the wipe that clears the hull before it
  (`shift_rows_left`/`_right`) leaves every panel cell at colour `$F8`,
  so the fourth multicolour (colour RAM's low three bits) is `0`, black:
  the slot interiors. Traced by running the wipe and `fuel_rod_chamber`
  on the kit's 6502 and reading the backgrounds and colour RAM; shown on
  the Graphics tab.

## Controls

- Either joystick port drives the Manta: `read_stick` ANDs both ports
  unless the F3 option gives each player a port. `$16` vertical, `$17`
  horizontal, `$18` fire (0 when held).
- Up and down change the vertical velocity by one a frame, within -3 to
  +3 (`manta_vertical`, `manta_limits_table`).
- Left and right change the speed by fractions of a pixel a frame, within
  -8 to +8 (`manta_speed`, `manta_limits_table`).
- Fire fires two shots at once (`manta_fire`), one for each gun with a
  height in `$3373` and `$33A1` for the Manta's shape: edge-on shapes have
  one gun, and end-on shapes none; holding fire for seven
  frames, then up or down, rolls the Manta between level and edge-on
  (*live*: `$45` from `$01` to `$80` and frames `$41`, `$40`, `$4F`,
  `$4E`, `$4D`; the control run with fire alone stayed level).
- Below speed 2 the Manta half-loops: it climbs over the Dreadnought
  (height `$3D` from `$10` up to `$1E` and back), turns end-on and comes
  out facing the other way with a push of speed (*live*: frames `$60`-`$66`
  then `$51`-`$59`, `$45` from `$01` to `$05`, speed from -6 to +4).
- F1 one player, F2 two players sharing a stick, F3 two players with a
  stick each, F5/F6 music volume, F7/F8 colour or black and white, all on
  the title screens (*live*, `work/sess`); RUN/STOP pauses, fire or
  RUN/STOP resumes, CLR/HOME while paused abandons the game
  (`pause_check`; pause *live*).

## Graphics

- Hardware sprites: the Manta (sprite 6) and its shadow (sprite 7), the
  six enemy slots 0-5 (fighters, bullets, mines, explosions). The shadow
  is drawn from the Manta's frame + `$30` at an offset that grows with
  the height `$3D`.
- Software sprites: the Manta's shots are characters. `draw_bullets`
  copies the character a shot covers into the shot's own character and
  draws two pixel rows of shot over it (`$00`, `$AA`), alternating between
  two banks of six characters each frame (*live*: the operands `$2A7F` and
  `$2AA0` read `$80`/`$10` and 0/0 on alternate frames). A shot moves two
  columns a frame and its code goes into the map itself.
- Enemy bullets are sprites in free enemy slots, flying level at the
  fighter's speed plus the type's bullet speed for 160 frames
  (`enemy_fire`, `bullet_move`).
- Fighters, bullets, mines and explosions are multicolour sprites sharing
  `$D025` (the level's Manta multicolour) and `$D026` (white). Only
  `new_wave` sets an enemy sprite's colour (`sprite_put_all`, `$1BCD`);
  bullets, mines and explosions go through `sprite_put`, which writes
  only shape, place and enable, so they keep the colour the slot last
  had. A wave's shape is `$A0` or `$B0` plus its type, chosen once by the
  sign of the speed (`$1B49`), and never changes.
- Before each life `start_life` turns the Manta through `$40`-`$4F`, one
  shape a frame, until fire is pressed or the frame counter, started at
  `$BF`, wraps after 65 frames (`$0CB4`). `launch_sequence` opens the
  door (`$07` to `$0B`) a shape every three frames, moves the Manta out a
  pixel every two frames to X `$AA`, then slides the transporter left
  with a speed that grows by one every two frames. `manta_explodes` uses
  colours yellow, orange (`$D025`) and black (`$D026`), adds a sprite at
  a random offset of about 8 pixels from sprite 7 every three frames and steps
  every sprite a shape every three frames, 66 frames in play. The blank
  shapes `$13`, `$1E`, `$1F`, `$3B`-`$3F`, `$6E`, `$6F`, `$9E` and `$9F`
  are never shown (the Graphics tab's recorder, on all fifteen
  Dreadnoughts, in `test_ports.py`). Each of the Manta's 46 drawn frames,
  `$40`-`$6D`, is in at least one of the twelve manoeuvres at
  `manoeuvre_sequences` `$31E2`, and the four start tables `$3266`,
  `$327C`, `$3292` and `$32A4` point at all twelve (read from the bytes).
- Only enemy bullets (`bullet_move`) and homing mines (`mine_move`) test
  the Manta's box (`hits_manta` `$1FF0`); fighters never do, and the Manta
  can fly through them. `manta_lost` `$32` is set in play only by
  `manta_collide`, `bullet_move` and `mine_move`. On the game's own code
  (the kit's C64, ten games left to fly on, 26 December 2026) fighters came
  onto the Manta 30 times and it lived every time (`test_scenes.js`
  repeats it).
- The Dreadnought scrolls by whole characters (`draw_map` copies 17 rows
  of 39 characters every frame) and by pixel through `$D016` (`$2C`).
  The stars stay still because `draw_stars` rewrites the star characters'
  rows with a one-pixel mask chosen by the fine scroll (`star_masks`):
  each star character is solid in the dark space colour but for one hole
  where the white background shows, and the hole moves against the fine
  scroll. Stars are drawn only where their screen cell holds a space;
  under the hull their colour cell gets the map colour back.
- **Stars.** `make_stars` places 16 in screen rows 7-22, never in columns
  20-24 (marked as taken before the first); `draw_stars` draws `$8D` + 1
  of them: 16 on the giant message page, 10 in a game, 8 in the demo
  (*live*: `$8D` read 15, 9 and 7).
- Collisions are all in software. The game never reads the video chip's
  collision registers `$D01E`/`$D01F` (register census below): the Manta
  against the map characters under it (`manta_collide`), shots against
  the map (`draw_bullets`), enemies against the shots' characters under
  them (`fighter_move`) and against the Manta's box (`hits_manta`).

## Mechanics

- **The map.** Each level's list (`level_map_lo`/`hi`) gives piece
  numbers that fill columns 64-511 from the left, each piece's columns
  built from the bottom row up (`build_map`), then overlay records (row,
  column, piece) that add targets, ports and markings. Columns 0-63 are
  empty space.
- **The pieces.** One store of 148 pieces at `$E100` serves every level
  and the title message: `index_pieces` (`$2C66`) never reads the level,
  which chooses only its lists, its colours and its tile set. Pieces are
  1 to 15 columns wide and up to 17 rows high; piece 1 is one space.
  Pieces 31-80 and 87 are the giant message's letters and digits
  (`giant_letters`). Over the 15 levels and the default message, 129
  pieces are laid; the letters the message does not spell can appear
  once a new high score writes its initials into it, and no level's list
  and no letter names pieces 18 and 27 (the port's placement record,
  checked by `test_ports.py`).
- **The ships' lengths.** Zinc's hull ends at column 449. Level 15's ends
  at 284, and its list goes on to lay the words GOOD ZAPPING... TURKEY. in
  giant letters at columns 302-479, codes below `$80` only, so they are
  neither walls nor targets. The flight home from level 15 turns at the
  map's right end, column 505, and so passes over all of it twice
  (`test_scenes.js`).
- **The runways.** The landing character `$6F` is laid as a cluster of
  five (three in a column, then one two and one four columns on). Fourteen
  levels have one, from column 376 (level 14) to 430 (level 13), and at 200
  on level 15; level 8 has two, at column 404 on rows 2-4 and 12-14.
- **Crashing.** Map characters `$80`-`$8F` are walls: the Manta is
  destroyed when one is in the cells it tests (`collide_shapes`). A level
  frame tests three columns on its row and the cells above and below its
  middle; an edge-on frame only the three columns of its row, which is
  how the roll gets through a gap one character high; the end-on frames
  of a half-loop the middle column and the cells above and below it.
- **Targets.** Characters `$90`-`$9F` are targets. A shot that reaches
  one destroys the whole target, every character becoming its wreck
  (code - `$20`), and scores by its size: 1 character 10, 2 × 2 25,
  3 × 3 100 (`feature_score`, `score_hi`/`score_lo`). These are the
  manual's small and large surface features and enemy ships on the
  runway.
- **Waves.** Each level has a list of wave numbers (`wave_lists`); a
  wave is up to six fighters on numbered paths, entering one after
  another (`wave_records`, `new_wave`). All of a wave's fighters start
  at one sprite X, `$1A4` or `$1A2` (mirrored), between the right and left
  borders (*live*: the first three waves of Zinc), and enter by the edge
  their motion takes them to. A path is a list of steps (`fighter_paths`):
  accelerate forwards or back, up or down, glide, stop, fire once or steer
  to the Manta's height, each for a number of frames. The wave's type sets the
  fighters' speed, climb, firing chance, bullet and score, 100 to 1000
  (`type_score`). A wave starts when the last has gone, checked every 64
  frames (`wave_control`). Shooting all of a wave counts a formation for
  the end-of-level bonus (`formations`).
- **After the list.** When the level's wave list is used up, "Land now!"
  flashes in the status line (*live*), and waves keep coming as random
  filler waves `$12`-`$15` whose fighters score nothing and count no
  formation (`filler_wave`, `fighter_move` at `$1E4B`).
- **Homing mines.** Every eighth frame `spawn_mine` may launch one, but
  only while a wave is in progress (`$6C` bit 7, from `new_wave` until
  `wave_control` finds the wave's sprites gone), when a noise byte is no
  higher than a quarter of the firing chance (4 to 8 in 256 a check on
  Zinc with three lives), over the last recorded generator port that is
  on screen, in a free enemy slot. It materialises for 37 to 40 frames (ten shape steps on every fourth frame), then
  homes for 128 + 4 × level + difficulty frames (132 on Zinc) and bursts
  (*live*). `home_in` changes its speed by one every fourth frame towards
  the Manta, within ±6 across and ±4 up and down, with no damping, so it
  swings through the Manta's position (*live*: Y 156-192 round the
  Manta's 176). It cannot be shot (`mine_move` tests no characters; the
  1986 ZZAP! 64 review says the same). It counts in `$6C`, so the next
  wave waits until it has burst (*live*: with mines made frequent, the
  wait after Zinc's first wave lasted from frame 116 to 755).
- **Danger and height.** Bullets and mines destroy the Manta only while
  its height `$3D` is below `$14` (`bullet_move`, `mine_move`); in a
  half-loop it is above them.
- **Landing.** In the "Land now!" state the Manta lands when the
  character under its middle is the runway's end `$6F` while it flies
  level and facing right (*live*: landed within two frames over column
  408 of level 1; facing left over the same character it did not).
- **The fuel rod chamber** (`fuel_rod_chamber`). Six steps from the
  bottom row of slots up. At each the countdown digit plus the bonus so
  far is offered, flashing against "Quit" on a random side; fire on the
  value takes it, fire on "Quit" ends. The bonus starts at the level
  number, so the first offer is 900 + 100 × level at the countdown's
  start (*live*: 1000 at level 1). Letting the countdown reach 0 costs a
  life (`out_of_time`).
- **End-of-level bonuses.** 100 for each formation destroyed and 100
  for each unit of the chamber's bonus (`count_bonus`; *live*: three
  formations and a chamber bonus of 10 added 1,300).
- **The take-off** (`$150F` on, *live*: 568 frames recorded from the
  start of the take-off to level 2 on Zinc). The autopilot pushes right
  and the Manta climbs to height `$18`; the turn at the map's right end
  half-loops it; then its speed is held at 7 a frame to the left, with a
  random full roll one frame in 64 (*live*: rolls from frames 266 and
  463). Once the map position is below `$0E00` the vaporising starts at
  column 480 and moves one column (8 pixels) a frame (`vaporise_column`,
  from frame 127), so it overtakes the Manta (*live*: level near column
  360, then ahead). Each row's edge is offset 0-16 columns by a random
  walk (`random_heights`); characters at the edge pass through wrecks
  `$F9`-`$FE` over three frames and become space. The player keeps up,
  down and fire. The Manta cannot be lost: `manta_collide` still sets
  `manta_lost` at a wall, but only `play_loop` reads it, and `end_level`
  clears it once the flight is over (26 December 2026; an earlier version
  of this file said it could crash). The take-off ends when the
  map position falls below `$0200`.
- **Lives.** Three at the start; an extra life whenever the score passes
  another 10,000 (`add_score`: a carry out of the thousands byte; *live*,
  9,900 + 1,300 took the lives from 3 to 4). The count is BCD and stops
  at 99. Losing a life sends the wave index back four waves.
- **Difficulty.** After level 15 the game goes back to level 1 with the
  difficulty `$28` raised by `$10`, up to `$30`, which adds to the
  fighters' firing chance and speeds up the chamber's countdown.
- **The demo.** One of levels 1-8, picked from the random table, flown
  by `demo_stick`, which changes direction when a random byte is `$B4`
  or more and toggles fire at random.

## Data tables

- **Text.** The game's alphabet: digits `$00`-`$09`; a-z `$0A`-`$23`,
  except that `$16` is the narrow capital I; capitals A-Z `$3A`-`$53`,
  two cells wide (code and code + `$20`), with the wide m at `$42` and w
  at `$54`; `$25` `!`, `$28` `.`, `$2A` `:`, `$2E` `-`, `$2F` `=`, `$30`
  space; bit 7 ends a string. A string record is a row, a column and the
  characters (`print_string`); each is printed two rows tall, the code
  above and the code + `$80` below (`put_char`).
- **Level names.** "01. Zinc." to "15. Uridium." (`level_names_a`,
  `level_names_b`).
- **Scores.** Entries 0-11 of `score_hi`/`score_lo`: 0, 10, 25, 50,
  100, 150, 250, 500, 750, 1000, 2000, 5000.
- **Hall of fame.** Eight entries from 12000 to 5000; only the top one
  carries initials at first, AEB (`hall_of_fame`).
- **A lower score can go in above a higher one.** `enter_hiscore`
  compares a new score with an entry byte by byte, two digits at a time.
  Its test for the last byte is `CMP #$16` at `$181B`, on the byte just
  compared, where `CPY #$16` was meant. So two equal bytes of `$16` or
  more end the comparison as a win for the new score, whatever the digits
  after them (*live*: 12,310 went in above 12,390, and 160,000 above
  169,990). Below 160,000 the two must share every digit but the last
  two, with the thousands and hundreds reading 16 or more; from 160,000
  to 999,999 the first two digits are enough. A higher score never goes
  below a lower one.
- **An equal score can go below.** With every byte under `$16`, as in the
  loaded entries 11,000 and 10,000, that test never ends the comparison.
  It runs on into the next entry's row (`$0D`, `$0F`) against
  `wave_index`, and the new score goes below its equal (*live*: 11,000
  came third). `CPY` (`$C0`) at `$181B` corrects both (*live*).

## Sound

- One driver for music and effects (`sound_frame`): music notes are
  played as effects, the instrument's effect record getting each note's
  frequency (`music_tick`, `instr_lo`/`instr_hi`, effects `$27`-`$2D`).
- A request with bit 7 set (`$81` the extra life, `$8F` Land now!, `$92`
  and `$93` the landing, `$AE` a new wave) stays marked while it sounds,
  and until it ends the driver drops any request for that voice without
  bit 7 (`voices`, `$0F5C`).
- Effect `$02` (`$39BB`) is never played: every store into the requests
  (`$91`-`$93`) and every chained effect names another.
- 46 effects of 16 bytes (`effects`): a voice set-up (waveform, envelope,
  gate time), a frequency with a step that reverses or restarts, a pulse
  width that sweeps, a duration and a chained effect.
- Voice 3 is the game's random-number generator: noise at frequency
  `$FFFF` with its output muted by bit 7 of `$D418` while no effect uses
  it (`noise_on`); every random choice reads `$D41B`.
- The title tune is one song of 22 rows over 31 patterns (`song`).

## Register census

Every I/O register the code touches (from the traced code; colour RAM
omitted):

| Register | Use | Routines |
|---|---|---|
| `$D000`-`$D010`, `$D015`, `$D017`, `$D01B`-`$D01D`, `$D027` | sprite position, enable, expansion, priority, multicolour, colour | `sprite_get`, `sprite_put`, `sprite_put_all` |
| `$D011`, `$D012`, `$D019`, `$D01A` | raster interrupt and screen control | the raster handlers, `restart` |
| `$D016`, `$D018` | fine scroll and the two character sets | the raster handlers |
| `$D020`-`$D023`, `$D025`, `$D026`, `$D02E` | border, background and multicolours, sprite multicolours, the shadow's colour | `game_start`, raster handlers, `level_colours`, `start_life`, `fuel_rod_chamber` |
| `$D400`-`$D406`, `$D418` | the three voices and the volume | sound driver |
| `$D40E`-`$D414`, `$D41B` | voice 3 as noise, read for random numbers | `noise_on`, every random choice |
| `$DC00`-`$DC03` | joystick and keyboard | `read_stick`, `read_keys`, `read_pause_keys` |
| `$DC0D`, `$DD0D`, `$DD00`, `$DD02` | CIA interrupts off, video bank 1 | `restart` |

Never touched: the sprite collision registers `$D01E`/`$D01F`, the
light pen, the CIA timers, and voice 3's envelope output `$D41C`.

## Corner cases

- The landing test is an exact match on one character, `$6F`, and on
  `$45` = 1 (level, facing right, no manoeuvre): a Manta rolling or
  facing left passes over the runway without landing.
- Lives stop at 99: `add_score` skips the increment on a BCD carry.
- `landing_check` has four bytes after its RTS (`$16B4`) that nothing
  reaches.
- `init_vars` sets `$B7`, `$B8`, `$BB` and `$BC`, which nothing reads.

## The listing's error rate

A sample of 60 of the listing's 661 comments, drawn with seed 1986 over
the whole address range, was checked against the bytes by an agent that
wrote none of them: 8 were wrong, 13 % (95 % Wilson interval 7 % to
24 %). The errors were details, not what a routine does: the two states
of the fire button swapped (`fire_state`), work credited to the wrong
routine (the scores in `title`, RESTORE in `cbm80_copy`), data read
wrongly (the chamber's `$80` digits, a sprite shape), an off-by-one start or
boundary (the transporter door's first shape, the last map pieces) and a
count (18 bytes, not 20). All eight were rewritten. Because 13 % is
high, every comment was then read again against its neighbours and the
table sizes its labels imply, and each one that disagreed was tested on
the bytes. That turned up 13 more wrong comments, all rewritten: the
collision flags of the Manta's frames (three comments, and the same claim
in this file, `features.md` and the page), a routine that copies the
level's tile set described as copying fighter shapes (renamed
`copy_tile_set`), the facing set by `level_setup`, the record `start_life`
shows, the users of two launch records, the chamber's last digits again
at `$3929`, the note tables (sixteen notes, not twelve), the title
screens' frame flag, two frequency bytes and a duplicated character
comment. The rate after these corrections was not measured with a
second sample.

## Live tests

All on VICE vice-mcp v3.13.2 (Linux), 10 October 2026, from
`work/play-level1.vsf` or `work/title.vsf`, scripts in `work/py/`,
but for the last two:

- Raster chain and IRQ vector writes: `frame.py capture`.
- Sound driver and handler rates: non-stopping checkpoints over 200 frames
  (`t_rate.py`); play-loop passes over 400 frames.
- Roll: fire held twelve frames, then fire and up, against fire alone
  (`t_roll.py`).
- Half-loop: right for 60 frames, then left for 70 (`t_loop.py`).
- Landing: `$85` = 1, the Manta placed just before column 408 at row 12,
  facing right and facing left (`t_land.py`).
- "Land now!": the wave index set to the end of level 1's list.
- Chamber and bonuses: `$85` = `$80` and three formations poked, the
  first value taken and "Quit" chosen (`t_chamber2.py`); the same from
  9,900 points for the extra life (`t_life.py`).
- Title keys, pause and a two-player game: the recorded session
  (`session.py`), 32 screenshots.
- Take-off: a landing made over column 408 after 150 frames of play, the
  chamber played frame by frame (the first value taken, then "Quit"), and
  the take-off stepped one frame at a time to the start of level 2,
  recording the map position, speed, height, attitude and `$89`/`$8A`
  each frame (`t_takeoff.py`, 15 October 2026).
- The hall of fame, in the emulator (vice-mcp v4.0.0, 23 December 2026):
  games ended by poking the score and the last life, the initials entered
  with fire. 12,390 then 12,310; 169,990 then 160,000; and 11,000 on the
  loaded table. The first and last again with `$C0` at `$181B`, which put
  12,310 second and 11,000 second.
- The hall of fame by play alone, on the kit's C64 (`kit/c64/machine.js`),
  from the game's first instruction with nothing poked and only the
  joystick moved, by a player that looks a second or two ahead: a game of
  6,370, then one of 6,340, which went in above it (14,620 frames,
  4.9 minutes). The same stick movements with `$C0` at `$181B` put 6,340
  below. In another pair 5,930 passed 5,995 in eighth place, which left
  the table.
- Wave starts and star counts: the play snapshot stepped until three
  waves had launched, reading each fighter's sprite X on its first frame;
  `$8D` read in play, on the giant message page and in the demo
  (`t_spawn.py`, 15 October 2026).
- Shot banks: `$2A7F` and `$2AA0` read on eight frames of play
  (15 October 2026).
- Homing mines: the play snapshot stepped frame by frame on Zinc with the
  Manta held on a clear row and out of reach, once with the game left
  alone and once with the firing chance `$69` held at `$FC` so that mines
  came often, recording `$6C` and every enemy slot each frame
  (`t_mines.py`, `t_minefrac.py`, 16 October 2026).
- Play-loop passes: counted at `$0CFD` with a checkpoint that does not
  stop, 50 in each of eleven runs of 50 frames, from the first pass to
  the Manta's loss (vice-mcp v4.0.0, 23 December 2026).
- The hall of fame's comparison: the best entry set to 12,390, a score of
  12,310 and the last life lost by poke, and the initials entered with
  fire (vice-mcp v4.0.0, 23 December 2026).

## The Play tab's port

`play.html` is the game written again in JavaScript on the game's own
memory (`port/src`), with none of the game's code on the page.

- **In step with the game.** `port/test/lockstep.js` runs it beside the
  game's code on the kit's C64 from the first instruction (`$0900`). At
  every checkpoint, one a frame or more, all of RAM but the stack page,
  colour RAM and the registers written to the video chip and the SID are
  the same. Nineteen kinds of session: the title's round and the
  demonstration, its keys, one player, two on one stick and on two,
  pauses, whole wave lists, the fifteen Dreadnoughts, mines and bullets by
  the dozen, landings, the fuel rod chamber won and run out, the
  take-off, the round past the fifteenth, the hall of fame, and scores
  and lives going round.
- **What the sessions reach:** all but some 40 of the listing's 5,380
  instructions. The rest are code nothing reaches (`$16B4`, `$23EE`),
  carries the addresses in use never make, the cassette motor's switch,
  and rare cases held one routine at a time on 1,500 random states each
  (`port/test/routines.js`).
- **The start.** The listing's memory is a moment of play. The tests and
  the page put the load back where it came from, and against the memory
  VICE held as the loader jumped to `$0900` (23 December 2026) the only
  differences are bytes the game writes before it reads.
- **The pace.** Each routine costs its cycles on the game
  (`port/scripts/time-routines.js`). In 1,196 frames from the start, with
  the same random numbers, the page made 669 passes of play and the C64
  665.
- **The picture.** Of 1,079 frames of the title's round and the
  demonstration on which both stood at the same moment, 1,065 were the
  same in every pixel. The other 14 differ where a sprite or the screen
  is written as the beam passes.
- **Zero page as an animation.** `manta_animate` has no sequence for a
  half-loop asked for at the ends of the map while the Manta flies edge-on
  (the pointer tables hold 0), and would step through zero page. It was
  reached only by moving the Manta there by poke: 56,000 frames flown to
  and fro edge-on on the kit's C64, with crashes switched off, never got
  there.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### The scenes

The moving pictures on How it works, Discoveries, Controls, Levels and
Music run the Play tab's port (`port/src`, in step with the game, above)
on its page's machine (`port/page/runtime.js`). `port/page/scene.js` sets
it down in the middle of a game, moves the stick and draws. `port_pages.py`
copies the files into the pages. A scene changes the game only where its
caption says so: a Manta that cannot be lost, mines sent more often.

- `test_scenes.js`: the scenes start on the memory the port's tests start
  on; the character layers of How it works, put back together, are the
  video chip's picture (378,190 pixels of 378,190, the sprites left out);
  the facts the text states about fighters, the last Dreadnought, the
  runways, Quadmium's gates, the landing, the take-off (568 frames, as
  recorded in the emulator), the unused pieces and the filler waves.
- `pages-browser.js`: every scene moves, and what the text promises is
  seen, on the page's own clock.

### discoveries.html

- The hall of fame: `test_hall_of_fame.js` holds the page's port of `enter_hiscore` to the game's own on 120,004 scores entered, half of them with `CPY` at `$181B`, and holds the rules the page states about which scores go wrong. The page draws the table with the game's characters and strings, for a game that ends before the first wave of a Dreadnought.
- In the emulator on Zinc, from a landing to the start of level 2: the Manta's map position fell 7 a frame and the vaporising column `$89` one a frame, from frame 127.
- In the emulator, the first three waves of Zinc each put all five fighters at X 418 or 420, on one frame.
- In the emulator, on Zinc with the firing chance `$69` held at `$FC`, the wait after the first wave's fighters had gone lasted from frame 116 to frame 755: at each of the ten checks in between, `$6C` still counted one to five mines.
- In the emulator, over column 408 of Zinc with Land now! up, the Manta landed within two frames facing right and never facing left.

### graphics.html

- Each picture here is placed, coloured and stepped by the game's own routines, run on the kit's 6502 over the listing's memory a frame at a time, a fiftieth of a second, in the colours of the Dreadnought chosen below.
- The fixed half from `$7800`; the level's half copied to `$7C00` by `copy_tile_set` (`$1A54`) from `$D400`, `$D800` or `$DC00`, by the table at `$E040`; the colours from `level_colours` (`$2F33`), both run on the kit's 6502.
- `fuel_rod_chamber` (`$114E`) runs on the kit's 6502 after the wipe (`shift_rows_left`, `shift_rows_right`): it copies the screen from `$A600` and the characters from `$D200` to `$7C00`, then fades the three backgrounds in to white, light grey and dark grey (`chamber_fade`, `$38DE`).
- The loop the tape runs while it loads, written again in JavaScript, recolours a frame recorded in VICE and fills its bar, frame by frame, as it did on the recorded load.

### how-it-works.html

- The map builder matches the game's own, run in a 6502 simulator, byte for byte on all fifteen levels and the title message, and the placements it records rebuild each map (`test_ports.py`).
- The number of stars drawn is `$8D` + 1, set to 10 in a game (`$0ADA`), all 16 for the giant message (`$0B8F`) and 8 in the demo (`$21CB`), measured in the emulator.
- The forty paths are flown by the port's own `new_wave` and `fighter_move` with the Manta's speed at 0. Paths 36 and 37 are in none of the 57 waves.

### music.html

- The port was checked against the game's code in a 6502 simulator: 99,762 calls, the tune to its end and every effect on every voice, with every SID write in the same order.
- `test_ports.py` beside this page repeats the check.
- Each effect, on each voice, with and without bit 7, was compared with the game's code to its end, and `test_ports.py` plays every button here through the SID model to check that it sounds.

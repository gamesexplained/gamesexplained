# Arkanoid — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`
(`work/entry.vsf`, the hand-over); *live* facts were measured in VICE
(x64sc, vice-mcp v3.13.2, PAL) on 5 and 6 October 2026, and *sim* facts in
the kit's simulator (`kit/c64/machine.js`) run from the same image.

## Build

Imagine's disk, PAL, as a G64 (`orientation.md`). The game is one file,
`arkaniod`, loaded to `$0400`-`$FFF9` by a fast loader and started at
`$9400`; the hand-over image is that file byte for byte. No build string
or version number was found (string sweep in PETSCII and screen codes).

The file carries a good deal of an earlier build alongside the live one:
an earlier assembly of `$A971`-`$B5FF` at `$096B` onward, of `$0600`-`$0959`
at `$1800`, of the `$F7xx`-`$FFxx` interrupt and input code at `$BA6B`-`$BFFF`
(a 30-sprite multiplexer, an IRQ at `$B971`, a joystick reader for port 2
only), and of the sound driver at `$3B8B`-`$3EFF` and `$3F96`-`$3FFE`
(assembled `$1000` higher). Nothing runs or reads any of them.

## Start-up and protection

- `$9400`: `LDA #$35 / STA $01`, an undocumented `NOP #$AD` (`$80 $AD`),
  `JMP $095A`.
- `$095A`: an undocumented `NOP $03AD,X` (`$FC $AD $03`), then
  `JSR $B9C3`. The bytes after it (`$0960`: `LAX $F004`, `STX $FCF7`,
  `NOP $AD`, `JMP $F000`) never run: `$B9C3` ends in `JMP $F000` and does
  not return (*sim*: nothing at `$0960`-`$096A` executed).
- `startup` `$B9C3`: stops CIA 1 timer A, sets up CIA 2, calls `$5F42`,
  `mux_init` `$F7FE`, `nmi_timer_init` `$F0C3` and `irq_init` `$F831`,
  overwrites its own first 40 bytes with `$20`, `CLI`, `JMP $F000`.
- `$5F42`: calls `$A949`, which XORs `$BA0A`-`$BA6A` with `$A71A`-`$A77A`;
  then sends a byte out through CIA 1's serial port (`$DC0C`, timer A,
  control `$D9`) and waits for the serial-port interrupt bit (`$DC0D`
  bit 3), keeping the interrupt register in `$BA65` (`$09` on VICE,
  *live*); then fills `$5F40`-`$5F86`, itself, with `$01`.
- `$BA0A`-`$BA6A` is plain code in the loaded file and noise in play: the
  XOR at start-up scrambles it, it does not decrypt it (`play-ram` equals
  the image XOR the key at every byte but `$BA65`). In plain form it is a
  longer serial-port check that, on failure, sets `$0944` and `$BA65` to 1;
  every exit is `JMP $A949`. Nothing calls it in this build; `$B9F8` is an
  unused entry that would XOR it back and fall into it. The key
  `$A71A`-`$A77A` is live code (`vaus_vs_enemies` and the start of
  `fire_laser`).
- `$0944` (`tamper_flag`) enables `wipe_memory` `$A523` (tested at
  `$A2CB`), which copies a memory-trashing loop to `$01C0` and runs it.
  The only writers of `$0944` are the scrambled check above and a
  checksum over `$9500`-`$A5FF` at `$F9BC`-`$FA05`, which nothing calls.
  The wipe never runs.

## Memory layout

| Thing | Where |
|---|---|
| Zero page: multiplexer and pointers; music driver call stacks and state; drum sequencer | `$02`-`$13`; `$30`-`$47`, `$60`-`$77`, `$A8`-`$BF`, `$E0`-`$FF`; `$78`-`$8F`, `$DA`-`$DF` |
| Game variables | `$0200`-`$02AF` |
| Silver and gold brick tables (flag, hits, screen address) | `$0300`, `$0355`, `$03AA` |
| Bricks left, special bricks, background colour and character | `$0455`-`$0458` |
| Each player's saved wall, 160 bytes in the round-map layout | `$0459`, `$04F9` |
| Title intro animation, keyboard helper | `$0600`-`$0926` |
| Scores, thresholds, lives, players, rounds, menu choices, high score | `$0927`-`$0959` |
| Unused earlier builds, power-on fill | `$096B`-`$1BFF` |
| Play characters `$80`-`$FF` for round 33 | `$1C00`-`$1FFF` |
| Sound-effect patches | `$2000`-`$245B` |
| Music driver tables and state | `$245C`-`$2614` |
| Sound driver | `$2615`-`$3429` |
| Tunes: table, sequences, instruments | `$342A`-`$3B8A` |
| Sequence command vectors | `$3F00`-`$3F95` |
| Title picture: bitmap, colour matrix (video bank 1) | `$4000`-`$5F3F`, `$6000`-`$63E7` |
| Intro sprite frames `$A0`-`$D5` (bank 1) | `$6800`-`$757F` |
| Panel template, 25 rows of 13 screen codes | `$7800`-`$7944` |
| Doh screen, 26 × 24 screen codes | `$7B90`-`$7DFF` |
| Round brick maps, 32 × 160 bytes | `$8000`-`$93FF` |
| Hand-over; sprite object tables | `$9400`; `$9409`-`$9450` |
| Game code | `$9500`-`$B711`, `$B983`-`$B9F7`, `$F000`-`$FF39` |
| Menu, story and ending text (PETSCII) | `$B712`-`$B982` |
| Screen, sprite pointers (video bank 3) | `$C000`, `$C3F8` |
| Character set: font, background tiles (copied in per round), bricks, walls, panel | `$C800`-`$CFFF` |
| Sprite shapes `$40`-`$A7` (under the I/O area from `$D000`) | `$D000`-`$E9FF` |
| Background tile sets: round 33, set A, set B | `$EA00`, `$EC00`, `$EE00` |

## Timing

- Interrupts (*live*, `work/frame-play.json`): a raster chain through
  `$FFFE`. `irq_frame_bottom` `$F720` runs at line `$F7`, counts the frame
  in `$0201`/`$0241` and sorts the twelve virtual sprites; it points the
  vector at `irq_frame_top` `$F75E` for line `$14`, which places the first
  six and points it at `irq_mux` `$FBEE`, which places the rest down the
  screen.
- NMIs come from CIA 2 timer B, one-shot, in a pair a frame
  (`nmi_frame_a` `$F855`, `nmi_frame_end` `$F903`, `nmi_phase` `$F958`).
  The first call runs the sound tick `$F889`; the second counts the tick
  `$0200` and runs the sound again during play. `$DD0D` = `$8A` enables
  timer B and serial-port NMIs (`$F0D5`); a serial-port NMI would jump to
  `$0107` in the stack page (`$F90B`), which never happens in play.
- The main loop waits on `$0200` at `wait_tick` `$B472`: one pass a
  frame. The sound driver runs twice a frame in play, once on the title.

## Controls

- Title: any key in keyboard row 7 or any joystick line ends it
  (`$B4E3`); if the title tune ends first, the attract mode starts
  (`$B4F7`). *Live*: fire on port 2 brings up the menu.
- Menu (`input_menu` `$B557`): keys N J K P 1 2 D (KERNAL numbers
  `$27 $22 $25 $29 $38 $3B $12`, `$B5BD`). The game starts when fire is
  released after a press (`$B5AC`-`$B5BA`). *Live*: J, then fire on port 1.
- In play `read_input_device` `$FC9F` dispatches on `$093F`:
  - Neos mouse `$FE43`: strobes bit 4 through the port's direction
    register and reads four nibbles; the button is `$D419` = `$FF`.
  - Joystick `$FDA2`: `$DC01` (port 1), or `$DC00` (port 2) for player 2
    when two devices are chosen. A step of 2 × (`$023A` + 1), or 4 when
    `$023A` is 0 (`$FDBF`): the Vaus moves faster as the ball does.
  - Keyboard `$FD7B`: left SHIFT left, right SHIFT right, SPACE fire.
  - Paddles `$FE09`: POTX `$D419` (player 1) or POTY `$D41A` (player 2);
    the new centre is (255 − pot + old centre) / 2; fire on `$DC01` bit 2
    or 3.
- `place_vaus` `$FCEE` keeps the Vaus between X `$20` and `$DB`.

## Graphics

- Title: multicolour bitmap, bank 1 (`$D018` = `$81`, `$DD00` = `$C2`).
  Menu, story and play: bank 3, screen `$C000`, characters `$C800`
  (`$D018` = `$02`/`$03`, `$DD00` = `$90`). *Live*: both frames redraw
  from memory with 0 pixels different (`kit/c64/frame.py compare`).
- The playfield background is a 4 × 4 tile of characters `$40`-`$7F`,
  copied each round from `$EC00` or `$EE00` by bit 1 of the round index
  (`$F552`: set A for rounds 1, 2, 5, 6…, set B for 3, 4, 7, 8…), and
  from `$EA00` for round 33 (`doh_setup` `$9C59`, which also copies
  `$1C00` over characters `$80`-`$FF`). That makes four patterns, one
  for each value of the round index's low two bits
  (`background_char_base_by_round`), blue, red, blue, red
  (`background_colour_by_round`). Round 33's is 4 × 3, characters
  `$40`-`$4B`, in its map at `$7B90`.
- The shaded copies for rounds 2, 3 and 4 (and every fourth round after
  each) are the lit tile with grey turned to black, but for 1, 2 and 13
  of the 512 pixels. The one for rounds 1, 5, 9… is another drawing:
  406 of its 512 pixels are not what that rule gives
  (`test_stage.js`).
- Bricks are character pairs: normal `$80 $81` (colour = type + 8),
  silver `$85 $89`, gold `$8D $91` (`$F40E`). Silver bricks shine
  (`silver_shine` `$AB55`).
- Twelve virtual sprite objects (`$942D` Y, `$9445` X): 0-1 the Vaus
  halves, 2-3 laser shots, 4-6 balls, 7 the capsule, 8-10 enemies or
  Doh's shots. Hardware sprites 2-7 are multiplexed; hardware sprites 0
  and 1 stay at Y `$EC` with shapes `$96`/`$97` from `$E580`, restored
  from `$E600` each round (`$F09E`).
- The capsule's letter is rebuilt each call:
  `$E541,x = ($E501,x AND $A850,y) OR $A80F,y` (`$A7E9`).
- The Break exit is characters `$E8`-`$EA` at column 27, rows 22-24
  (`$F6B1`), opened by `$A428` and animated by `$A45A`.
- Enemies come in through one gate in the top wall at X `$47`; the
  second gate path needs `$0246`, which nothing writes (`$9F9E`).
- **The cassette's title picture** (the 1987 tape, the Ultimate Tape
  Archive's `Arkanoid.tap`, 640,955 bytes, SHA-256
  `d1f218962fa31396e580fdd390e256e92fd5dcadd0736550d71236ba2bc63a81`;
  VICE 3.10, 11 November 2026, memory read every half second from 55 to
  115 s). The screen comes on 66 s into the tape, with the screen colours
  (`$6000`) and the colour RAM copy (`$6400`) already in, and the bitmap
  arrives from `$4000` upward in whole cells, about 210 bytes a second,
  done about 38 s later; every byte past the front is 0. The three parts
  equal the listing's title picture byte for byte. The Graphics tab
  replays it (`AK_FRONT`, `test_loading_picture.js`).

## Mechanics

- **Main loop** `game_loop` `$957F` (entered from `$F09B` after
  `new_game_init` `$F1B7`), per frame: `$AB55`, `$AA71`, `$FC99`, `$ADB3`,
  `$A995`, `$A5F3`, `$A7DC`, `$9CD5`, `$9E13`, `$A71A`, `$9F5E`, `$98B4`,
  `$AD85`, `$AD4B`, `$A41F`, `$9AE9`, `$FAFE`, `$B472`. Round 33 has its
  own loop, `doh_loop` `$95F9`.
- **Rounds**: 32 brick maps at `$8000` + 160 × index (`draw_round_wall`
  `$F3C2`). Each map is 16 rows of 10 bytes: a 16-bit column mask (14
  columns drawn) and 16 type nibbles. Below 8 is a normal brick; 8 or more
  with type AND 3 = 1 is silver; any other is gold, never counted or
  removed. Round index `$20` is Doh and has no map. *Live*: rounds 2, 3,
  4, 10, 18 and 33 reached by setting `$093D` and `$0455`
  (`reference/round*.png`).
- **Silver bricks** need 2 hits in rounds 1-8, 3 in 9-16, 4 in 17-24 and
  5 in 25-32 (`$F52A`, `$F4DF`). `draw_wall` sets the counter `$0355` to
  the table + 1 and starts the brick shining; `silver_shine` `$AB55`
  steps every shining silver or gold brick one character down every 4th
  frame (`$0225`) and takes one off the counter when the right half
  reaches `$86` (or `$8E`), after three steps: 9 to 12 frames. A hit
  (`silver_brick_hit` `$B073`) breaks the brick at 0, and otherwise
  redraws `$85 $89` and restarts the shine without counting, so hits
  8 frames apart or closer never break it. *Simulated* (the game's code
  on the kit's 6502, `test_bricks.js`): 8 hits 4 frames apart left a
  round-1 silver brick standing; with gaps of 9 to 11 frames the result
  depends on the divider's phase; 12 or more always count. Not tried in
  play.
- **Silver and gold points**: a silver brick's colour RAM is 9, and
  `brick_hit` looks the points up by colour RAM AND 7 for every brick it
  breaks, so silver is worth 100 in every round. Gold returns from
  `gold_brick_hit` `$B010` before the points: nothing. Wall type 0 (a
  black brick, `brick_points` entry 0 = 0) is used by none of the 32
  maps. Gold's face is drawn in `$D023`, light blue (`$F719`), as
  `reference/round03.png` shows.
- **Brick shadows**: `draw_wall` ORs `$10` into the cells one row down
  and one and two columns right of each brick (the second only when it
  is not a brick); the background tiles' shaded copies are the 16 codes
  above each tile. `brick_hit` restores a broken brick's cells with the
  shaded copy when there is a brick above or above-left of each, and
  unshades the two cells below-right unless they are bricks.
- **Brick points** by colour 1-7: 100, 80, 120, 90, 110, 70, 130
  (`brick_points` `$B2C4`). An enemy is worth 100 (`$9F45`), a capsule
  1000 (`$A9DD`). Scores are BCD in units of 10, the panel's last 0
  fixed (`$0927`-`$092C`, `add_score` `$FBBD`).
- **Lives**: 4 at the start (`$F1D2`), BCD in `$0936`,X. A lost life at
  `$9B6F`-`$9B79`; `$99` after the decrement is game over (`$9B7D`).
  *Live*: three lost balls took the lives from 3 to 0.
- **Extra life** every 20,000 points (`check_extra_life` `$FAA5`: the
  threshold's middle byte starts at `$20` and gains `$20` per award);
  none if the lives would reach `$88`. *Live*: a score set to 199,900
  gave ten lives in a row, 3 to 13, as the threshold climbed to 220,000.
- **Ball speed**: steps a frame = `$023A` + the carry of `$0248` +=
  `$023B`, at most `$0B` (`move_balls` `$ADB3`); each brick hit adds 4 to
  `$023B` (`$AF5F`); a floor of frames-since-life / 1024 raises `$023A`
  too (`$ADE7`). A life starts at 2 (`$9ADB`); the attract mode at 4.
- **The bat** (`bat_collision` `$ABB3`): a hit when the ball's Y is the
  Vaus's + `$0A`..`$0C`; the distance from the centre picks one of three
  zones a side, each a pair of angle ratios. The inner two zones are
  swapped between the left side (`$AC12`-`$AC3A`) and the right
  (`$AD0F`-`$AD38`).
- **Capsules**: the type comes from the frame counter `$0201` when a brick
  breaks (`choose_capsule` `$B2E6`): frames `$20`-`$9F` give 1 or 2;
  `$00`-`$09` give 6, 5, 4 or 3 by four conditions (bit 1 of the lives,
  `$0241` ≥ `$12`, four or more special bricks, ball Y < `$80`); the rest
  give none. A type equal to the last is bumped by one, so 7 only comes
  from a repeated 6. A capsule falls only when none is falling and one
  ball is in play (`$B1E5`-`$B204`). Effects (`capsule_actions` `$A858`):

  | Type | Letter | Colour | Effect |
  |---|---|---|---|
  | 1 | S | `$08` | ball speed − 1, at least 1 (`$A8BA`) |
  | 2 | C | `$05` | catch: the ball sticks to the Vaus (`$A8AC`); fire or frame `$80` releases it (`$AA76`) |
  | 3 | E | `$06` | enlarge: width 4 to `$0C` (`$AA44`, `$AD4B`) |
  | 4 | D | `$03` | three balls, speed + 1 (`$A8CD`) |
  | 5 | L | `$02` | laser, two shots (`$A870`, `$A5F3`) |
  | 6 | B | `$0A` | the exit opens on the right (`$A868`, `$A41F`) |
  | 7 | P | `$0B` | a life, capped at 99 (`$A882`) |

  Catching any capsule first cancels catch, laser, break and enlargement
  (`cancel_powers` `$AA17`).
- **Break**: leaving through the exit ends the round (`$A41F` to
  `round_cleared` `$95CF`). No bonus is added on that path.
- **Enemies**: three slots; a spawn timer (`$0229`) of 192 updates;
  updated on 161 frames in 256 (`$9F5E`); type by round index AND 3
  (`$A3E8`). Destroyed by a ball (`$9E13`), a laser (`$A674`) or the Vaus
  (`$A71A`).
- **Doh** (round 33): the counter `$0455` starts at `$16` (`$95F4`); a ball
  hit on a Doh character `$80`-`$E7` takes one off (`$B11E`), and the
  ending starts when it goes below zero (`$9637`): 23 hits. Doh fires one
  shot per mouth cycle, aimed at the Vaus (`$9819`-`$987B`).
- **Ending** (`doh_defeated` `$9646`): Doh dissolves (`$970B`), the ending
  tune and drum track play, the title picture and the ending text
  (`$B8B0`) follow, then the player's lives are set to `$99` and
  `game_over` runs.
- **Attract mode** `$9500`: rounds 5, 14, 21 and 24 in turn (`$945B`); the
  Vaus follows ball 0 (`$9527`).
- **Two players** alternate on a lost life and on game over
  (`$9BE0`-`$9C31`), each with a saved wall (`$0459`/`$04F9`).

## Data tables

- Round maps `$8000`-`$93FF`; silver hits by round `$F52A`; brick points
  `$B2C4`; capsule colours `$B2BC`; capsule letters `$A817`; capsule
  effects `$A858`; attract rounds `$945B`; animation lists `$A376`.

## Sound

- The driver (`$2615`-`$3429`): `sound_reset` `$2690`;
  `music_start_tune` `$262B` with Y = 7n + 5 for tune n;
  `sound_effect_start` `$272F` with X = voice, A/Y = a 31-byte patch;
  `sound_busy` `$3417`. One tick is seven calls: the filter `$2B5D`, a
  sequencer per voice (`$2C15`, `$2D6C`, `$2EC5`) and an effects routine
  per voice (`$3022`, `$3160`, `$32D2`).
- Tunes: a table of 9 records of 7 bytes at `$342A` (three voice
  pointers, a tempo byte); tune 3 is empty. Sequences use two-byte notes
  and commands `$C0`-`$F0` dispatched through `$3F00`, `$3F32`, `$3F64`.
  Notes from an 81-entry table (`$2573`/`$25C4`), C0 to G6 and silence.
  Callers: tune 0 `$F03C`, 1 `$96E9`, 2 `$96F1`, 4 `$9B8D`, 5 `$967E`,
  6 `$A8A6`/`$FAF6`, 8 `$B4D4` (title); no caller of tune 7 was found.
- Twelve sound effects at `$2000`-`$245B`, three voice patches each: bounce `$2000`, brick `$205D`, enlarge `$20BA`, laser `$2117`, metal `$2174`, enemy `$21D1`, exit `$222E`, catch `$228B`, start `$22E8`, Vaus lost `$2345`, Doh hit `$23A2`, Doh destroyed `$23FF`. A hold (`$0216`, strength `$0217`, run down by `$F8AD`): strength 2 from the extra-life tune (`$A89C`, `$FAEC`), enlarge, exit and Vaus lost; strength 1 for 30 frames from the laser and the enemy. Bounce, catch, brick and metal check `$0216` alone; laser and enemy skip only under strength 2.
- **Drums on the volume register**: a bytecode sequencer
  (`drum_script_step` `$FEF4`, run from the NMI while `$0209` bit 7 is set)
  reads scripts (title `$9960`, ending `$AB10`, idle `$9A71`); bytes `$80`
  and above choose a drum routine through the self-modified `JSR $DDDD` at
  `$FEE8`, commands below `$80` go through the one at `$FF12`. Each drum
  routine patches its own `STA $9418` into `STA $D418` and writes a noise
  nibble from `$DE` to the volume register in timed loops (`$F604`,
  `$F345`, `$AEEF`, `$B500`, `$B290`, `$ACD6`).
- **The cassette's loading tune** (the same tape and session). The
  loader starts it 58.5 s into the tape (`$AD05`: `$D418` = `$0F`, then
  `JSR $A000`) and calls `$A04E` once a frame, its main loop at `$002B`
  waiting for the raster interrupt's flag, while bit 1 of `$0C` is set;
  at 276.5 s it clears the flag and the volume (`$ACFB`). The tune's code
  and notes are `$A000`-`$ACFA`. VICE's SID registers after each of the
  cassette's first 9,000 calls equal the kit's simulator running the same
  bytes (VICE reports the pulse width's top nibble as 0, and `$D418` bit 3
  in `$D417`'s place). The High Voltage SID Collection's
  `MUSICIANS/G/Galway_Martin/Ocean_Loader_2.sid` (title "Ocean Loader 2",
  released "1985 Ocean") loads at `$A000`-`$ACFA` with init `$A000` and
  play `$A04E`; 3,113 of its 3,323 bytes are the cassette's, and played on
  the simulator its registers equal the cassette tune's for 20,000 frames.
  The registers repeat every 12,672 frames from frame 2,305, and the whole
  state from frame 7,425. The Music tab plays it (`test_loading_tune.js`).

## Hardware register census

Every absolute access to `$D000`-`$DFFF` in the traced code, from the
hand-over image. Indexed accesses with a base outside a chip
(`$D3FE,X`, `$D7FF,Y`) reach the next chip.

| Register | Accesses | Use |
|---|---|---|
| `$D000`-`$D005` | `$F74F`, `$F755`, `$F80A`, `$F97D`, `$FC1E`, `$F223`, `$F226`, `$F982`, `$FC23`, `$F8CF` | multiplexer and the two fixed sprites |
| `$D010` | `$08DE`, `$F1E6` | sprite X high bits |
| `$D011` | `$B482`, `$B4C0`, `$B548`, `$B9AC`, `$B9B8`, `$B9BF` | bitmap/text mode, screen off/on |
| `$D012` | `$AF87`, `$F737`, `$F851`, `$F9A0`, `$F9AE`, `$FC4D`, `$FC69`, `$F8EB`, `$FC72`, `$FC05`, `$FC60` | raster chain, multiplexer timing |
| `$D015` | `$08D6`, `$9683`, `$96B4`, `$96FC`, `$9B07`, `$9C2B`, `$F08A` and others | sprites on/off |
| `$D016`, `$D018` | `$F01D`; `$B48C`, `$B543` | multicolour; screen and character bases |
| `$D019`, `$D01A` | `$F728`, `$F765`, `$FBF6`; `$F83E` | raster interrupt |
| `$D01C`, `$D01D` | `$08D9`, `$F27E`, `$F087`; `$F1E3` | sprite multicolour, X expansion |
| `$D020`-`$D029` | `$B491`, `$B550`, `$B496`, `$9CD1`, `$F600`, `$08EB`, `$08F0`, `$F24C`, `$F24F`, `$F96E`, `$FC0F` | colours |
| `$D400`-`$D418` | `$2694`-`$33FA`, `$3756`, `$AF0C`, `$B2AD`, `$F028`, `$FEF0`, drum routines | sound driver; volume samples |
| `$D419`, `$D41A` | `$FE20`, `$FEBC` | paddles, mouse button |
| `$DC00`-`$DC03` | `$083D`-`$0868`, `$956B`, `$B4E3`, `$B573`, `$F002`-`$F00F`, `$FDB5`-`$FEB9` | keyboard, joysticks, mouse |
| `$DC04`-`$DC0E` | `$5F46`-`$5F83`, `$B9C6`-`$B9DB`, `$F841`, `$F844` | protection serial check; interrupt mask |
| `$DD00` | `$B487`, `$B53E` | video bank |
| `$DD04`-`$DD0F` | `$B9CE`-`$B9D6`, `$F0C3`-`$F0D7`, `$F76A`-`$F774`, `$F856`-`$F87C`, `$F904`-`$F94A` | NMI timers |
| `$DD18` | `$F621` | a mirror of `$DD08` |

## Open questions and corner cases

- **Ball against an enemy, moving left** (`$9E9B`-`$9EAB`): the test uses
  `SBC #$18` where an add is needed, so from ball X `$25` on it never
  passes, and only the vertical test catches such a ball. At X `$24`,
  against the left wall, the subtraction borrows past 0 and it passes for
  every enemy to the right within 12 in Y. *Sim*: `ball_enemy_h` called
  for every ball X `$24`-`$E7` and enemy X `$20`-`$DF`; and in a game run
  on the kit's C64, an enemy held at X `$AA` at the ball's height was
  destroyed with the ball at X `$24` (24 December 2026).
- **The way out of the attract mode**: `break_exit` leads from there to
  `round_cleared` and a real round, but `$9527` puts the Vaus back under
  the ball every frame, so its right half never reaches X `$E0` and it
  never leaves (*sim*, `port/test/lockstep.js`, `escape`).
- **Neos mouse on port 1** (`$FE86`): `TAX` replaces the port index with
  the X movement, so the later `$DC00,X` accesses reach a CIA 1 register
  chosen by the movement. Not tried: VICE's Neos mouse was not used.
- **The slow capsule** can be undone on the next frame by the time floor
  (`$A8BA` against `$ADE7`).
- **Disruption** clears `$0228`-`$022A` with one loop, which also clears
  the enemy spawn timer and the catch flag (`$A8CD`).
- `$F6C2` copies 25 bytes where 24 are meant; the extra lands on gate
  character `$EB`, `$FC` either way.
- `STX $150C` at `$FCF6` (patched to `$1515` at `$FD50`/`$FD6F`) writes
  into unused code; purpose unknown.
- The ending's dissolve walks 61 character codes over 60 saved (`$970B`).
- The ending's last page is meant to stay 250 ticks (`$96A2`), but
  `frame_ticks` (`$0200`) is not cleared before that wait, as it is before
  every other timed wait (`$9704`, `$9BC8`, `$B9A4`, `$B9B2`, `$F06C`), and
  `title_wait_loop` never takes a tick off. The page stays 250 frames less
  the frames the title picture was up, counted modulo 256: measured on the
  page machine (`kit/c64/machine.js`, 17 December 2026) as 229, 149, 49, 9
  and 2 frames for fire after 20, 100, 200, 240 and 250 frames, and 245 and
  105 frames for 260 and 400.

- **Found with the port in simulated play** (26 December 2026: 40 games by
  a simple paddle player, 551 minutes; `test_stage.js` repeats shorter
  ones). The left-wall kill above came 293 times, so ordinary play reaches
  it. An S capsule was undone within three frames in 104 of 238 catches
  (78 of 202 in the test): `move_balls` puts the speed back to
  `frame_counter_hi` / 4. That floor reaches the starting speed of 2 after
  2,048 frames (41 s) and 11 after 11,264 (225 s), and it zeroes
  `ball_speed_frac` on every frame it acts, so bricks stop counting then.
  A silver brick lost a hit to its shine 301 times, nine in a row at most.
  Seven or more objects shared a line in 6,929 of 1,652,555 frames.
- **The catch resets the clock** (`$AC9E`): `frame_counter` = 1 at each
  catch, so `frame_counter_hi` rises only when the ball is away for more
  than 255 frames. After 9,000 frames in a bare round: speed 2 with a
  catch at each return, 8 without.
- **An enemy's sideways push is away from the Vaus** (`enemy_steer`): 3,246
  of 3,246 in one set of games. It aims at the Vaus once, at Y `$B8`.
- **Sprite pointers read as bricks**: `enemy_probe` reads two rows below
  the enemy, and near the bottom that is `$C3F8`-`$C3FF`. `$96` and `$97`
  (the Vaus's outline) pass for bricks, and so do the capsule's, the
  explosion's and the cube's shapes.
- **The second gate**: with `gate_side` set, the game's own code (on the
  kit's C64) puts the enemy at X `$AF`, Y `$1E`, `enemy_entry` 1, and
  `$9FCD` leaves it there on every frame.
- **Sprite pictures**: `$46`-`$49` are a laser shot's burst
  (`update_lasers`). `$6B`, `$6C` (Doh's shot) and, in the intro's bank,
  `$CE`-`$D0` are never shown. The Vaus's halves are 8 pixels apart
  (2 x `vaus_stretch`) and 24 when enlarged: 30 and 46 pixels wide.

## The port

The Play tab runs a port of the whole game (`port/src`), written routine
by routine from the listing and compared with the game's own code on the
kit's C64 (`kit/c64/machine.js`, with the CIAs' timers and the cycles the
video chip takes), started from `listing.json` at `$9400`.

- In lockstep (`port/test/lockstep.js`): at every checkpoint, one a frame
  or more, all of RAM but the stack and the processor port, colour RAM and
  the registers written to the video chip and the SID are the same. 28
  sessions of 14,000 frames and 5 of 9,000 (24 December 2026): the title
  and its drums, the menu, every control, one player and two, every
  capsule, rounds 1-33, the attract mode, Doh and the ending.
- 6,825 instructions of the listing ran in those sessions. What did not:
  code nothing reaches (`$2615`, `$A8B4`, `$A958`, the serial port's NMI at
  `$F90B`, the wipe at `$A523`), the second gate (`$9FA3`), paths of the
  sound driver the tunes and effects never take, and the way back to play
  when the first of two players has beaten Doh (`$96C2`). The wipe is not
  ported; the rest is, but for the first four.
- Two bytes are given and not compared. `bounce_reangle` (`$AF87`) reads the
  raster line, which depends on the cycle: both sides get the same number.
  The mouse's nibble `$FEDF` is read from a timer once the movement has
  replaced the port index, and nothing uses it.
- The page (`port/page/runtime.js`) charges each routine the cycles it
  costs the game (`port/cost.json`, `port/scripts/time-routines.js`) and
  counts the interrupts' and the drums' as they go. Beside the C64 for
  3,000 frames with the same stick, 2,988 pictures were the same in every
  pixel; an attract game of 8,500 frames scored the same throughout.
- `test_play.js` holds the published page in CI.

## Live tests

| Test | Result |
|---|---|
| Boot, loader, hand-over at `$9400` | `orientation.md` |
| Title and play frames redrawn from memory (`frame.py compare`) | 0 pixels differ in each |
| Round index `$093D` and bricks left `$0455` set from round 1; rounds 2, 3, 4, 10, 18 and 33 | each drawn as expected; round 33 shows Doh |
| `POKE 39801,189` (`$9B79` `STA` → `LDA`) | three lost balls: lives 3 → 0 without it, 3 → 3 with it; the lost-life path ran 3 times in each |
| Score set to 199,900 against the 20,000 threshold | ten extra lives, threshold 220,000 |
| Protection serial check | `$BA65` = `$09` after it |

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### levels.html, the bricks

- The brick table and the silver widget (`ak-bricks`) are held to the game by `test_bricks.js`: a wall with every type 1-15 drawn by `draw_wall` on the kit's 6502, each brick hit through `brick_hit` until it breaks, in rounds 1, 9, 17 and 25 (characters, colour RAM, points added to the score, hits, the bricks-left count), and the silver port compared frame by frame with `silver_shine`/`brick_hit` in 400 random runs. Swatches and counts are drawn from the listing. Not checked live: the emulator was not reachable in this session (20-21 November 2026).

### graphics.html, the bricks

- The brick characters `$80`-`$91` (`$CC00`), the shine (three steps 4 frames apart) and the shadow scene are drawn from the listing's bytes in the play colours `$00`, `$0C`, `$0E` (`$F719`); the colours of gold and silver match `reference/round03.png` (light blue `115,133,255` and grey `148,148,148` in VICE's palette).

### discoveries.html

- The demonstrations run the Play tab's port on a stage (`port/page/stage.js`), as do those on the other tabs. `test_stage.js` holds the stage to the Play tab's machine, and `pages-browser.js` drives them in Chromium.

### controls.html

- The menu screenshot is `reference/menu.png`, from the emulator. The device readers and the step and paddle formulas are traced in the code (`$FC9F`-`$FEC9`), not tried live; the speed widget computes from those formulas.

### graphics.html

- The bitmap appears at the tape's own pace, where it had got to every half second, measured in VICE.
- Every sprite shape is drawn from the listing's bytes. The animations step by the game's rules as traced: `animate_object` every speed + 1 calls, gated by `$021F` + `$A1` carrying (`$9F5E`, `$97FD`); the Vaus's fade every 4th frame (`$A3F4`), the laser change every 2nd (`$A5C7`, `$AD85`), its break-up every 3rd (`$9AE9`); the capsule's letter rebuilt as `$A7E9` does. Not compared frame by frame with the emulator.
- Sprites 0 and 1 (shapes `$96`/`$97`) sit at Y `$EC` (`$F221`) with the X of objects 0 and 1, the Vaus's halves (`$F74C`, `$F752`), and the Vaus sits at Y `$E0` (`$F219`): the black hi-res sprites cover its rows 12-20. Read from the code, not watched live.

### index.html

- Round 1 in an emulator: a row of silver bricks above six rows of coloured ones, the Vaus at the bottom, and the two players' panels on the right.

### levels.html

- Screenshot from the emulator.

### how-it-works.html

- One frame of round 1, rebuilt from memory One frame of play recorded in the emulator: the video chip's registers, every change made to them during the frame, and the memory they read, drawn line by line.
- It matches the emulator's own picture of the same frame with 0 pixels different.
- Doh takes 23 hits Round 33 in the emulator, reached by setting the round number and the bricks-left count so that the next brick broken in round 1 ended the round.
- In the emulator a score set to 199,900 paid out ten lives in a row, taking the lives from 3 to 13 and the threshold to 220,000.
- The published cheat `POKE 39801,189` turns the store at `$9B79` that takes a life away into a load, so a lost ball costs nothing: in the emulator three lost balls left the lives at 3.

### music.html

- The player below runs the game's own sound driver, `$2615`-`$3429`, on the kit's 6502 simulator, frame by frame, and plays what it writes to the SID.
- Every tune was checked against the same code run in the kit's 6502 simulator: every write to the sound chip, in order, on every frame, with no difference.
- The title and ending tunes advance once a frame and the others twice, as measured in the emulator (the game calls the driver from its NMI once on the title and twice in play).
- The player runs the tune's own code and notes, as the cassette leaves them in memory, on the kit's 6502 simulator, once a frame as the cassette calls it.
- It was checked against the cassette loading in VICE: the sound chip's registers after each of the first 9,000 calls, three minutes of music, are the player's.
- The sound-effect player runs the game's own driver: `$2690`, `$272F` once per voice with the patches the game's own calls use, then the seven tick routines until `$3417` reports silence. `test_effects.js` checks that its twelve patches are exactly the voice-0 patches of every `LDX`/`LDA`/`LDY`/`JSR` or `JMP $272F` in the listing, that voices 1 and 2 are + 31 and + 62, that every effect ends within 300 frames and that none routes a voice to the filter. The effect after the intro gets one tick a frame (the title's rate), the rest two.

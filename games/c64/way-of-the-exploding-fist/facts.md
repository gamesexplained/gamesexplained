# Way of the Exploding Fist — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in `work/play_round1.vsf`, the snapshot named in
`orientation.md`.

## Build

The Melbourne House disk, a GCR image (`GCR-1541`, 42 tracks). The game
proper is entered through BASIC at `$1AED` (`SYS 6893`), which calls the
machine set-up `$18E8` and jumps to the outer loop `$1EE1` (*live*: a
stopping checkpoint at `$1AED` caught the hand-over). It carries no
version text and no credits.

## Memory layout

| Thing | Where |
|---|---|
| Speech timing table, 256 16-bit periods (copied from `$C700`/`$C800` by `$18F8`; the disk file `m.prerun`, byte for byte) | `$0200`-`$03FF` |
| Music: patterns, pattern tables, driver, song tables, 25 instruments | `$0400`-`$1159` |
| Per-move tables (blows, blocks, reach windows, strike frames, points) | `$115D`-`$12D0` |
| Bull bonus round | `$12F8`-`$1469` |
| High-score table and name entry | `$146A`-`$17BA` |
| Backdrop unpackers | `$17BB`-`$18E7` |
| Machine set-up, game flow, judge, function keys | `$18E8`-`$1FF9` |
| Panel: scores, clock, rank text | `$2002`-`$22CE` |
| Computer opponent and its tables | `$22CF`-`$27FF` |
| Fighter update: controls, moves, hit test | `$2808`-`$2D61` |
| Raster interrupt chain and multiplexer handlers | `$2D62`-`$3119` |
| One-bit speech player | `$311A`-`$31F1` |
| Multiplexer set-up | `$31F2`-`$37BC` |
| Animation engine and sprite builder | `$37BD`-`$3E7F` |
| Packed backdrop bitmaps (4) | `$3F5F`-`$68CA` |
| Packed backdrop colours (4) | `$68CB`-`$71FF` |
| Reach profiles (22 of 59 bytes) | `$7200`-`$7711` |
| Animation word table and step lists | `$7720`-`$79E9` |
| Frame-to-cell tables (9 slots x 79 frames) | `$7AE0`-`$7DA6` |
| Multicolour mirror table, cell page table | `$7E00`-`$7FFF` |
| Fighter shape cells, 64 bytes each | `$8000`-`$BFFF` |
| Blank sprite; fighters' build buffers (run time); bull sprites | `$C000`; `$C040`-`$C93F`; `$C940`-`$CBFF` |
| Screen memory, sprite pointers | `$CC00`-`$CFFF` |
| Sprites under the I/O chips: bull, judge, shadow row | `$D000`-`$DFFF` |
| Bull sprites and the font (codes `$20`-`$5F`) | `$E000`-`$E5BF` |
| Backdrop bitmap (unpacked at run time) | `$E640`-`$F53F` |
| Speech sample table and four samples | `$F540`-`$FFDC` |
| Hardware vectors | `$FFFA`-`$FFFF` |

`$01` is `$05` in play: RAM at `$A000` and `$E000`, I/O at `$D000`
(`$1956`). VIC bank 3 (`$1993`), screen at `$CC00`, `$D018` = `$39`. The
KERNAL is out and the game owns the vectors: NMI `$2FF2`, RESET `$1990`
(an `RTI`), IRQ rewritten by each raster handler.

## Timing

- **Seven raster interrupts a frame**, each writing the next handler's
  address into `$FFFE/$FFFF` (*live*, `kit/c64/frame.py capture`). `$31F2`
  runs at line 0 and sets up the multiplexer for the frame; `$2FB0` is armed
  for line 89, busy-waits for line 90, turns on bitmap mode (`$D011` =
  `$3B`) and starts CIA 2 timer B; the sprite handlers follow the
  fighters; the handler on line `$D9` (one of `$2FFF`, `$3039`, `$3073`,
  `$30C5`, chosen through `$25/$26`) draws the shadow row; `$30E5` at line
  255 sets text mode for the panel, sets `$D021` from `$AD` and calls the
  music driver (`$3111`).
- **NMI from CIA 2 timer B** (`$DD0D` = `$82`, latch `$16BC`, `$197B`-`$1987`):
  `$2FF2` sets `$D021` = 7 part-way down the screen and ignores any other
  NMI source, so RESTORE does nothing.
- **Once a frame:** the line-0, line-255 and music-call code ran 250 times
  in 250 frames (*live*, exec checkpoints on `$31F2`, `$30E5`, `$3111`).
- **The exchange loop does not keep to the frame.** In the same 250 frames
  of a two-player bout with both fighters idle, the loop (`$1AC7`) and the
  clock (`$212F`) ran 195 times (*live*).
- **The bout clock counts loop passes.** `bout_clock_tick` (`$212F`) takes
  one unit off `$B2` every 50 calls (`$B1` from `$32`), and a bout starts
  at 30 (`$1B37`). Measured: 50 frames per unit with the computer
  fighting, 60-66 frames per unit with two idle players (*live*, frames
  between changes of `$B2`). So the "30 seconds" last about 30 to 40 PAL
  seconds.

## Controls

- **Ports:** fighter 0 reads joystick port 2, fighter 1 port 1
  (`LDA $DC00,X` at `$2851`; *live*: port 2 moves the white fighter).
- **Stick to move** (`stick_to_move`, `$286C`, indexed by the five port
  bits; left and right are swapped when the fighter faces left, `$2857`).
  Read with the fighter facing right; *live* for every entry below with a
  two-player game, port 2 (the move number read from `$61`):

  | Stick | Without fire | With fire |
  |---|---|---|
  | centre, or fire alone | 1 stand | 1 |
  | forward | 2 walk forward | `$0C` |
  | back | 3 walk back | `$11` |
  | down | 4 crouch | `$0A` |
  | up | 5 jump | `$0E` flying kick |
  | up-forward | 6 high punch | `$0D` |
  | down-forward | `$18` from standing, 7 from a crouch (`$2B33`) | `$0B` |
  | down-back | 8 somersault backwards | `$10` |
  | up-back | 9 somersault forwards | `$0F` |

  Sixteen inputs give sixteen moves; with standing that is the eighteen
  movements of the box once the crouching variant 7 and the turn round
  `$12` (fire + back from standing, `$11` turned into `$12`) are counted.
  The game stores no names. The names used on the page (high, middle
  and low punch 6, `$18`, 7; foot sweep `$0A`; low, middle and high kick
  `$0B`, `$0C`, `$0D`; back kick `$0F`; back sweep `$10`; spinning kick
  `$11`; low and high block `$13`, `$14`) describe each move's frames as
  the pose builder draws them. The heights agree with `move_block_answer`
  (`$118F`): `$14` answers 6, `$0D`, `$0E`, `$0F`, `$11`; `$13` answers
  7, `$0B`, `$0C`, `$18`; the jump 5 answers the sweeps `$0A` and `$10`.
  `$0F` and `$10` strike behind the fighter (`$11A8`). The spinning kick
  `$11` is taken only from a held turn round `$12` (`$29B4`).
- **Animations the game plays itself**, numbered with the moves (`$7720`):
  `$17` the bow at the start of every exchange (frames `$1A`, `$21`; both
  fighters, `$1A22`, `$1A77`; the clock skips while fighter 0 is in it,
  `$1AC3`); `$19` the bow at the end of a bout, facing the screen (frames
  `$35`-`$38`; `$1E23`, played by `$1E32` for the winner and `$1E44` for
  both); the falls `$16` (`$29`-`$2C`), `$1A` (`$25`-`$28`) and `$1B`
  (`$2D`-`$2F`) given by the hit test (`$2CA8`); `$15` (frames `$04`,
  `$18`), played backwards when a held spinning kick ends (`$2A5D`).
  Animations `$01`-`$1B` are the fighters', `$1C`-`$1F` the bull's.
- **Keyboard** (F7 in the attract mode, `$C6`): player 1 Q W E / A D /
  Z X C with fire S or left SHIFT (`$28B2`-`$2930`); player 2 P @ * / L ; /
  , . / with fire : or right SHIFT (`$2931`-`$29B3`). The first held
  direction key wins.
- **Function keys** (`$1E64`), working only in the attract mode (`$B0` =
  0) except F5: F1 or fire starts a game, F3 flips one or two players
  (`$AE`), F7 joystick or keyboard, DEL speech on or off (`$CF`), F5
  abandons a game (`JMP $1EE1`, without resetting the stack). *Live*: F1,
  F3, F5, F7, DEL (`$CF` 0 to 1), fire on port 2, and fire on port 1, which
  starts a one-player game because `$DC01` carries both the keyboard
  columns and port 1.
- **Automatic block:** pulling back (move 3) while the opponent's blow is
  in reach becomes the block that answers it, `$13` or `$14` from
  `move_block_answer` (`$118F`) (`$2AF2`).

## Graphics

- **Fighters are 3 x 3 grids of multicolour sprites**, sprites 0-2 for one
  fighter and 3-5 for the other, re-used down the screen by the raster
  chain. The gap between the fighters' tops (`$1C`, `$1D`) picks one of
  seven chains (`$32CD`); a gap of exactly `$14` lines has its own combined
  handlers (`$2F02`, `$2F59`).
- **Poses are built in software** (`$3914`-`$3E7F`): for each of the nine
  slots the frame tables at `$7AE0` give a cell number, and the cell's 64
  bytes are copied from `$8000 + 64 x cell` into one of two buffers per
  fighter (`$C040`/`$C280` and `$C4C0`/`$C700`), which are swapped every
  build (`$76,X`). A cell of 0 leaves the slot blank (pointer 0, the empty
  sprite at `$C000`). A fighter facing left is built mirrored through the
  table at `$7E00`, which reverses the four bit pairs of a byte ($01 to
  $40; checked for all 256 entries).
- **Animations** are lists of 4-byte steps (ticks, shape frame, X step, Y
  step) reached through `anim_list_table` (`$7720`), one per move number:
  `fighter_start_anim` (`$2B46`) copies the move into the animation number,
  and `fighter_animate` (`$37BD`) plays it forwards or backwards. X is
  clamped by `$12E9`/`$12EB` for frames below `$3B`.
- **The shadow:** while a fighter is off the ground, the line-`$D9`
  handler draws a row of fixed sprite images from `$D480`-`$DC3F` at Y
  `$DA` (pointers from `$3B5D`); *live*, a jump shows a shadow on the
  ground (`reference/jump-shadow.png`).
- **Backdrops are packed in memory**, never loaded from disk. `$1F3A`
  unpacks backdrop `$AF AND 3` when it changes: `bitmap_unpack` (`$17BB`)
  reads the stream from `$1839` backwards (control byte n < `$80` copies n
  bytes, n >= `$80` repeats one byte n AND `$7F` times, 0 ends) and writes
  downwards from `$F53F`, filling `$E640`-`$F53F`; `unpack_backdrop_colours`
  (`$1849`) reads a nybble stream from `$1841` in three passes (colour RAM
  low nybbles from `$D8C8`, screen high and low nybbles from `$CCC8`), a
  nybble n giving n AND 7 literal nybbles, or with bit 3 set one nybble
  repeated n AND 7 times. Re-implemented in Python, both reproduce the
  play snapshot's bitmap and screen colours byte for byte for backdrop 0,
  and every stream ends exactly on its own header
  (`work/backdrop.py`). 0 Fuji with pagoda and torii, 1 a lake under a
  volcano, 2 a dojo, 3 a Buddha statue.
- **The floor hides data:** rows 17-24 of the bitmap have all four
  colours set to yellow (`$192F`: screen and colour RAM `$77`; `$D021` = 7
  from the NMI), so the RAM behind them (`$F540`-`$FFDC`) holds the speech
  samples.
- **The judge:** at a decision `show_judge_decision` (`$1F93`) puts sprites 6
  and 7 over the seated judge drawn into each backdrop, with a pointer and
  position per backdrop (`$1FFA`-`$2009`). *Live* at the end of a
  two-player game (`reference/judge-decision.png`).
- **Font:** codes `$20`-`$5F` at `$E100`-`$E2FF`, in ASCII order, not
  the ROM's glyphs. Panel text is plain ASCII (`$12BE` `1 PLAYER`,
  `$22A4` `JOYSTICK` `KEYBOARD` `NOVICE ` `10TH DAN`); `DEMO` is written
  with immediates (`$21B3`).

## Mechanics

- **Modes** (`$1EE1`): the attract mode `$1CD2` (both fighters computer,
  levels random 3-11, one demo bout per backdrop), the one-player game
  `$1BA7` (`$AE` = 0) and the two-player game `$1B09` (`$AE` = 1; *live*).
- **Scoring a blow is decided by distance.** A blow is tested once, on the
  frame its pose reaches `move_strike_frame[move]` (`$1204`) and only on
  the tick a step starts (`$88,X`). The distance between the fighters is
  compared with the reach profile for the move and the defender's frame
  (`$121D` facing each other, `$124F` facing the same way): at the profile's
  distance or nearer by up to `$11BD[move]` a whole point, nearer by up to
  `$11D6[move]` a half point, otherwise a miss; `$80` means a defender in
  that frame cannot be hit (`$2B70`-`$2C40`). The backward test is one unit
  narrower (`$2BF4` against `$2C0D`).
- **Fighters facing the same way** (`$2B90` compares `$53,X` with
  `$53,Y`): the profile comes from `$124F`, the distance is taken the
  other way round (`$2C55`-`$2C6D`) and the forward and backward tests swap
  (`$2C76` is the backward test, `$2C8F` the forward one). A forward blow
  then lands on a defender's back; the back kick `$0F` and back sweep `$10`
  land on the front of a defender standing behind the attacker. Every
  blow has both profiles, with about as many hittable frames in each
  (e.g. `$0C` 29 facing, 31 same way). The port in `port/page/rules.js`
  matches `$2B8E` in 262,196 cases (every blow, defender frame `$00`-`$3A`,
  distance -40 to 60, both relative facings, attacker facing either way).
- **Hit reaction by side** (`$2CA8`): a blow on the defender's front gives
  `$16` (falls backwards, frames `$29`-`$2C`), or `$1B` (doubles over,
  `$2D`-`$2F`) for a forward blow `$18`, 7 or `$0C` between fighters facing
  each other; a blow on the back gives `$1A` (pitches forward, `$25`-`$28`).
  The automatic block needs the blow to come at the front: `$2D00` accepts
  a forward blow between fighters facing each other or a backward blow
  between fighters facing the same way, and `$2AF2` leaves out the sweeps
  `$0A` and `$10`. The distance it wants for a backward blow (3 to `$1F`)
  is taken towards the attacker's front, where the blow does not go: of
  the 864 combinations of pose, distance and facing at which the back kick
  lands, `$2D00` accepts none, and of 1,512 for the back sweep, 10. The
  computer asks the same routine (`$2363`), so it answers neither, and
  its plans for them (`$2788`: `$0F` 4, `$10` 7) start only on a kick that
  cannot reach it (`test_stage.js`).
- **Points** (`$12A5`, hundreds, halved for a half point): moves 6, 7,
  `$0D`, `$0F`, `$10` 800; `$0A` 400; `$0B`, `$0C` 200; `$0E`, `$11` 1000;
  `$18` 600. *Live*: a whole point with `$0C` scored 200. The score lives
  only as screen digits (`$CC31`, `$CC41`) and rolls over past 999999
  (`$2100`).
- **One player** (`$1BA7`): four half symbols (`$8A,X`) win a bout
  (`$1D5F`); two bout wins (`$B5`) clear a rank, from NOVICE to 10TH DAN
  (`$B4`, text through `$22C3`); a lost bout ends the game; a draw replays
  it. At time up the fighter with more halves wins, then the one with more
  points (`$BD,X`); a full tie replays the bout. Each unit left on the
  clock adds 100 to player 1's score (`$21DF`). Past 10th dan the
  opponent's level is 7 plus a random 0-3 (`$1C65`) while the text stays
  10TH DAN.
- **Two players** (`$1B09`): four bouts, one per backdrop, on points only;
  the blow's symbol is drawn in the panel (font codes `$21`-`$28`,
  `$1DDE`/`$1DF3`) and cleared when the next exchange starts (*live*: `#$`
  appeared at `$CC2B` after a whole point, then cleared). The judge
  signals the winner at the end (`$1F93`, *live*).
- **The bull** (`bull_round`, `$132C`): after a rank is cleared on the
  Buddha backdrop (`$1C1C`-`$1C24`, `$AF AND 3` = 3). The bull is fighter
  slot 1, its sprites shown directly by pointer (`$5D` = `$40`). It falls
  only to move 7 (down-forward from a crouch) on its strike frame `$0D`
  with the bull `$19`-`$1D` units ahead: 3000 points (`$1383`). If it
  reaches the player first, the player is floored; if it passes without
  a hit, 500 points (`$1406`). *Live* (the stage forced by pokes, so the
  Fuji backdrop stayed on screen): the bull charged and floored an idle
  player (`$C2` = 1, `reference/bull-charge.png`); holding down, then
  down-forward when the bull was 28 units away, felled it at 26 (`$C2` =
  `$80`, 3000 points, `reference/bull-felled.png`).
- **The computer opponent** (`ai_think`, `$22CF`) blocks with
  `$118F[attacker's move]`, starts a scripted plan from `$2788` (nine
  plans through `$2774`), or counter-attacks; picks attacks by distance
  from `$26D5` (facing each other) and `$2725` (same way); against a block
  it picks the blows that block does not stop (`$27A1`/`$27A5`). Eight
  per-level masks (`$27A9`-`$27FC`) set its timing; the level is 0 at
  NOVICE and rises by one with each rank cleared, two bout wins (`$1C2D`). Random numbers:
  `random_next` (`$2589`), shift left and XOR `$1D` on carry, all 255
  non-zero values (checked by computing the cycle); `$99` is stepped every
  frame (`$1AFF`).
- **How the computer answers a blow** (`$237D`, ported in
  `port/page/rules.js` and matched against the game's code for every
  level, blow and all 255 random states): `random AND $9C`; bit 7
  counter-attacks (`$24B1`), bits 4-6 block with `$118F`, a low nibble of 0
  takes move 9 or `$0B` on a second number, anything else starts the plan
  `$2788[blow]` (6->8, 7->2, `$0A`->4, `$0B`->3, `$0C`->2, `$0E`->9,
  `$0F`->4, `$10`->7, `$11`->2, `$18`->6), or blocks when it is 0 (`$0D`).
  Before answering it waits `random AND $AC` passes (`$2363`), zero from
  level 4. Novice counter-attacks 128 times in 255; level 4 blocks 224 in
  255; level 7 starts a plan 240 in 255 and never blocks except the high
  kick.
- **How the computer picks an attack** (`$24B1`, ported and matched the same
  way for every level, both relative facings, opponent standing, crouching,
  low punch, foot sweep and both blocks, and every close distance): facing
  each other, against `$13`/`$14` from `$27A1`/`$27A5`, otherwise
  `$26D5[$73 + $33 + random AND $94]`; `$0E` becomes 2 from level 7, `$0A`
  makes no request below level 2, 7 becomes crouch and plan 5, `$0F`/`$10`
  go through `$2567` (`random AND $A3`: bit 7 turn, `$40`+ walk back, `$20`+
  move 8). Facing the same way, `$2725[$73 + $29 + random AND $94]` with
  only the `$0F`/`$10` step. A low opponent (4, 7, `$0A`, `$10`) swaps the
  move through `$12D0` first. Close range is `$73` from -43 to 20 facing
  each other and -33 to 30 facing the same way (`$241A`, `$2477`).
- **High scores:** one per mode in the panel (`$1299` one player, `$129F`
  two); a five-place table with names and ranks for one player
  (`$146A`-`$17BA`), with name entry by the game's own keyboard scan
  (`$150F`) to song 4. Holding fire at game over skips the table, leaving
  the new entry named `......` (`$1472`).

## Data tables

| Table | Where | What |
|---|---|---|
| `move_end_kind` | `$115D` | what ends each move: back to standing, hold the pose, or walk |
| `move_is_blow` | `$1176` | 1 for the eleven scoring moves |
| `move_block_answer` | `$118F` | the block that answers each blow |
| `move_reach_reversed` | `$11A8` | backward blows `$0F`, `$10` |
| `move_full_window`, `move_half_window` | `$11BD`, `$11D6` | margins for whole and half points |
| `move_strike_frame` | `$1204` | the frame a blow is tested on |
| reach pointers | `$121D`, `$124F` | 25 words each, into the profiles at `$7200` |
| `move_points` | `$12A5` | points per blow in hundreds |
| `ai_low_answer` | `$12D0` | the computer's low version of an attack |
| X clamps | `$12E9`, `$12EB` | by facing |
| `bull_hit_reach` | `$142F` | 59 bytes by player frame |
| `stick_to_move` | `$286C` | 32 bytes, the five port bits |
| reach profiles | `$7200`-`$7711` | 22 x 59 bytes, by defender frame |
| `anim_list_table` | `$7720` | 33 words: lists 1-31 and an end |
| frame tables | `$7AE0`-`$7DA6` | 9 x 79 cell numbers |
| `mirror_pairs` | `$7E00` | bit-pair reversal |
| `cell_page_table` | `$7F00` | `$80` + cell / 4 |

## Sound

- **Music** (`$09A5`, once a frame): three voices, four songs chosen by
  `$FF`: 1 attract mode (`$1CF8`), 2 one-player game (`$1BE5`), 3 two
  players (`$1B31`), 4 name entry (`$1764`), 0 silence. Songs 1-3 loop,
  song 4 plays once. Each voice has an order list (0 stop, 1 n play
  pattern n, 2 i jump, 3 i c repeat) dispatched through `$0D31`; patterns
  hold notes (semitone, octave, length index) and instrument changes
  (`$80` + n); 25 instruments with pulse-width and filter modulation from
  three triangle LFOs and voice 3's oscillator and envelope (`$0D3C`-`$0EB2`).
- **The music is tuned for an NTSC machine:** the note table (`$0D15`-`$0D20`,
  high byte 1) is slightly flat of equal temperament at 1,022,727 Hz, by
  at most 5.4 cents (D sharp), and 65-70 cents flat at the PAL 985,248 Hz (computed from the table with
  the formula in `c64-reference`), so this PAL release plays two-thirds
  of a semitone flat.
- **Speech:** a one-bit player (`speech_irq`, `$311A`) toggles the SID's
  master volume between 15 and 0 on each CIA 1 timer B interrupt, the
  next period coming from the table at `$0200`/`$0300` indexed by the
  sample byte. Every raster handler first passes a pending CIA 1
  interrupt to the speech player. `$CF` non-zero skips speech (DEL).
  The time from one flip to the next is 9 cycles per unit of the period
  plus about 108 (*live*, cycles between speech interrupts against the
  period used). Four samples (`$F540` table), started by `speech_say_0`
  to `_3` (`$3158`-`$316A`):

  | Sample | Bytes | When | Started at |
  |---|---|---|---|
  | 0 | 227 | the defender is hit by a forward blow other than `$18`, 7 or `$0C`, and falls (reaction `$16`) | `$2CE7` |
  | 1 | 790 | the defender is hit by `$18`, 7 or `$0C` (reaction `$1B`) or by a backward blow (reaction `$1A`); the bull hits the player | `$2CDC`, `$2CF2`, `$13B7` |
  | 2 | 858 | every attack, as its animation starts (moves flagged in `$1176`) | `$2B54` |
  | 3 | 266 | a floored fighter reaches frame `$2C` or `$28`, the last of the two falls (animations `$16` and `$1A`), on a new step; the bull's charge begins, once the last sample has ended | `$29E9`, `$141F` |

## Oddities

- **A trap on CIA 2 timer A.** After a scoring blow `blow_reaction` reads
  `$DD0E` (`$2CAE`), a register the game never writes; if it is non-zero
  the routine pushes two bytes and jumps into the animator, unbalancing
  the stack. *Live*: with `$DD0E` set to 1 before a blow, the CPU ended at
  `$0201` and the screen filled with garbage; without it, play went on.
  Why the check exists is not known.
- `$216E`/`$2169` read fighter 0's half/whole flag `$6E` for both fighters
  where `$206C` uses `$6F` for the second; it affects only the points
  tie-break.
- `$2661` (computer plan 7) compares against `$0053,Y` with Y = 14, and
  `$2646` (plan 8) stores to `$9D` without X.
- `$2593` loads most per-level parameters into shared zero page, so with
  two computer fighters (the attract mode) fighter 1's level sets both.
- Short tables: `$27CD` has 11 entries for 12 levels, `$27FC` 4.
- `$67,X` is written at four places and never read.
- Never reached: `$3754`, `$379A`, the speech entries for samples 4-7
  (`$3170`-`$3185`), the routine at `$12ED` and `JMP $1AED` at `$115A`.

## Findings of 26 December 2026

- **The flying kick is tested twice.** Its list has the strike frame `$0A`
  in two steps (4 ticks, then 1), the only blow with more than one. Each
  step's start is a test (`$88,X`), the second 4 units farther on, and
  `$6E,X` keeps the last that lands. Begun 12 or 16-18 units from a
  standing opponent it is a whole point, at 13-15 a half
  (`test_stage.js`, every distance from 2 to 32).
- **Turning round.** Back and fire held for 7 passes or fewer: the turn
  `$12` is played back. 8 to 27: the spinning kick `$11` is entered and
  reversed, and `$2AA8` turns the fighter at its end. 28 or more:
  it is held, and `$15` brings him back facing as before
  (`test_stage.js`).
- **Two plain tactics** (`port/test/tactics.js`, 1,000 exchanges a rank,
  Novice to 10th Dan, exchanges won in a hundred). The low kick thrown
  from 6 units or nearer: 86 82 71 76 77 66 97 96 78 86 95. The back kick
  from 12 or nearer, the back turned: 96 78 59 65 63 52 95 48 63 69 90. In
  the low kick's wins over the 6th, 7th and 10th Dans the computer was in
  the flying kick 930 times in 967, 695 in 960 and 755 in 946.
- **The tie-break's mistake is met in ordinary bouts.** `$2169` and
  `$216E` use the white fighter's last grade (`$6E`) for both. Of 420
  one-player bouts of random play that ran out of time, 50 were level on
  halves and 6 of those were judged on points that were wrong. Three are
  on Discoveries.
- **Pictures the game never shows.** Frames `$4D` and `$4E` (pointers
  `$40`-`$47`, `$4F`) are a karateka with the right hand raised and with
  the blow struck; `$D200` is a plank, `$D2C0`/`$D300` the plank cracking
  with splinters, `$D340`/`$D380` and `$D240`/`$D280` its two halves. That
  this was a board-breaking scene is a reading of the pictures. None of
  these pointers was on the screen in 9,000 frames of games with bulls,
  and nothing found in the code produces them. Frames `$43`, `$47`,
  `$49`-`$4B` (the bull) are in no animation either, and `$E5C0` is a
  piece of its back.
- **The pieces.** The fighters' 59 frames fill 305 of 531 slots with 254
  cells; 25 cells are in more than one frame.
- **A bout's length.** On the page's clock, which keeps the C64's pace
  (`test_play.js`), three bouts of random play lasted 33.2, 32.8 and 45.2
  seconds from 30 to 0, bows and falls included; eight between two
  computers at 4th Dan, 38.8 to 53.4.
- **Why the low kick does worse against the 8th and 9th Dans:** their wait
  before attacking (`$27C1`: 7 and `$0F`, against `$7F` at the 6th and
  `$3F` at the 10th). With the 8th's set to `$7F` it wins 96 in a hundred
  instead of 78 (600 exchanges).
- **A crouch** (frame `$0C`) can be hit only by 7, `$0A`, `$0B` and `$10`
  from the front.
- **The computer's shortcuts:** it writes the move it wants (`$63`), blocks
  included, and turns the fighter itself when the turn is drawn (`$23BD`
  on), in 8 passes against 14 on the stick.
- **The bull** cannot touch a fighter in the frames of a somersault
  (`$142F`); one forwards, begun with the bull 30 to 60 units off, lets it
  pass for 500 points.
- **`$2000`-`$2001`** hold `$58` and `$46`, the judge's X for backdrops 2
  and 3 (the disk's `m.prog`). The listing had them as an undefined gap
  until this day, so the Play tab, started from the listing, showed no fan
  there.

## The Play tab's port

`play.html` is the game written again in JavaScript, 203 functions on the
game's own memory (`port/src`), with none of the game's code on the page.

- **In step with the game.** `port/test/lockstep.js` runs it beside the
  game's code on the kit's C64 from `$1AED`: at every pass of the exchange
  loop (`$1AA3`) all of RAM but the stack page, colour RAM and the
  registers written to the video chip and the SID are the same. Fourteen
  kinds of session: the demonstration, one and two players on sticks and
  on the keyboard, a winner through the ranks, a loser, the bull felled
  and not, bouts out of time and level, fighters at every height, names
  typed, ranks past 10th dan, the computer at every level.
- **What the sessions reach:** 5,186 of the listing's 5,367 instructions.
  The rest are code nothing calls (`$12ED`, `$1990`, `$251E`, `$3170`,
  `$3754`, `$379A`), the trap on CIA 2's timer A (`$2CB3`), and rare cases
  held one routine at a time on 3,000 random states each
  (`port/test/routines.js`): a score going round past 999999, every place
  in the high-score table, a voice that stops.
- **The start** needs the speech periods back at `$C700`-`$C8FF`, where the
  disk's `m.prerun` loads them (512 of 512 bytes equal to `$0200`-`$03FF` in
  the listing): the listing's memory is a moment of play, in which the
  sprite buffers have overwritten them, and started without them the game
  copies the buffers over its speech table.
- **The pace.** Each routine costs its cycles on the game
  (`port/scripts/time-routines.js`). In the demonstration's first 6,000
  frames the page made 5,433 passes and the C64 5,442.
- **The picture.** Of 305 frames of the demonstration on which both held
  the same poses, 296 were the same in every pixel below the panel, and
  the other nine differed on two lines at most, where a sprite is moved a
  few cycles apart.
- **The shouts.** Over 900 frames the volume was switched 10,124 times on
  the C64, 599.0 cycles apart on average, and 10,128 times on the page,
  599.2 apart.
- **The filter** of songs 2, 3 and 4 follows voice 3's envelope (`$D41C`,
  source 3 of instruments 24, 18 and 21); no instrument uses the
  oscillator, source 4.

## The listing's error rate

- **Sample 1** (31 October 2026): seed 20261031, drawn from the 884
  comments in `symbols.json`, in two strata: 60 of the 605 hand-written
  comments, spread over each annotator's range in proportion to its size,
  and 20 of the 279 comments written to a template (families of eight or
  more with the same opening words: song patterns, instruments, reach
  profiles, shape cells, sprite pointers). Checked by a checker on
  claude-opus-5-5 that wrote none of them; its 13 findings were settled
  against the code, one of them a false alarm (`$26D5`). 12 of the 80 were
  wrong in a detail and none in their main claim: 10 of 60 hand-written
  (16.7 %) and 2 of 20 template (10.0 %), 14.6 % weighted by stratum size;
  95 % interval for 12 of 80, 8.8 % to 24.4 %, a lower bound on the true
  rate. What was wrong: lists of writers, callers or clearing sites with
  places missing (`$0059`, `$0063`, `$00B2`); a load cited as the store
  (`$15F6`); "once per frame" for code run once per pass of the exchange
  loop (`$1AFF`, `$2808`); the sprite-collision test read the wrong way
  round (`$2808`); the back kick and back sweep said to land on a
  defender's back when both fighters face the same way (`$124F`, `$7626`);
  a hit-test flag described for one facing only (`$11A8`); the filter
  sweep said only to add (`$0CC2`); a pointer's source table misnamed
  (`$0027`); animation numbers said always to be move numbers (`$7720`).
  All 12 were corrected, with six comments that said the same
  (`$0099`, `$1A7C`, `$1E32`, `$1E44`, `$2B8E`, `$76D7`).
- **Audit 1** (31 October to 1 November 2026): every one of the 884
  comments checked by two checkers on claude-opus-5-5 that wrote none of
  them, one after the other, each on its own range: `$0000`-`$198F`, 442
  comments, 45 corrected; `$1990`-`$FFFF`, 442 comments, 76 corrected, 38
  of them one wording slip repeated over the multiplexer's self-modified
  sprite-pointer operands ("with X = `$20`" where the code loads X from
  `$20`). 121 corrected in all, none wrong in its main claim. The rest
  were of the sample's kinds: lists of writers, callers or readers with
  places missing; cited addresses that were wrong, swapped or
  mid-instruction (`$0200`/`$0300`, `$15F7`, `$2FF2`, `$7720`, which the
  sample's own correction had got wrong); claims true on one path, one
  facing or one level stated as general (`$118F`, `$11BD`, `$11D6`,
  `$27F0`); and what a value or image is (pointers `$40`-`$47` and `$4F`
  are the cells of frames `$4D` and `$4E`, a standing figure no animation
  uses, and not the bull; the crouch restarted by `$2A8F` resumes at its
  fourth and last step). Two comments could not be checked from this
  game's bytes: `$27E4` and `$7E00`, which say they match Fist II's
  tables. A third, `$00CF`, what the loader's menu calls the speech
  setting, was checked against the hand-over snapshot (the text is at
  `$C408` there), and its comment now says where.
- **Sample 2** (1 November 2026, after the audit): seed 20261101, drawn
  from the 884 comments as the audit left them, 41 of the 605
  hand-written over each annotator's range and 19 of the 279 written to
  a template. Checked by the checker of sample 1, which wrote and audited
  none of them, on claude-opus-5-5. 4 of the 60 were wrong in a detail,
  all hand-written (9.8 % of that stratum, 6.7 % unweighted; 95 %
  interval for 4 of 60, 2.6 % to 15.9 %), over the mark of 2 in 60. What
  was wrong: a clearing loop at `$12ED` cited as clearing the sprite
  pointers, though nothing calls it, a line the audit had added to nine
  comments (`$0006`); a store of 0 cited as a store of 1 (`$0088`); a
  high-score place said to be above the first equal or higher score
  where it is below (`$163A`); a hesitation said always to end in an
  attack, which a random value of 0 does not (`$249B`). All 4 were
  corrected, with the eight other sprite-pointer comments that said the
  same (`$0002`-`$0012`).

## Live tests

| Test | How | Result |
|---|---|---|
| Hand-over | stopping checkpoint on `$1AED`, then a store watch on `$FFFE` | entered by `SYS` from BASIC; `$1943` installs the vectors |
| Raster chain | `frame.py capture` | seven handlers and their lines |
| Option keys | key presses in the attract mode, screenshots | F1, F3, F5, F7, DEL, fire on ports 1 and 2 as above |
| Stick table | each of 16 inputs on port 2 in a two-player game, `$61` read | every entry of `$286C` as tabled |
| Clock | exec checkpoints over 250 frames; frames between changes of `$B2` | per-frame code 250, loop 195; 50 or 60-66 frames per unit |
| Scoring | whole point with `$0C` at a distance of 12, two players | 200 points, symbol drawn then cleared |
| Bull | stage, wins and halves poked; blow landed; then crouch and down-forward at distances | bull charges and floors; felled at distance 26 for 3000 |
| Judge | one point, clock run out in warp | judge sprites shown at the end of the two-player game |
| `$DD0E` trap | `$DD0E` = 1, then a scoring blow | crash to `$0201` |
| Backdrops | Python re-implementation of both unpackers | byte-identical to the snapshot |
| Players byte | `$AE` read in a two-player game | 1 |

## Checks behind the pages

- **The demonstrations** on How it works, Controls, Discoveries, and
  Graphics run the Play tab's port (`port/src`, `port/page/runtime.js`) on
  a stage (`port/page/stage.js`) that leaves out the bow, holds the clock
  and puts the fighters where the page wants them. `test_stage.js` checks
  the stage, and the tables and pictures drawn from `port/page/rules.js`,
  against the port. `pages-browser.js` drives all five tabs in Chromium,
  wide and on a phone.
- **The bull** was played through in the emulator: holding down and adding
  forward with the bull 28 units away felled it at 26.
- **The loading picture** and the loader's shout: `test_loading_picture.js`,
  `test_loading_shout.js`.
- **The tunes** (Music and speech): the game's own driver (`$09A5`) on the
  kit's 6502 simulator in the page, over the music's bytes as loaded.
- **The shouts:** the volume stays where it is for 9 cycles per unit of the
  period, plus about 108 for the interrupt (measured in the emulator).
- **The tuning demonstration** plays a phrase of its own on plain waves, at
  the frequencies the table gives with each clock.

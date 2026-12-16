# R Type — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. A fact
marked *port* was also run: the port (`port/`) does it, and the port and
the game stayed byte for byte the same through 25,000 passes of the main
loop (`port/test/t-battery.js`).

## Build

The original Electric Dreams release, TOSEC "R-Type (1988)(Electric
Dreams).tzx" (SHA-256 `5942fe28...`, `orientation.md`). Side 1 is the
BASIC loader and SpeedLock 4, which loads the engine and hands over at
$61A8; side 2 holds the eight levels, each an 18-byte header and its data,
read by the game's own loader at $8F1F. No version string or build
number is stored anywhere in the game (string sweep, below).

Each level's two blocks take 41 to 58 seconds of tape, the gaps
included: the loader's pulses are 566 and 1,131 T-states for a 0 and a 1
bit, against the ROM's 855 and 1,710, a third shorter (the tape's own
timings, `work/rtype.tzx`, blocks 37-66).

## Memory layout

| Thing | Where |
|---|---|
| Screen | $4000-$5AFF; the playfield is rows 0-19, the panel rows 20-23 |
| Bit-reversal table (keys_6_0 reads Sinclair's port through it) | $5D00-$5DFF, built by start_game ($85FD); $5D00-$5D01 are then written over by the sound effects' copy, which ends two bytes into it |
| Sound effects 21-30, copied from $7EE2 by start_game | $5B64-$5D01 |
| Column buffer, the ship's shots, ring and reflecting lasers, explosions | $5E00, $5EB4, $5EE4/$5FA5, $5F00/$5F34/$5F68, $5FC1 |
| Back screen: rows 0-19 of the playfield, laid out as the screen is | $6000-$77FF; texts and tables fill the parts of its last third that rows 20-23 would take ($7080-$70FF, $7180-$71FF, ... $7780-$77FF) |
| Tape header buffer while a level loads (18 bytes) | $6000-$6011: the level's digit at $600D, its length at $6010 |
| Colour buffer: the playfield's 20 rows of attributes | $7800-$7A7F |
| Variables of play | $7A80-$7AFF (scroll $7A82-$7A8F, attack $7A90, ship $7AA0-$7AB9, weapons $7ABA-$7AE6) |
| Font: 59 characters of 8 bytes, codes 35 to 93 | $7B00-$7CD7 |
| Best pilots: nine places of 17 bytes | $7CD8-$7D80 |
| Character map: a byte for each character of the playfield | $7E00-$807F |
| Map of characters shown | $8100-$837F (the credits' code and text live there until play) |
| Interrupt table (I = $84, 257 bytes of $83) | $8400-$8500; every interrupt goes to $8383, a jump to frame ($BE23) |
| Alien records: 28 slots of 9 bytes | $8501-$85FC |
| Engine code, among its tables | $7080-$C4AD (the main program from $85FD) and $F87C-$FFA1 (the sound, the score's printing and the level loader) |
| Sprites of the ship, the Force, the beam, the logo, shots, explosions | $A5F7-$BC66, their table at $BC67 |
| The level: header, sprites, tiles, map, attack table, alien types, paths, code | $C4AE up to $F859 (level 1, the longest, 13,228 bytes) |
| Technical specification picture (shown once, then loaded over) | $DD18-$F817 |
| The sound's tables: notes, commands, effects | $FB66-$FE02 |
| Stack | $FF94-$FFFF (start_game moves it to the top of memory) |

## Timing

- Interrupt mode 2, 50 a second: frame ($BE23) counts $7A8A on and runs
  the five timer slots at $BE60 (slot 0 the stars every third frame,
  slots 1-3 the sound's three channels, one a frame, slot 4 the title's
  stripes). *port*
- The main loop ($8649) runs every routine of play once, then waits
  until the frame counter $7A8A reaches 3 ($868C): a pass takes three
  frames at least. *port*. In play on level 1 a pass took 3.7 frames on
  average, over 200 passes from five moments (*live*, `port/test/t-page.js`),
  and 3.78 from the level's start to the scroll's stop at the boss (2,937
  passes in 11,105 frames, seed 1; *live*). The pages give 3.78.
- The scroll moves the background one pixel a pass (scroll_pass, $8979):
  the pass counter's low three bits are the pixel, and every eighth pass
  the map moves a character. Sprites are drawn a character at a time.
  *port*

## Controls

- read_controls ($8B06) jumps through ($74FC), set from the table at
  $778C by the controls chosen ($74FB): 1 the keys 1-5 ($8B0A, port
  $F7FE), 2 six defined keys ($8B14, the table at $7780: left, right, up,
  down, fire, the Force), 3 a Kempston joystick ($8B19, port $1F), 4 the
  keys 6-0 ($8B2D, port $EFFE). The result, at $74FA: bit 0 left, 1 right,
  2 down, 3 up, 4 fire, 5 the Force (SPACE, from $7794, except with keys
  defined). *port*
- find_kempston ($73EC) reads port $1F up to 255 times; if any reading
  has a low bit set, no Kempston interface is assumed and its choice is
  not offered ($7A8B). *port*
- On the title fire on any control set chooses it (choose_controls,
  $C011); ENTER defines six keys first (title_keys, $BF92). *port*
- CAPS SHIFT with 1 pauses (pause, $8B77, interrupts off: no sound, no
  frame count); CAPS SHIFT with 2 goes on. *port*

## Graphics

- Screen drawn from the back screen at $6000 and the colour buffer at
  $7800, copied each pass. The character map ($7E00) holds, for each
  character of the playfield, 0, a sprite's number, or $DC up for
  background; collisions are tested on it (map_cell). *port*
- A sprite picture is a run of character cells, row by row: a colour
  byte and eight bytes of pixels, or the one byte $36 for an empty cell
  (each level's sprite table, header +$0F). *port*
- Font ($7B00): codes 35 to 93, the letters and digits in ASCII order.
  The game draws its own signs in the other places: $23 ™, $24 !, $25 a
  life's ship, $26 ©, $27 an apostrophe, $28-$2B four pieces of the best
  pilots' ship, $2C-$2E comma, dash and full stop, $2F a spark, $3A-$3E
  and $40 the beam meter's pieces, $3F &, $5B a blank (a space is drawn
  with it), $5C a left arrow, $5D a mark. So the credits' `#` reads ™,
  `&` reads © and `?` reads & (credits_text, $81A9; read from the font's
  picture). A text ends with the character that has bit 7 set.

## Mechanics

- Alien slot ($8501 + 9n): +0 hit points in bits 0-5, bit 6 fires, bit 7
  a bullet out; +1/+2 its place on its path; +3 column, +4 row; +5 its
  moving routine (bits 0-3) and after-routine (bits 4-7); +6/+7 its type's
  record; +8 the next path, bit 7 hit this pass. *port*
- Alien type record (each level's types table, header +$13): +0 the
  routines (low nibble moving, high nibble after); +1 hit points in bits
  0-5 ($3F cannot be destroyed), bit 6 it fires; +2 its explosion (high
  nibble: $10 a shrinking ring, $20 and $30 stars, $40 a cloud, 0 none)
  and its score (low nibble, the table at $70DC: 1-9 score 100-900, 10
  scores 1,000, 11 scores 5,000, others nothing); +3 on, path addresses,
  a high byte of 0 ending the alien and $FF starting the list again. A
  record of five bytes whose last two are equal and below $80 takes the
  paths of the type they name. *port*
- A path is pairs of a sprite number and a move; a move of $80 or more is
  the last step. *port*
- Attack table (header +$01, and one for each checkpoint): five bytes an
  entry, the map column, tile column and pixel at which it acts, then an
  alien type and its place, or $63 and a command: 1 stops the scroll, 2
  starts it, 3 names the next slot, 4 sets how many bullets may be out, 5
  ends the level, 6 plays a sound. attack_table ($8FDD) waits at an entry
  until the map reaches its column. *port*
- add_score ($C23F) adds d to digit e of the score, counted from the
  right (1 the units). An alien's score is added by explode_alien. *port*
- Power-ups (collect, $98BD): 400 points, then by kind: 3 the reflecting
  laser, 4 the ring laser, 5 the counter-air laser ($7ABD = kind - 2, the
  Force a level up to 3); 6 only a flash on the ship ($7A98 = $30,
  counted down by appear_flash) and 600 more: the ship always moves a
  character a pass, and nothing reads a speed; 7 homing missiles;
  8 a bit above (below if the upper one is there); 9 a bit below. Each
  level's own code drops them where a carrier is destroyed. *port*
- Lives: five ($7AA0, new_game_setup $86A9); an extra life at 50,000 and
  every 100,000 after (check_extra_life, $FDA5). After the last life, up
  to five continues ($72CB) from the level's restart point with a new
  score, each taken with fire while a count shows 9 down to 0
  (continue_game, $8BE8: B runs 10 to 1 and big_digit draws the digit
  B - 1). *port*
- The lives counter's address is built, not named, in the three
  routines that set it, take a life from it and test it: new_game_setup
  ($86AB), kill_ship ($91F6) and life_lost ($9278) each load $79A0 and
  INC H; no other instruction pair in the nine listings builds an
  address so. kill_ship also loads B and C ($91FA, $91FC) and loads both
  again at $9208 before use (play_effect, between, takes only HL).
  draw_panel ($C48D) and show_score ($FDAA) name $7AA0. A NOP at $91FE
  kept five lives and five continues through six crashes on level 1
  (*live*, the seeded player, 5,093 frames); a RET at $91F5 lost no life
  from level 1's start to its stop (*live*, 10,720 frames), and
  reset_screen writes the NOP back at every life's start. *port*
- Checkpoints: as the map column reaches one of the level's three
  ($C4B1-$C4B3), the restart point moves to eight columns before it
  (checkpoints, $C2D6). *port*
- Bosses: boss_killed ($C19C) ends the level ($7A8F), stops the scroll,
  starts the explosions, and makes the ship unkillable and unable to fire.
  Level 8's boss is destroyed by the level's own routine at its tenth hit
  on the eye ($7DF9, $F07F), which moves the attack table on to $E82C at
  map column $3D. *port*
- Random numbers (random_byte, $C05D): the low five bits of the next byte
  along memory, from the pointer at $7ACD, that has any. boss_killed sets
  the pointer to $0000, and the dying boss's explosions (boss_explode,
  $C0FC, up to 256 tries a pass) walk it to between $04D6 and $3423 in the
  eight boss sessions; levels 7 and 8 take their random aliens from it
  too, so on those levels the numbers come from the ROM past $0100.
  *live*
- The refresh register R is the other source: the stars ($BEDB, $BF36);
  the aliens that send out aliens on levels 1, 4 and 7 (l1_move_14,
  l4_move_14, l7_move_13: one of two kinds); level 3's core
  (l3_move_10: one of four, $26-$29); level 5's alien rows (l5_move_8)
  and boss cells (l5_move_9: picture and attack). clear_actors, run when
  a life is lost, clears the random_byte pointer at $7ACD with the rest
  of $7AA1-$7AF5. *port* (the page takes R from the game's count of
  instructions it cannot keep; `play.html`, Differences)
- After level 8 the level digit turns '9' (level_end, $C25E): the ship
  cannot be lost, the end message flies in as an alien (level 8's type
  40, sprite $20), and the attack table's command 5 at map column $52
  ends it; then level 1 loads again. *port*

## Data tables

| Table | Where | Holds |
|---|---|---|
| Score by kind | $70DC | a word for each kind: the digit's place for add_score and the amount; kinds 1-11 score 100 to 900, 1,000 and 5,000, kinds 12-16 nothing |
| Explosion frames | $75DD | the pictures of the three explosions in turn: a shrinking ring, stars, a cloud |
| Best pilots | $7CD8 | nine names and scores, 17 bytes each; at load: BOB PAPE 100000, MAK, D JOLLIFF, K JEFFREY, R HYLANDS, J SMART, SUSAN H, H CLARK, P HURN |
| Sprite table (engine) | $BC67 | four bytes for each of sprites 1 to 111: width and height in characters, and the picture's address |
| Interrupt slots | $BE60 | five slots of five bytes: routine, switch, count, reload |
| Level header | $C4AE | restart column and attack table, three checkpoints and their attack tables, the sprite table, the map's base, the types table, the moving and after-routine tables |
| Notes | $FB66 | 49 notes from low to high: how many times the speaker moves in each quarter of the note, and the delay between moves |
| Effects | $FC0B | 35 sound effects, the address of each one's commands: 1-20 after the table, 21-30 the copy at $5B64, 31-33 in each level's own block, 34 at $72E8 |

## Ports

The game reads and writes these ports and no others: no AY sound chip
port, even on a 128K machine.

| Port | Use | Where |
|---|---|---|
| $FE in | the keyboard: keys_1_5 ($8B0C, $F7FE), keys_6_0 ($8B2F, $EFFE), the defined keys ($8B71), pause ($8BA6), scan_keys ($BF5B, every half-row), title_keys ($BF94, ENTER); the tape's EAR bit in the loader ($8F32, $8FA7) | engine |
| $FE out | the border black ($8150, $86F6, $FE94); the beeper's bit 4 in the sound (notes $FAA2, noise $FB52); the loader's border stripes ($8F2C, $8FB7): red and black on the lead-in tone, blue and black on the data, from the mask it writes into its own code at $8FB4 | engine |
| $1F in | the Kempston joystick: find_kempston ($73F1), kempston ($8B19) | engine |
| $7FFD out | once, $30, at the hand-over ($61C4): on a 128K machine the 48K ROM paged in and paging locked | hand_over |

The loader's last 16 bytes, $8FBB-$8FCA, are never run: the end of
another version of its edge routine, which took the border colour from
the refresh register (`LD A,R`, $8FC1).

## Text

The string sweep (`kit/cpu/strings.py`) finds the game's texts in the
engine only; no level holds text. They are in the ASCII order of the
font: PRESS A KEY FOR ($7080), PILOT STAND BY ($70AC), MISSION OVER
($70BD), HI SCORE ($7180), LOADED OK ($719E), STOP TAPE ($71A7), START
TAPE ($71B0), REWIND SIDE 2 THEN PRESS ANY KEY ($7280), SEARCHING FOR
($72A0), ERROR IN LOADING ($72AE), PRESS FIRE BUTTON ($72CD), BLAST OFF
AND STRIKE ($7480), PRESS FIRE TO PLAY ($74A9), 'ENTER' SELECTS KEYS
($74BB), © 1987 BY IREM CORP. ($74CF), ENTER YOUR NAME PILOT ($74E3), TODAY'S BEST PILOTS ($7580),
GAME PAUSED ($C49A), and the credits ($81A9, 474 bytes). Level 8's end
message is a picture, not text (sprite $20).

## Sound

- The beeper only: three channels each run by an interrupt slot, one a
  frame, so each plays every third frame (channel_1-3, $F8E8, $F8F8,
  $F908). A channel steps through an effect's commands (sound_step,
  $F913, commands at $FBEB); a note toggles the speaker in loops whose
  length its voice writes into the code ($F952, $F963, $F975). *port*
- The noise effect plays bits 3 and 4 of the ROM's bytes from $0EFF or
  $1EFF downwards. *port*

## The listing's error rate

A sample of 65 of the listing's 1,161 comments, drawn with seed 1215 (60
written by hand and 5 from the commonest template), checked by
claude-opus-5-5 with no part in writing them: 10 wrong, all in a detail
(15.4 %, 95 % interval 8.6 % to 26.1 %; 11.0 % weighted by the strata).
They were: the continue count (9 down to 0, not 10 down), the hit list's
limit (14 between clears, not a frame), the homing missiles (one climbs a
row, the other keeps the ship's row), colour_block's comment (a fragment),
a level 1 boss part's explosion (moved a column left, not a hit taken),
the explosions drawn before the aliens (so they cover the aliens), power-up
kind 6 (a flash and 600 points, no speed-up), "moved and drawn on odd
passes" (moved every other pass, drawn every pass), "at its second step"
(once on its second path), and level 7's first block of paths (it named
types whose paths lie further on). One doubt was measured and did not
hold: the random walk stayed inside the ROM, reaching $04D6 to $3423 after
a boss. All 10 were corrected, with every other comment saying the same
thing (eleven "odd passes" in all, the "speed-up" on the other seven
levels and in collect, three routines that skip a path by moving on the
path number, the level paths split at each stretch no type uses, the
bouncing shots' two comments, and the 10th pilots
record's end byte, $7D81, moved out of the missile paths). The sample is
over the mark, so an audit is recommended.

## Live tests

- Every level loaded from the tape on the kit's 48K machine and played
  (`scripts/route.js level N`). *live*
- The port and the game, byte for byte, in 13 sessions of 1,500 to 3,000
  passes: the credits, each control set, the pause, the continues, a
  best pilot, every boss destroyed and the next level loaded, and level
  8's end going on to level 1. *live*

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game.
The pages say only what the reader is looking at.

### play.html

- `test_play.js`: the page's port in lockstep with the game built from
  the listings, every byte the same at the start of every pass, through
  the credits, each level loaded and its boss destroyed, the game over,
  a continue, a best pilot and level 8's end going on to level 1; and
  the page's own machine loading every level from the blocks it carries.
- `port/test/t-battery.js`: 13 sessions from moments saved in `work/`,
  1,500 to 3,000 passes each, against the game on the whole ROM.

### how-it-works.html

- `test_how_it_works.js`: every sound the page plays made again by the
  game's own play_effect and frame interrupt on the kit's 48K machine,
  edge for edge; the moment of play (screen and character map) made
  again from the hand-over with the seeded player (seed 4, 500 frames).
- The pass's 3.78 frames on level 1: the whole run from the level's
  start to the stop, as measured for the C64 version tab (below).

### levels.html and discoveries.html

- `test_levels.js`: the game's four column builders run on the kit's
  Z80, with the reversal table start_game makes (and spoils), against
  the page's drawing of every character of every map column of every
  level; and the sprite drawer against the game's for every sprite of
  every level in all four ways of drawing it. The Discoveries map's red
  pixels are where the game's spoiled table and the intended one draw
  a character differently.
- The mirror bug on level 1's first screen: the kit's 48K machine
  running the game's code shows the empty line at row 16, column 14.

### graphics.html

- The sprites through `test_levels.js`, as above. The aliens move along
  their own paths from the listings; the loading picture is blocks 11
  and 13 of side 1 (`media.json`).

### index.html

- The scroll picture: the game's own code from level 1's start on the
  kit's 48K machine, with RETs at $91F5 and $95A5 so the ship neither
  dies nor fires, run to map column 40, once as it is and once with a
  NOP at $8910 (seven PUSH HL, as the book's page assembles); rows 12 to
  19 of the screen, through `port/test/lib.js` (atLevel(1), runFrames).
- Pape's printed SCROLL (page 91) against update_screen ($8842-$8978),
  instruction by instruction: the same but for the eighth PUSH HL. The
  page's other two DO 7 loops match seven copies in the game.

### c64.html

- `test_c64_page.py`: each quoted instruction against both listings,
  every link into the C64's listings and pages, the scroll figures, the
  map figures and the attack lists' counts per level.
- The Spectrum's scroll steps: the game's own code from `work/l1-start`
  with a RET at $91F5 and the seeded player (seed 1), counting the frames
  between changes of the pass counter $7A89 until the scroll stops
  ($7A8E): 2,937 steps in 11,105 frames; five seeds took 219.0 to 227.1
  seconds. The C64's: scroll_side ($34FB) moves a pixel every second
  frame, 404 characters from $0201 = $27 to stage_end_column, 6,464
  frames, read from the code.


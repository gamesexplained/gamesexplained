# Encounter — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

No build identifier or version string exists in the image. The program
is Novagen's C64 release (the title screen says © 1984 NOVAGEN SOFTWARE
and BY PAUL WOAKES), in a copy someone has changed: Novagen's 1984
cassette (the Ultimate Tape Archive's Encounter!.tap, loaded in VICE on
12 November 2026) differs from it in code in two places, the level keys'
branch at $9CE6 and a call at $9FF9 (see Loading). The image carries a cartridge-style signature: $8000-$8003 hold the vector $9C3E twice and $8004 the text CBM80, so a hardware RESET restarts the game instead of returning to BASIC. In this copy the "only levels
already reached" test at $9CE3 is followed by two `NOP`s where the
cassette has its branch, and seven bytes at $9FF9 that the cassette
holds as a call read `KSTA:*` (see Oddities). The loader residue at
$097D is the cassette's own loader, left in memory (see Loading);
nothing in the game references it.

## Memory layout

| Thing | Where |
|---|---|
| Loader relocation stub (dead after boot) | $0960-$097C; residue $097D-$0A5F |
| Per-object working tables (32 or 96 entries each) | $1400-$17BF, see Data tables |
| Small runtime block copied at init from $3E00-$5FFF | $1E00-$3FFF (only $1400-$17FF and the $2xxx twins are used) |
| View character buffer A, sky half / ground mirror | $4000-$47FF / $4800-$4FFF (`$D018` = $80 / $82) |
| View character buffer B, sky half / ground mirror | $5000-$57FF / $5800-$5FFF (`$D018` = $94 / $96) |
| Play screen A: status row 0, view rows 2-17, console rows 18-24 | $6000-$63E7, sprite pointers $63F8 |
| Play screen B (view rows only) | $6400-$67E7, sprite pointers $67F8; sprite images at $6700 (gun sight), $6740 (ground strip) |
| Title screen, prebuilt, with hidden data in rows 5, 7, 13, 20-21 | $6800-$6BE7 (`$D018` = $AE) |
| Game-over screen, prebuilt | $6C00-$6FE7 (`$D018` = $BE) |
| Sprite images (scenery, saucer) | $7000-$77FF, pointers from $8F40 |
| Character set: fonts, console, logo | $7800-$7FFF |
| Scene records, sound loops, object arrays, maths tables, level tables, score, zero-page image, shape scripts | $8000-$9BFF, see Data tables |
| Init, title, game start | $9C00-$9FFF |
| Main loop, enemy state machine, warp, spawning, scoring | $A000-$AA6F |
| Console lights, enemy behaviour dispatch, end of pass, death, game over, obelisk collision, player shots, hit test, shape renderer | $AA70-$B19F |
| Frame swap, ground mirror, raster interrupt chain, per-frame timers, multiply, turning | $B1A1-$B507 |
| Player movement, object motion, bearing and range, view list, drawing order, BCD score | $B508-$B8E0 |
| Status digits, scene apply, scenery sprites, stargate rectangle, random, joystick, edge tables | $B8E1-$BDFD |
| Never written (emulator fill pattern) | $BDFE-$BFFF, $C000-$CFFF |
| Zero page $02-$A1 | game variables, initialised from the image at $8B00 by $9C43 and again by $9E82 (see Data tables for the map) |

`$01` = $36 throughout play: BASIC ROM out, KERNAL and I/O in. The
KERNAL is used for `IOINIT` at init and `SCNKEY` on the title screen
only. VIC bank 1 (`$DD00` = $96).

## Timing

PAL machine; the emulator was set to PAL and the game checks for it
($9DEC, see Oddities). The seven-stage raster chain runs once per frame
(309 hits in six seconds, live), but the main loop does not: it waits
at $A181 for raster line $C0 (192), and one pass of the loop takes two
frames. *Live:* a non-stopping checkpoint on $A04C counted 500 passes in
1,000 frames at the start of level 1, so the game world steps 25 times a
second; with several shots in flight a pass sometimes takes three frames
(the frame counter $1B advances by 3). Every count the game keeps in the
main loop is therefore in passes, not frames: lifetimes, the fire lock,
the enemy countdowns and the fire-script delays. The CIA interrupts are
disabled ($9F16), so there is no timer tick. Frame counter $1B advances
in the line-194 stage ($B45F), once per frame; $58 counts its wraps (256
frames, about 5.1 s) and is reset by a kill, a shot or a pause. Colour
blending flips each frame between the two nibbles of a colour pair
($B467), a 25 Hz flicker. Player turn steps are 2 units on the first
pass and then $25 per pass (10 at level 1) out of 2048 for a full circle
($B4D8). Player shots live 24 passes ($ACB6); the fire lock is 8 passes
($5C); a destroyed enemy's fragments and explosion colours run off the
lifetime of object 24 ($83F8).

## Controls

Joystick in control port 2, read at $BC31 from `$DC00` with the data
direction register cleared. Bits 0-3 are up, down, left, right and bit
4 is fire, all active low; the nibble goes to $6D and the fire bit to
$6E. Up moves forward ($B508), down moves in reverse ($B56C, a 180°
heading flip at the same speed), left and right turn ($B4F0/$B4D8);
diagonals therefore turn while moving. Fire launches a shot ($ACB6) when
$AE allows it, $69 is zero (no gate phase) and the fire lock $5C has
expired; holding fire repeats. During the attract demo ($71 ≠ 0) the same
routine replays a script of (joystick byte, pass count) records from
$7400 instead of the port.

Keys are scanned by the KERNAL `SCNKEY` on the title screen and read as
matrix codes from $C5: F7 (3) starts, F5 (6) cycles skill ($62: 0 EXPERT,
1 ADVANCED, 2 NOVICE, the default), keys 8..1 (table at $6931) select the
level. Joystick fire also starts a game from the title ($9D13). In play,
$9E23 reads keyboard column 0 directly: F1 ($EF) aborts to the title
($A118), and SPACE (row scan at $A12A) pauses; the pause loop at $A13B
ends on any joystick direction, not on SPACE.

## Graphics

**A text screen with a hardware-drawn horizon.** The whole picture is
character mode. The raster chain repaints `$D021` at lines 16, 66, 121,
125, 128, 130 and 194 from zero-page colours ($BB, $BC, $BD, $BE, $AD),
giving a black status band, the sky, a three-line horizon gradient, the
ground and a black console, without any pixels for the sky or ground.
Lines 66-194 are shown in multicolour text mode (`$D016` = $18) and the
rest in hi-res.

**Objects are composited into characters.** Every object has 32
pre-scaled scripts per family ($9600/$9700 pointer tables, index =
family × 32 + size) that describe it row by row as runs of solid fill
cells and edge cells. The renderer ($AD76) writes fill cells as one of
four fixed characters ($00/$20/$40/$60, textures 00/55/AA/FF) and builds
every edge cell as a freshly allocated character ($B035 hands out codes
$80, $A0, $C0, $E0, $01, $21, ...) whose eight rows are composed from
2-pixel-pair AND masks and OR patterns ($BC85/$BD05) picked by a profile
row table ($8FC0 or $9800). The bitmaps go into the character buffer for
the frame being drawn. An edge cell that already holds a dynamic
character is edited in place, which is how a nearer object paints over
a farther one inside one cell. *Checked:* a port of $AD76, $AEDB, $B053
and $B035 on the tables from the image, given four objects (obelisks at
size steps 30, 28 and 25, and a shot, family 1, at size step 0, texture 2),
rebuilds screen rows 2-9 and all 15 characters of the play snapshot byte
for byte; the unique match for each object came from a search over every
shape and horizontal position. Codes not allocated in a frame are never
cleared: in the snapshot, every byte of $4000-$47FF outside the 15
allocated characters and the four fills equals the shape-script byte at
$2000 + offset, the copy the init left behind when it moved the scripts
from $3E00 down to $1E00.

**Double buffering and a free reflection.** Frames alternate between
screen $6000 + characters $4000 and screen $6400 + characters $5000 ($08
bit 0, $B1A1). After the objects are drawn, $B1EC copies screen rows 2-9
into rows 17-10 with every code EOR $FF and writes a byte-reversed copy
of the allocated characters into the +$800 charset; the raster stage at
line 130 switches `$D018` to that copy. The ground half of the view is
therefore the sky half upside down, and every object has a reflection
for the cost of a copy.

**Sprites.** Sprite 0 is the radar blip, placed by a polar-to-cartesian
conversion at $AB21 and clamped to the scanner box. Sprite 1 is the gun
sight, fixed at X $A0, Y $6D, expanded both ways. Sprites 2-7 are the
scenery: a horizon hill strip (sprite 2, Y 109) and clouds, each with
four images ($8F40) chosen from bits 9-10 of the view heading and
scrolled against it ($B9A5), which is what makes the horizon turn. The
main loop places them at $A18B, after the frame is drawn and just before
$1A shows it, so they always match the heading the frame was drawn at.
Sprites 24-31 in the object table are explosion fragments (objects, not
hardware sprites). No sprite is multicoloured.

**Console.** Rows 18-24 of screen $6000, drawn once. The three lamps on
each side are five colour-RAM cells at columns 7-11 and 28-32 of rows 19,
21 and 23, recoloured by $AA70: row 21 turns yellow (7) when a saucer
launches and back to orange (8) when it is gone; row 23 turns light blue
($0E) when a saucer fires for $12 passes; row 19 alternates red and pink
(2/$0A) while a homing missile is live.

## Hardware register census

Every access to the I/O page in the code disassembled so far (5.8 KB of
code at the time of the sweep; re-run when the burn-down finds more).
Each `?` in the last column is a work item: the routine it belongs to
and the feature it serves.

Registers never touched are as telling as those hammered: no `$D01C`
(sprite multicolour), so every sprite is hi-res; no `$D00x` sprite
positions for sprites 0 and 1 other than the fixed writes at $9F31/$9F36
and $9E04-$9E09, so they are set up once; no `$D01E` (sprite-sprite
collision), only `$D01F` (sprite-background) at $9D70 and $9E1F; no
`$DC04`-`$DC07` timer writes in the game proper (the only ones are in the
loader residue at $09B2), and `$DC0D = $1F` at $9F16 disables every CIA1
interrupt source, so the raster chain is the only interrupt in play; `$DD00` is written once at init ($9C56).

| Register | Meaning | Accesses | Where | Routine / feature |
|---|---|---|---|---|
| `$D002` |  | sta ×1 | $9F36 | ? |
| `$D003` |  | sta ×1 | $9F31 | ? |
| `$D004` |  | sta ×1 | $B9CF | ? |
| `$D005` |  | sta ×1 | $B9EB | ? |
| `$D006` |  | sta ×1 | $9E04 | ? |
| `$D007` |  | sta ×1 | $9E09 | ? |
| `$D010` | sprite X MSBs | sta ×2 | $9E0E, $BA00 | ? |
| `$D011` | control 1 | sta ×1 | $9EE2 | ? |
| `$D012` | raster compare | lda/sta ×9 | $9F11, $A181, $B30F, $B340, $B366, $B38C, $B3B2, $B3DC, $B40D | ? |
| `$D015` | sprite enable | sta ×3 | $9D95, $9E11, $B93C | ? |
| `$D016` | control 2 | sta ×3 | $9DA7, $B328, $B3F7 | ? |
| `$D017` | sprite Y expand | sta ×2 | $9E14, $B937 | ? |
| `$D018` | memory pointers | sta/stx ×5 | $9CCD, $9DDD, $B325, $B3C8, $B3F2 | ? |
| `$D019` | IRQ status | sta ×8 | $9F1E, $B314, $B345, $B36B, $B391, $B3B7, $B3E1, $B412 | ? |
| `$D01A` | IRQ enable | sta ×2 | $9D98, $9F21 | ? |
| `$D01B` | sprite priority | sta ×1 | $9EE7 | ? |
| `$D01D` | sprite X expand | sta ×2 | $9E17, $B932 | ? |
| `$D01F` | sprite-background collision | lda ×2 | $9D70, $9E1F | ? |
| `$D020` | border colour | sta ×2 | $9DD5, $9FEE | ? |
| `$D021` | background 0 | sta ×8 | $9DD8, $B300, $B32D, $B357, $B37D, $B3A3, $B3CD, $B3FC | ? |
| `$D022` | background 1 | sta ×2 | $B471, $B497 | ? |
| `$D023` | background 2 | sta ×2 | $B46C, $B48E | ? |
| `$D027` | sprite 0 colour | sta ×1 | $9F27 | ? |
| `$D028` | sprite 1.. colour | sta ×1 | $9F3E | ? |
| `$D02A` | sprite 3 colour | sta ×1 | $9E1C | ? |
| `$D400` | voice 1 freq | sta ×6 | $9CEC, $9D8F, $A010, $A0A9, $ACDB, $B54B | ? |
| `$D401` |  | sta ×6 | $9CEF, $A013, $A0AC, $ACDE, $B43C, $B54E | ? |
| `$D402` |  | sta ×1 | $A02C | ? |
| `$D403` |  | sta ×1 | $A037 | ? |
| `$D404` | voice 1 control | sta ×10 | $9CF4, $9CFC, $A01E, $A0B6, $A0BB, $ACE8, $ACED, $B441, $B558, $B55D | ? |
| `$D405` | voice 1 AD | sta ×4 | $A0B1, $ACE3, $B423, $B553 | ? |
| `$D406` | voice 1 SR | sta ×2 | $9DA2, $A023 | ? |
| `$D407` | voice 2 freq | sta/stx ×2 | $A0EE, $A1C7 | ? |
| `$D408` |  | sta/stx ×2 | $A0F1, $A1BD | ? |
| `$D409` |  | sta ×1 | $A02F | ? |
| `$D40A` |  | sta ×1 | $A03A | ? |
| `$D40B` | voice 2 control | sta/stx ×4 | $A0FB, $A100, $A1B5, $A1D1 | ? |
| `$D40C` |  | sta ×1 | $A0F6 | ? |
| `$D40D` |  | sta ×1 | $A018 | ? |
| `$D40E` | voice 3 freq | sta/sty ×2 | $A1CA, $A1E2 | ? |
| `$D40F` |  | sta/stx ×4 | $A165, $A1C2, $A1DF, $B45C | ? |
| `$D410` |  | sta ×1 | $A032 | ? |
| `$D411` |  | sta ×1 | $A03D | ? |
| `$D412` | voice 3 control | sta ×2 | $A1B8, $A1E7 | ? |
| `$D414` | voice 3 SR | sta ×1 | $A01B | ? |
| `$D417` | filter resonance/route | sta ×1 | $A040 | ? |
| `$D418` | volume/filter mode | sta ×2 | $9D9D, $A045 | ? |
| `$DC00` | CIA1 port A (joystick 2 / key columns) | lda/sta ×3 | $9E2A, $A131, $BC31 | ? |
| `$DC01` | CIA1 port B (key rows) | lda ×2 | $9E2D, $A134 | ? |
| `$DC02` | CIA1 DDR A | sta ×5 | $9CC5, $9D59, $9E25, $A12C, $BC2E | ? |
| `$DC0D` | CIA1 interrupt control | lda/sta ×2 | $9F16, $9F19 | ? |
| `$DD00` | CIA2 port A (VIC bank) | lda/sta ×2 | $9C4F, $9C56 | ? |

## Text and character sets

The game runs in VIC bank 1 ($4000–$7FFF) with one text character set and
draws all its text in a private alphabet. Neither font is in screen-code
order, so a byte search for PETSCII or screen-code text finds nothing.

**Small font, character set at $7800** (`$D018 = $8E`, `$8F`, `$AE`, `$BE`:
the same character set with the screen at $6000, $6800 or $6C00). Glyphs are 7 pixels wide with a blank
eighth column:

| Code | Glyph |
|---|---|
| $00–$09 | digits 0–9 |
| $0A | space |
| $0B | full stop |
| $0C | © |
| $0D–$26 | letters A–Z (A = $0D, Z = $26) |
| $27 | a right-hand vertical bar |
| $28–$7F | scenery patterns (clouds, horizon, dither) and shapes; not text |

**Wide font, same character set, codes $80–$CF.** Every character is a
pair of adjacent glyphs, left half then right half, so text in this font
occupies two screen cells per letter and is always at an even code:

| Code pair | Glyph |
|---|---|
| $80/$81 … $92/$93 | digits 0–9 (digit n = $80 + 2n, $81 + 2n) |
| $94 | blank (single cell) |
| $96/$97 | a dotted leader, as in SCORE . . . . |
| $98/$99 | © |
| $9A/$9B … $CC/$CD | letters A–Z (letter n = $9A + 2n, $9B + 2n) |
| $CE, $CF | blank, and a vertical bar |
| $D0–$EF | console panel: blocks, corners and the light and radar frames |
| $F0–$FF | diagonal and solid fills, used by the ENCOUNTER logo |

Both tables were derived by rendering the glyphs from the snapshot at
$7800 and reading them, then checked by decoding the title screen at
$6800 (BY PAUL WOAKES, © 1984, NOVAGEN SOFTWARE, SCORE, LAST SCORE,
HIGH SCORE, EXPERT ADVANCED NOVICE, F5 NOVICE, F7 BEGIN GAME) and the
status row of the play screen at $6000 (`0000000 L1 E15 54`), which read
correctly.

**The view rows use their own character buffers.** `$D018 = $8E` and
`$8F` both select the character set at $7800 (bits 3-1 = 7). The raster
interrupt switches the 3D view rows (2-17) to `$D018 = $80/$82` or
`$94/$96`: screen $6000 with characters at $4000 (sky half) and $4800
(ground half), or screen $6400 with $5000 and $5800, a double buffer
picked by bit 0 of the pass counter $08 (incremented at $B1A1). Those characters are built
every pass by the column drawer ($B053/$B10D) from the column-shape
tables at $9800-$9B80, and the ground half is the sky half reflected: the
screen rows are copied 2..9 into 17..10 with the codes EOR $FF and the
charset is byte-reversed into the +$800 copy ($B1EC). The block at $7000
is not a character set at all; the sprite pointers at $63F8 point into it
and into $6400-$67FF ($6700 the gun sight, $7280 a saucer disc).

**Stored text.** The title screen ($6800–$6BE7) and the game-over screen
($6C00–$6FE7) are kept as complete, pre-built 1000-byte screens in the
wide font and shown by switching `$D018`; there is no separate string
table for them. The only small-font strings are the three skill names,
8 bytes each, at $84E2: `  EXPERT`, `ADVANCED`, `  NOVICE`. A sweep of
the whole RAM image for runs of five or more characters in either font
found nothing else that reads as words (the other hits are ascending or
descending byte tables that happen to fall in the letter range).

## Mechanics

**Objects.** 96 slots indexed by X: 0 player; 1, 4, 5 player shots; 2
the current enemy; 3 the stargate; 6 a marker used for the radar
conversion; 7 the warp-in flash; 8-23 enemy shots (and warp spheres);
24-31 explosion fragments; 32-95 the 64 obelisks. Each has a state
($83E0: 0 inactive, $FF permanent, else a lifetime counted down every
pass by $B584), a type/shape byte ($8440: bits 7-5 family, bits 1-0
texture), an 11-bit heading ($84A0 octant, $84C0 fine), a speed ($17A0)
and a 24-bit X and Y position ($8260/$82C0/$15C0 and $8320/$8380/$15E0).
$B5A1 turns heading and speed into a velocity through the quarter-sine
table at $8900; $B65D adds it.

**The plain.** A 256 × 256 torus in high-byte units: positions wrap, and
the bearing code works on the 16-bit difference, so everything is seen
the short way round. Obelisks sit on a 32-unit grid; $8A00 is a 16×16
map from grid cell to obelisk index, used by $AC30 to stop shots and
enemy shots and by $B50C to stop the player: a move is refused when the
nearest object in the travel direction is within $43 units ($90), and
the game plays a bump noise ($B53F).

**Bounces.** When $AC30 finds a shot in an obelisk's cell with a range
code below $4F, it puts back the high and middle bytes of the position
from before the move (not the low byte) and turns the heading. With H
the shot's heading and B the bearing of the shot seen from the obelisk,
both in 2048ths of a circle, the new heading is H + 1028 + 4 × ((B − H)
mod 512). A head-on hit (B − H = 1024) comes straight back, 0.7° off
reverse; an offset of δ turns the shot by 4δ where a mirror would turn
it by 2δ, and the multiplier wraps every 90°. *Live:* the formula,
computed with a port of $B6A2/$B729, gave the recorded new heading for
all 69 bounces in six recordings (the five below and 2,500 passes of the
attract demo).

**Seeing.** Each pass $B77F walks every object, culls to a ±$60 box,
computes bearing and logarithmic range ($B729/$B766 via the reciprocal
table $8500, arctangent $8600 and hypotenuse adjustment $8700), and
builds a view list ($1460) sorted nearest-last ($B829). $B86C draws it
far to near so nearer objects overwrite. The size index comes from
range through $8800.

**Enemies.** Between enemies ($A28A) a countdown $4D (random 8-39
passes, $A962) spawns the next: a homing missile ($A3A5) when $33 says
one is pending, when the clock $58 reaches 24 (24 × 256 frames), or one
time in four while a saucer flag is set; otherwise a saucer ($A42C), which
warps in for 48 passes ($78) before its handler starts. Saucer type $7A
is random in 0..2×level-1 (16 types at level 8), except that the first
two spawns after a level-up are the two newly unlocked types ($9E). Each
type has a fire script at $8C00 and one of four behaviour routines
($AAB5 table); a saucer leaves when $58 reaches 24 ($A5F2). $58 counts
256-frame periods ($B465) and is cleared by the level reset at the start
of a level and after every death ($9FD4), a kill ($A8B4), a missile's
spawn ($A3D7), the warp ($A728) and leaving the pause ($A14D).

- *Fire script.* Pairs of (delay, spread) from $8C00 + $8C00[type],
  ended by $FF and a restart offset. $A97A fires when the delay $5E has
  run out: the pair's delay goes into $5E, so it is the wait *after*
  that shot, in passes. $A99A takes the first free slot 8-23, gives it
  lifetime $30 (48 passes) and speed $A6, and heads it along the saucer's
  bearing to the player ($2F:$39) plus twice the spread byte, in
  2048ths; with bit 7 set the spread is random within the low bits,
  centred.
- *Default handler* ($A5D6, types 0-4, 6, 8, 10), a cycle of four phases.
  Move: $44 (0-63 passes) counts down at the speed $8F00[X]. Wait: $45
  (8-40 passes) counts down with the speed set to 0. Aim, types 0 and 1
  only: a rising tone as $91 falls by 4 a pass from $FF to the threshold
  $92 = $8FC0[X]. Shoot: $47 is set and the script runs, the saucer
  standing still, until the script reaches its $FF; then the attack
  count $46 goes down and, if it is not yet 0, a one-pass wait and
  another aim and shoot follow, otherwise $A693 rerolls. A reroll takes
  X = $3B − 0..3 (difficulty), sets $44, $45, $92 and the speed, and aims
  the course at the player when a random byte is below $68C8 ($30, one
  time in 5.3), otherwise at a "random" heading built from one random
  byte used for both the octant (its low three bits) and the fine angle,
  so only 256 of the 2048 headings can come up.
- *Script fire* ($A5C7, types 9, 12, 14, 15): the script runs every pass
  while the saucer moves and rerolls as above; it never waits or aims.
- *Burst fire* ($A563, types 5, 11): $45 starts at 0 and is decremented
  first, so it counts down from 255 passes while the saucer wanders,
  choosing a new course with X = $3B whenever $44 runs out. At 0 it calls
  the script step 16 times in one pass, a fan of 16 shots (type 5: from
  22.5° left to 19.7° right in 2.8° steps), and removes itself without
  scoring.
- *Permanent fire* ($A70D, types 7, 13): only the script step. The speed
  cleared at spawn is never set, so the saucer never moves.
- *Homing missile* ($A7F0): each pass its heading is the bearing to the
  player. While its range code $31 is at or above $40 (far) it adds or
  subtracts a turn $37 (up to 45°), switching side ($38) every 1-64
  passes ($36), so it weaves; inside that range it flies straight in.
  Its speed is set at launch ($A3BF) to $8E00[X] plus the skill's
  player speed $68, so a player driving straight away from it at full
  speed is closed on at the table speed alone.

**Saucer looks.** Every saucer type is object type $42 (shape family 2);
the type only picks the colour pair $A7 from $8CE0 (77 3F 7F DD FF 33 7D
3D, then the same eight again), so types 8-15 look like types 0-7. The
missile is $62 in the pair $33. Enemy shots are $22 and share $D023, the
saucer's pair.

*Live:* five recordings of level 1 (saucer types 0, 5, 7 and 9 forced at
$A441, and a forced missile), 1,200 passes each, read at $A04C every
pass and checked against ports of $B5A1, $B6A2/$B729 and the handlers:
every enemy and player shot velocity equals $B5A1 of its heading and
speed (8,778 shot-passes, the demo included); every new enemy shot has lifetime $30, speed $A6 and the heading
above; every saucer course change took its speed (and, for $A5D6/$A5C7,
$92) from one difficulty row and was either aimed or one of the 256
one-byte headings; the permanent-fire saucer never moved; all 675
missile passes, the demo's included, matched the weave-or-straight rule. The standing player
was hit three times by type 9 in 1,200 passes, twice by type 5's fans
and five times by missiles, the fifth ending the game; types 0 and 7
never hit it.

**Hits.** $AD26 tests an object against the player by bearing and range:
range under $80 is a hit, over $C0 a miss, and in between a hit only if
the bearing jumped by $57 or more between passes (the object crossed the
player). Player shots are tested against the enemy at $A894. A kill
($A8B2) awards 500 for a missile or (type+1) × 100 for a saucer (table
$8BB0), paid level times over ($A1 at $AAC8), decrements the enemy count
$8BA8 (BCD, rolled 10-19 per level at $AA8F), spawns 8 fragments and, at
zero, opens the stargate and adds a shield.

**Shields.** The count is the wide-font digit at $6026/$6027: "S4" at the
start ($9F89), plus one at the last kill of a level, capped at 9
($A91D), minus one on death ($ABDC). Death ($AB9A) flashes the screen,
then restarts the level through $9FA4; a zero count goes to
$ABED, which moves SCORE to LAST SCORE on the title screen, updates the
high score, and shows the game-over screen ($9C5C).

**Stargate and warp.** The gate is object 3, placed at the last enemy's
X ($A2A1) for $F0 passes. Flying into it ($A4EC, tested with $AD26)
starts the warp ($A713): the scene switches to the warp colour block
($63 = $80), speed ramps by $A5 toward the level's top speed ($A7E8),
and spheres appear in slots 8-23 every three passes. After about four
256-frame periods the level completes ($A798): the level digit
increments and $68CB records the highest level reached. Missing the gate
returns to play with a new enemy count ($A552); no shield loss was found
on that path, and a sphere hit uses the same death routine as a missile.

**Levels.** Level n selects scene record n ($8010 + $63, 16 bytes to
$AB-$BA: the $D022 colour pair, the five band colours, the view's
character colour and sprite enable/expand; levels 2, 4 and 7 have a
black sky, the others a coloured one) and a 64-byte scenery record
($9840 + $63 × 8: sprite Y positions, image pointers, positions). The
level index counts down: level 1 is $70, level 8 is $00, warp is $80.
The level digit on the status row ($6014/$6015) is written from $63 each
time an enemy is set up ($A34E), so a level picked with a number key
shows L1 until the first enemy is set up, 51 passes in.
Skill ($62) picks a column of the eight parameter tables at $8F80
(difficulty base $3B, player speed $68, player-shot speed, enemy-shot
speed $A6, collision threshold $57, $4F, turn rate $25, warp bonus $A9);
column 3 is the demo.

## Data tables

Addresses are where the code reads them in the play snapshot. Object
arrays are indexed by object number (0-31, obelisks 32-95 where the
array is 96 long).

**Object arrays**

| Table | Length | Holds |
|---|---|---|
| $83E0 | 96 | state: 0 inactive, $FF permanent, else passes left |
| $8440 | 96 | type: bits 7-5 shape family ($00 obelisk, $20 shot, $40 saucer, $E0 gate), bits 1-0 texture |
| $84A0 / $84C0 | 32 | heading octant (0-7, clockwise from +Y) and fine angle; entry 0 is the player's view heading |
| $8260 / $82C0 / $15C0 | 96 | X position high, middle, low |
| $8320 / $8380 / $15E0 | 96 | Z position high, middle, low |
| $17A0 | 32 | speed; entries 24-31 fixed at $10 |
| $1600 / $1620 / $1640 | 32 | X velocity, three bytes |
| $1660 / $1680 / $16A0 | 32 | Z velocity |
| $16C0 / $16E0 / $1700 / $1720 | 32 | previous position, restored after an obelisk collision |
| $1400 | 32 | size step this pass (from $8800 by range) |
| $1460 | 32 | view list, nearest last; count in $0F |
| $14C0 / $1520 | 32 | bearing octant and fine bearing this pass |
| $1580 / $15A0 | 32 | bearing seen by the hit test last pass, and its invalid flag |
| $1740 | 32 | logarithmic range code |
| $8460 / $8480 | 32 | set to 3 for every object at game start; no reader found (unknown) |

**Level and scene data**

| Table | Holds |
|---|---|
| $8010 | nine 16-byte scene records copied to $AB-$BA: +0 the `$D022` colour pair, +1 sky, +2 ground, +3 the view's character colour (colour RAM), +4 to +6 sprite expand X, expand Y and enable, +7 to +9 the three horizon lines, +10 to +15 unused. Record index = level index ($70 = level 1 ... $00 = level 8) and $80 = warp. Levels 2, 4 and 7 have a black sky; the other five a coloured one |
| $9840 + index × 8 | 64-byte backdrop record per level: sprite Y positions, image pointers and the heading at which each of four images is chosen, loaded into $8F40-$8F7F by `apply_scene` ($B920) |
| $8F80 | eight 4-byte skill tables, one column per skill (0 expert, 1 advanced, 2 novice, 3 demo): difficulty base $3B, player speed $68, player-shot speed, enemy-shot speed $A6, hit tolerance $57, obstacle range $4F, turn rate $25, warp bonus $A9 |
| $A7E8 | warp top speed per level, $50..$A0 |
| $A7E0 | eight warp-sphere shape numbers |
| $8C00 | enemy fire scripts: start offset per saucer type, then (delay, spread) pairs ended by $FF and a restart offset |
| $8EC0 / $8F00 / $8FC0 | saucer behaviour flags, speed and hover value by difficulty index |
| $8E00 / $8E40 / $8E80 | missile speed and two parameters by difficulty index |
| $8CE0 / $8CF0 | saucer colours by type; explosion colour pairs, from brown/brown to white/white, indexed by fragment lifetime |
| $8A00 | 16 × 16 map from plain cell to obelisk object number (0 = empty) |
| $8BB0 | points by saucer type, 100 to 1600 in steps of 100; $8BAC = 500 for a missile |

**Maths tables** (256 bytes each): $8500 reciprocal, $8600 arctangent,
$8700 hypotenuse adjustment, $8800 range to size step, $8900 quarter
sine. $8D00 scales the stargate rectangle by range.

**Shapes.** $9600 (low) and $9700 (high) hold 256 script pointers,
index = family × 32 + size step. Scripts live at $8FC0-$95BF (wide
profile rows, eight tables of 192) and $9800-$9BFF (narrow profile
rows, interleaved with the backdrop records). Edge cells are built from
the 2-pixel-pair mask and pattern tables at $BC85/$BCC5 and $BD05/$BD45
(32 coverage groups × 4 textures), with fixed fills $BC81 (00/20/40/60)
and textures $BD81 (00/55/AA/FF).

**Sound loops.** $80A0 voice 3 pitch loop; $80C0 selects a voice 1
sequence; $80C8 voice 1 pitch loop.

**Screens and templates.** $8120 is the status row template
(`0000000 L1 E25 S4`) and $8148-$825F the seven console rows; no code
in the image reads them. The depacked image already holds the status
row and the console in the screen at $6000-$63E7 at the hand-over
(`$9C00`). *Live:* from there through the title and 45 seconds of
level 1, a store checkpoint found no writes to the console rows or to
row 1, and only the digits written in row 0. The game shows the screen
it loads, and the templates are copies it never uses. $6800 and
$6C00 are the title and game-over screens. The title screen hides data
in rows the colour table blanks: $68C8-$68CB (heading-alignment chance
$68C8 with its default $68C9, and the highest level reached $68CB),
$6918 the 25 row colours, $6931 the eight level keys, $6939 seven sprite
colours, $6A08 seven `JMP $6A1D` stubs and the `RTS`, and rows 20-21 the
three skill names in the wide font that F5 copies to row 22.

**Sprites.** 64-byte frames at $6400 (radar blip), $6700 (gun sight),
$6740 (ground strip), $6780 (mound) and $7000-$77FF (32 frame slots: saucers
$CA-$CE at three sizes, dome $B0, dot fields $B1-$C9, oval $E6, dotted
hills $EC-$EF which overlap the font at $7B00, and a sphere $CF that
nothing points at). $7400-$76FD, where frames $D0-$DB would be, is not
sprites: it is the attract demo's joystick script, 383 two-byte records
of a joystick byte and the passes it is held, 3,966 passes in all, read
through $72/$73, which the zero-page image sets to $7400. Sprite
pointers are at $63F8 and $67F8.

**Zero page.** $8B00-$8B9F is the image copied to $03-$A1 at init
($9C43) and at every game start ($9E82); $02 is never initialised.
Named variables: $05 next dynamic character; $08 pass counter, whose bit 0 picks the buffer; $0F view
count; $12 object screen X in pixel pairs; $1B frame counter, $58 its
256-frame wraps; $1D voice-1 countdown; $23-$25 turn steps and rate;
$2D object ahead; $31 range to the enemy; $33 missiles pending; $3B
difficulty (ramps to $3F); $43 collision threshold; $4D spawn countdown;
$5C fire lock; $62 skill; $63 scene index, $66 last applied; $68 player
speed; $69 gate/warp phase; $6D/$6E joystick nibble and fire; $6F-$73
demo replay state; $70 random seed; $71 demo flag; $7A saucer type; $7B
fire-script offset; $83 gate entered; $A3/$A4 state vector; $A5 warp
progress; $A8 selected level; $AB-$BA current scene record; $BB-$BE
resolved band colours; $F7/$F8 shape script pointer.

## Sound

SID voices are driven directly, with no music player: the raster interrupt
steps two pitch tables once a frame, and the main loop writes the chip
where things happen. The minisite's player runs each piece below on the
kit's 6502 from the listing's bytes, and `test_sound.js` holds every write
to the same code run on the whole listing.

| Sound | Voice | What is written | Where |
|---|---|---|---|
| Engine | 1 | noise, freq hi from $80C8 from index $93 = 1: $08, $FF on alternate frames; SR $20. $93 = $80C0[(($6D>>1) & $6D & 5) + 2 if $1C = 0] is 1 for any stick direction, 0 when centred, which leaves $D404 = $01 | $A231, $B415 |
| Your shot | 1 | noise $1414, AD $08, gate restarted; $1D = $0C holds the voice 12 frames, then the interrupt sets AD 0 and the engine (or $01) back | $ACCF |
| Shot hits an obelisk | 1 | only when $1D = 0: $1D = $0C, noise $1414, AD $36 | $A09F |
| Bump into an obelisk | 1 | only when $1C = 0: $1C = $1D = $2C, noise $1414, AD $0A | $B53F |
| Saucer hum | 3 | triangle $11, AD 0, SR $80; the interrupt writes freq hi from $80A0 from index $48: 1 gives 40 30 20 30 (set at $A6B7, moving), $10 gives 40 38 30 28 20 28 30 38 (set at $A637 and $A688, hovering) | $A616, $B444 |
| Warm-up to fire | 3 | $48 = 0, pulse $41; $91 from $FF down 4 a pass, freq = (~$91) × 32 + $0800, so up $80 a pass ($FF is the scratch byte); ends when $91 < $92 ($A8 when observed), then $48 = $10; the shot one pass later | $A64D, $A676 |
| Enemy shot | 2 | noise $1400, AD $08, SR 0, $5A = 7 | $A9BA |
| Enemy shot hits an obelisk | 2 | only when $5A = 0: noise $1414, AD $36 | $A0E8 |
| Saucer destroyed | 3 | voices 2 and 3 off, then noise AD $0B, SR 0; each explosion pass freq hi = ((t*2) & 6) \| $10 for t = $83F8 counting down: $16, $14, $12, $10 | $A8B2, $A14F |
| Homing missile | 2, 3 | triangles, SR $C0; with a = max(range $31, $80), voice 3 = ((~a) \| $80) << 4 and voice 2 = that - ~a: from $0910/$08FF at range $EE to $0F50/$0EDB at $8A | $A3D5, $A811 |
| Death | 1 | noise AD $0B, $1D = $3F; voices 2 and 3 off | $AB9D |
| Stargate | 2, 3 | AD 0, SR $F0, triangle $11; freq hi ((~$75)>>3) + $0F and + $10; $A04F moves $75 by 8 a pass, down as the gate opens and up again at its timeout or when it is entered; a missed gate turns voices 2 and 3 off 34 passes after the timeout ($A55A) | $A2DD, $A04F, $A4CD |
| Warp | 2, 3 | $A722: gates off, AD 0, SR $F0. $A19E with $A5 below $FF: voice 2 off, voice 3 noise at h*h + $100, h = ($A5*$A5)>>8; at $A5 = $FF sawtooth $21 on both, $0800 and $1121 (the low byte is the control value left in A at $A1CA). $A5 climbs one a pass, holds at $FF until $58 >= 4, then falls one a pass to level_complete ($A798) | $A722, $A19E, $A7D5, $A794 |
| Burst-fire saucer | 3 | first entry: $48 = 0, freq hi $30, SR $F0, AD 0; then $45 counts down from 255 passes and voice 3 gets $11 for one pass whenever $45 & $0F = 0 (16 beeps), $10 otherwise; at 0, $A595 sets $1D = $1F and fires | $A563 |
| Level key held on the title | 1 | sawtooth $21 at $0606 (SR $F0 from the title's set-up); $00 when let go ($9CFA) | $9CEA |

The title's set-up ($9D8A) clears every register, writes $D418 = $0F and
voice 1 SR $F0. Each life's set-up ($A00E) sets voice 1 to $1414, SR $20,
pulse widths $0800, $D417 = $08 (no voice routed through the filter) and
$D418 = $0F again, with $93 = $48 = $20 and $1D = 1.

Pass timing, as observed in VICE on 30 October 2026: the main loop makes a
pass every 2 frames on an empty plain and every 3 while an explosion runs;
a missile's passes and the warp's came 1 to 4 frames apart.

## Loading

Novagen's 1984 cassette, the Ultimate Tape Archive's Encounter!.tap
(335,762 bytes, SHA-256
a1f6a9c318dca0814701b09c35575512d6f732c64cc81dbfe1f2e6b086f2d458), in VICE 3.10 on 12 November
2026.

- The screen comes up 41.4 seconds in, printed through the KERNAL
  ($EA20): LOADING ENCOUNTER! in a yellow frame on red, BLOCKS TO LOAD
  with the count 128 at $0673-$0675, and COPYRIGHT 1984 NOVAGEN SOFTWARE
  LTD.; the ROM's upper-case set ($D018 = $15).
- The loader at $098C sets $D400 = $F0, $D406 = $F0, $D418 = $0F, $D404,
  $D405, $D40B, $D412 = 0, then $D404 = $21: voice 1 a sawtooth, gate on,
  attack and decay 0, sustain 15. It reads the tape from CIA 1's FLAG
  interrupt at $0A5E, a bit a pulse, timed with timer A (latch $03F4).
- It waits for $AA and $55, then reads 128 blocks to $3E00-$BDFF. Each
  byte goes to memory ($09F1) and to $D401 ($09F3), the voice's pitch
  high byte. After each 256 a sum byte must equal the block's bytes added
  modulo 256 ($0A01), or it jumps through ($FFFC) ($0A05): forced wrong at
  120 seconds, the machine went through $FCE2 to a blank READY. screen.
  Then it counts the digits at $0673-$0675 down ($0A08-$0A22).
- After the last block two more bytes give the start, $9C00 ($AC/$AD);
  $0A4D waits, $D011 = $1B, and it jumps there ($0A3F). The game copies
  $4000-$5FFF down to $2000 when it starts.
- Timing: the first byte's store came 1.75 seconds after the sound
  chip's set-up; from it to the 32,768th, 117,481,909 cycles (119.2
  seconds). Byte to byte the time fits 311 cycles for each 0 bit and 690
  for each 1 (600 stores from $9323 timed singly; the sum bytes add their
  own time and no store). The count dropped 866,212 cycles after the
  first byte. From the last byte, 1,668,777 cycles to the jump and
  148,107 more to the KERNAL's `STX $D418` (X = 0, $FDC4): the last note
  holds 1.84 seconds.
- The bytes at the jump differ from the listing in 332 places in
  $3E00-$BDFF, besides 1,898 the listing does not hold: game variables
  and tables, $3E00-$3FFF (which the game's copy from $5E00 replaces), and
  two pieces of code: $9CE6 `90 12` where the listing has `EA EA`, and
  $9FFA-$9FFF `02 A2 00 20 70 AA` where it has `KSTA:*`. $8000 and $8002
  load as $48 and the game rewrites them to $3E.
- How it works plays the load (test_loading_sound.js).

## Oddities to settle

- **Seven executed junk bytes.** $9FF9-$9FFF hold `A9 4B 53 54 41 3A 2A`
  between the start-of-game setup and the level-start code at $A000. A
  non-stopping checkpoint on $9FF9 and on $A000 each counted one hit on
  the F7 press, so the CPU runs through them: `LDA #$4B`, then the
  undocumented `SRE ($54),Y`, `EOR ($3A,X)`, `ROL A`. As ASCII the bytes
  read `KSTA:*`. Novagen's cassette loads `A9 02 A2 00 20 70 AA` there:
  `LDA #$02`, `LDX #$00`, `JSR $AA70`, which colours the console's top
  row of lamps (row 19) red as each game starts, before $A000 colours the
  next row orange. The copy has the text written over the call.
- **A raster wait through $CFF9,X.** $9DEC reads `$CFF9,X` with X = $19,
  which is `$D012`, the raster line, while $C000-$CFFF itself is
  uninitialised RAM. The loop spins until the raster low byte reads zero,
  then branches on the previous non-zero value: $F0 or more loops again,
  $30 to $EF continues to $9E02, below $30 jumps through ($F7), which by
  then points at $DBE8 in colour RAM. On PAL the value before a zero is
  $FF (line 255 to 256) or $37 (line 311 to 0); on NTSC it would be $06.
  Tested live with the emulator set to NTSC: the title screen is drawn,
  $9DFF executes once, and the CPU parks at $DBE8 for good (six program
  counter samples over three seconds all read $DBE8). On PAL, $9DFF never
  runs and $9E02 runs once. The game is PAL-only by construction; an NTSC
  machine shows the title and hangs (reference/ntsc-hang-title.png).
  The previous value is kept in $FF, and the loop stores there only what
  it reads, so when the very first read already finds 0 (line 0 or 256)
  the branch judges whatever $FF held before. After a game over that is
  0, from the countdown at $9CAD, and a PAL machine takes the NTSC jump
  to $DBE8: on the kit's C64, stopped at the check after a game over with
  $FF = 0 and its clock moved so that the first read lands on line 0, the
  processor goes to $DBE8. In play the check starts wherever the game
  over left the beam, so it takes the first read landing on one of those
  two lines of the frame's 312.
- **A read past the shape scripts.** Drawing explosion fragments, the
  view's routines read $3EED, two bytes past the one-byte shape script at
  $3EEB (fragment C, size step 0), in the tail that the coverage counts
  as unreferenced and the listing does not hold. What the game holds
  there is not known; run from the listing it is 0.
- **Calls into the title screen.** `JSR $6A0B`, `$6A0E`, `$6A11`, `$6A17`
  land in row 13 of the title screen data, which holds `JMP $6A1D`
  repeated seven times followed by `RTS` at $6A1D. Every one of these
  calls is therefore a no-op. Novagen's cassette loads the same bytes
  there, so the jumps are not the copy's doing. Whether that row once held
  code (a loader hook, a protection check) is unknown.

## Live tests

- 2026-11-02, the kit's C64 model (kit/c64/machine.js) running the whole
  game from listing.json with a scripted stick (test_enemies.js): 6,361
  frames from 27 recordings (each saucer type forced at $A441, a forced
  missile met two ways, levels 1-8 and the warp) drawn again by the
  view routines alone from the recorded object table; screen codes,
  characters, view colour memory, sprite places, colours and pointers
  all matched. Types 0 and 1 forced on level 1 at Novice fired once in
  1,200 passes ($3B = 5); on level 2 they fired 8 and 21 times ($3B =
  $30).

- 2026-09-20, fresh autostart: checkpoints (non-stopping) at $0960 and
  $9C00 hit once each before the title screen: the boot chain in
  orientation.md.
- 2026-09-20, title then F7: $6A0B hit once, $9C5C never, $B2FE (first
  raster stage) 5 times at the title and 309 in the first six seconds of
  play (one chain per frame); $9FF9 and $A000 once each at game start;
  $AD38 not in the first six seconds.
- 2026-09-20, attract demo with hit counters on the mechanic routines
  and the raster stage as control: over about four minutes, 13 saucer
  spawns ($A42C), 2 missile spawns ($A3A5), 10 kills ($A8B2), 113 shots
  ($ACB6), 42 bumps ($B53F), 70205 obelisk tests ($AC30), 483 passes of
  the warp-in flash rectangle ($BA04), 6 deaths ($AB9A), one game over
  ($ABED then $9C5C), 10672 raster frames. After poking the enemy count
  $8BA8 to 1, the next kill opened the gate once ($A2A1), the gate state
  ran 133 passes ($A4EC), the shield digit went up once ($A91D), and the
  warp ran 351 passes ($A713) before the demo's scripted stick flew into
  a sphere; $A798 never ran, so level completion stayed traced. The game
  over came on the sixth death: four shields plus the one awarded, and
  the death that finds the digit already at 0 ends the game ($ABD8).
- 2026-09-20, fresh boot: key 5 on the title then F7 gave $A8 = $30 and
  a status row reading L5 (reference/play-level5-selected.png): any level
  is selectable without having reached it.
- 2026-11-12, Novagen's cassette in VICE, its title screen just after
  the load ($68CB = $70, level 1 reached): keys 5 and 1 held for ten
  frames left $A8 at $70, and no sound; with $68CB set to $30 (level 5
  reached), key 5 set $A8 = $30 and key 8 left it there. The cassette's
  $9CE6 holds `BCC $9CFA` (`90 12`), which ignores a key for a level past
  the highest reached.
- 2026-09-20: SPACE sent through the emulator's key-press tool (the
  matrix tool's SPACE never reached the game) put the CPU in the pause
  loop ($A13B counted 250,000 iterations); a second SPACE left it there;
  holding the stick right ($6D = 7) ended it and play resumed. F1 held
  for two seconds during play returned to the title loop.
- 2026-09-20: holding the stick right for several seconds via
  `vice_joystick_set` port 1 (which drives $DC00) turns the view; a
  screenshot showed a saucer beside a pillar and the enemy counter
  dropped from E15 to E14 after fire was pressed, so a hit scored.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- Tested with the emulator set to NTSC: the title screen is drawn and the processor parks at `$DBE8` for good.

### how-it-works.html

- `test_sound.js` holds every write of every frame to the same code run on the whole listing.
- Play The cassette's screen, recorded in VICE and drawn as the video chip draws it, with the count as it stood at each moment of the load, and the load played through the site's model of the sound chip: the 32,768 bytes in the order the tape brings them, each sounding until the next arrives, for as long as its bits take on the tape.

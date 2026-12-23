# Solomon's Key — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

Bronze run, 2026-12-20/21: facts below come from the orient and sweep
steps (snapshot `work/play-round1.vsf`, hand-over `work/entry.vsf`),
from live emulator observation, from the interrupt-path decode
(`work/irq-check*.py`, `work/stub-test*.py`), and from the coverage
passes of 2026-12-21 (object system, music driver, input readers,
screen drawing, room data, level editor). The code decode is partial
(traced from the entry $080F and the IRQ entry $1569); rows marked
*open* await later coverage passes.

## Build

No version or build identifier string exists in the game's own text (the
string sweep found none). The image is the Dominators crack of the 1987
U.S. Gold release; the crack identifies itself only by its cracktro and
the `DOM` tag in the file name. `game.json` `build` stays empty.

## Memory layout

| Thing | Where |
|---|---|
| Game BASIC stub (line numbered 1001; bytes `1001` + SYS token + `2066`; BASIC's dispatch runs the SYS to $0812) | $0801-$0811 |
| Game entry / init | $080F (`game_init`; the depacker exits to it at $012B; `CLI` at $0823) |
| IRQ handler / NMI handler | $1569 / $1388 (bare `RTI`); hardware vectors $FFFE/$FFFA installed by init at $1373-$1387 |
| IRQ band routines + exit | $1598, $15A5, $15B2, $15BF; exit $157D; band vector tables $1590/$1594; band counter $12 |
| Sprite band copier + tables | $17B0; four 34-byte bands at $062E-$06B5 |
| Frame counter / frame wait | $2F (incremented by band 3); `frame_wait` $13D4, called from $0877 |
| Band-3 per-frame work | object update $15D7, music tick $C135, panel update $1FF3 |
| Object state tables | 16 slots: active flag $0400,X, state $0410/X, $0420/X, type $0430/X, $0460/X, position $04F0/X, phase $0500/X |
| Object dispatch | loop $2900 (from main loop $0864); type tables $2961/$2975 (20 entries, targets $2989-$29DD) and $2927/$293B (20 entries, targets $2A00-$36FF), both self-modifying JSRs; band-3 pass $15D7 iterates the same slots |
| Game code (traced so far) | $080F-$3F6C in blocks; interrupt path $1530-$17EF and $1FF3-$2043; sound code $C135-$C253, $C35E-$C613, $CA78-$CC25 |
| Music tables | tune table $C720 (from music_init $C000), effect pointers $C62D, SFX pointers $CC2A, SFX parameter block $CBF4 |
| High-score data | $0BD6, 10 entries, drawn by highscore_screen $0B51; header BEST PLAYERS $0BAD |
| Attract pointers | $0AAE, indexed by $0E from attract_cycle $0A59 |
| Cell blob | $8000-$941B: 36 records × 143 bytes (13×11 cells); room n uses record room_to_record[n] ($208C, a permutation); offset word table $E1FF |
| Attribute blob | $B6CC: 6 shared records × 143 bytes via record_to_attr $1500; loaded into $059F by room_load $14B8 |
| Room buffers | $0510 cells and $059F attributes, 143 bytes each, loaded by room_load $14B8 |
| Room names | char tables $2044/$2068 (36 bytes each), drawn by room_name_draw $202D; names read 1..30, HI×4, TP, HS |
| Cell lookup | $1C70, via the tables $E144/$E1F4/$E0A8; cell→bitmap pointer table $E365/$E3F4 (143 entries, read by record_pointer_load $1A16); solidity table cell_flags $23C0 (values 1, 2, $0A) |
| Room graphics | cell/mask graphics $941C-$B6CB (185 records × 48 bytes via $E483/$E493); per-cell colours $BB44-$BF99 (185 × 6 bytes via $E54C/$E605); remap table $2600; blitters masked_blit $1B85 and the mask-only copy $1A80 |
| Sprite graphics | video-bank data at $443F-$4BBF and $4C0D-$5FB4 (64-byte sprites; band-table pointers seen live at $4440/$50C0/$5540/$5E40/$5FC0) |
| Level editor | loop $3C03 (from the main loop $085A, gated by $5A≠0 and $13 bit 7); cursor $3C02, value $3C01; key codes $3C7F, handler pointers $3C8D/$3C9B (all 14 read); activation check $0D5C with table $0D72, flag $5A |
| Movement/coordinate tables under the KERNAL | $E6BE/$E74D/$E7CC/$E8AC/$E83C/$E91C (read by room_draw $22AE and object_behavior $2220) — format not yet read |
| Title strings | $0A23 (C) TECMO LTD 1986, $0A3E (C) PROBE SOFTWARE LTD 1987, $0AB2 PLAYERS - ONE, $0AC0 PLAYERS - TWO, $0BAD BEST PLAYERS |
| Messages | $1264 GAME OVER, $1B09 BONUS PRISON, $22A5 TIME UP! |
| Room-name string | $1B16 `ROOM 1-1` (room names are strings; the high-score table shows ROOM 3-1) |
| Name-entry charset | $1B1F-$1B40: the selectable characters for high-score name entry (`!1234ABCQRSTUVWabcdefqrstuv` plus glyph codes $11 and $81-$86), with a per-character table at $1B41-$1B66 |
| Bottom panel template | $182C-$187C (spaces, ROUND n, FAIRY n, $0E/$0F control codes; numbers patched in) |
| Disk-save filename | $3E0A `FRONTSCREENDATA` + `S0:` scratch command; no decoded reader of the string has been found — the save routine is not yet located |
| Credits string | $08DA-$0939, ASCII, a handle + name + contact details; cracker or developer addition, *open* which |
| Video | multicolour bitmap at $6000, colour matrix $4000, video bank $4000-$7FFF ($DD00=$C6, $D018=$09, $D011=$3B, $D016=$D8) — no mode split all frame (frame capture) |
| Sprite pointers | $43F8-$43FF (top of the colour matrix) |
| Depacker residue (crack) | stack page $0100-$0180, identical in entry/title/play snapshots; depacker messages at $CE4A+ ("START OF BLOCK $", "RELOCATED TO $") mark $C000+ as cracker tool area |
| Cracktro | ran at $C000+ with its handler at $C190; partly overwritten by the game's sound code |
| Zero page | heavily used for variables; $0000/$0001 = processor port |

All text is ASCII, NUL-terminated (or space-padded), drawn into the
bitmap by a software font routine — no hardware charset is in use on any
screen reached (title and play are both full multicolour bitmap, frame
captures show zero $D011/$D018 writes). The font renders `()` as the
copyright sign and `-` in `PLAYERS - ONE` as the separator seen on
screen. *Open*: the font routine and glyph data location.

## Timing

A four-band raster interrupt owns the frame; the main loop paces itself
on the IRQ's frame counter. Init (`game_init` $080F) starts with `SEI`,
installs the hardware vectors in RAM at $1373-$1387 (IRQ $FFFE=$1569,
NMI $FFFA=$1388), and enables interrupts with `CLI` at $0823. With
$01=$35 the KERNAL is banked out, so the CPU takes the RAM vectors
directly; $0314 ($EA31, the KERNAL default) is never consulted. The
handler at $1569 saves A/Y/X, reads the band counter $12, loads the band
vector from the split tables $1590 (lo) / $1594 (hi, all $15) into
$10/$11, and `JMP ($10)` to the band routines at $1598, $15A5, $15B2,
$15BF. Each band runs `sprite_band_copy` $17B0 with X = band×34, writes
the next band's raster line to $D012 (band 0→94, 1→148, 2→202, 3→40),
and exits through $157D, which wraps $12 mod 4, acknowledges the raster
IRQ (`LDA #$01; STA $D019`), restores the registers and RTIs. Band 3
additionally runs the per-frame work: `JSR $15D7` (object/animation
update), `JSR $C135` (music tick), `JSR $1FF3` (panel update), and
`INC $2F` (frame counter). The main loop calls `frame_wait` $13D4 (from
$0877), which busy-waits until $2F reaches 2 and then clears it — the
loop syncs to the IRQ, not to the raster. *Live* (`work/irq-check*.py`):
an exec breakpoint at $1569 counts 402-403 hits
per 2 s in play — four per frame at 50 fps; band 3's `INC $2F` at $15CD
counts 100 per 2 s — once per frame; $2F advances ~50 per second on the
title and oscillates 0-2 in play (frame_wait clears it); the NMI handler
at $1388 never fires; $D01A=$F1 (raster IRQ enabled; the write that sets
it is not yet traced) and $D019's raster bit toggles; the I flag reads
clear except when sampled mid-handler. The frame capture
(`work/frame-play.json`) saw the sprite bands switch at lines
41/94/148/203 — one line after the written 40/94/148/202, raster-compare
timing. BMS in the top panel counts down during play (*live*). *Open*:
what the band-3 routines update in detail, and the write that enables
the raster IRQ in init.

## Controls

Joystick port 2 (*live*): left/right walk (player walked ~60 px in 40
frames, and through a dug gap), fire conjures/removes the block in the
facing direction (reproduced from the `fbtest` state: block removed,
player walked into the gap). C= on the title toggles PLAYERS - ONE/TWO
(*live*). FIRE on the title logo screen starts the game; on the other
attract screens it does nothing (*live*). The play-mode input reader is `play_input_read` $1982, called from the
main loop at $0857 (found by a $DC00 load watchpoint, live): it reads
joystick port 2 ($DC00), inverts and masks the five input bits into
$13, merges keyboard bits via `keyboard_merge` $199F (which reads the
matrix state at zero-page $14+ through the tables $19B7/$19BF/$19C7 and
ORs input bits into $13), and edge-detects bits 4-5 against $2D. $13 is
the game's input-state variable. The keyboard side is scanned by
`keyboard_matrix_scan` $19CF (called from the main loop at $0854): it
drives each row through `key_row_selects` $19E7, debounces $DC01, and
stores the inverted columns at `key_matrix_state` $14-$1B (row 7 at $14,
row 0 at $1B; pressed = 1 bit), which `keyboard_merge` reads. The merge
maps, per the c64-reference matrix: RUN/STOP (row 7 col 7) → $13 bit 7,
C= → bit 5, SPACE → bit 4, Z → bit 1, A → bit 0, two row-5 keys → bits
2-3, one entry disabled. The decoded joystick reader $3CB0 belongs to the editor path (called
only from the editor input loop at $3C49): it
reads $DC00, inverts and masks the five input bits into $02, and walks
the bits calling the editor cursor moves and editor_write_cell — the
stick moves the editor cursor, fire writes the cell. The game also scans
the keyboard matrix directly: `keyboard_scan` $3E42 (called from $3C27,
the editor path) walks CIA1 port A row by row, debounces port B, and
returns a key code from the table at $3E85 — which keys map to which
actions is *open*. $DC02/$DC03 DDRs are set at init $1361/$1370. Jump, fire+down
diagonal block, C= fireball: *open* — live probes from
`play-round1.vsf`'s position showed no input response (the player's
position matters; the earlier session hit the same wall), so these need
code reading or a better-placed snapshot.

## Graphics

Multicolour bitmap room at $6000 with colour matrix $4000; status panels
drawn into the same bitmap (no raster mode split). Hardware sprites are
multiplexed across four raster bands per frame by the IRQ band routines:
each band copies its 34-byte table from $062E+band×34 to the VIC
($D015 enable, $D010 X-MSB, sprites 0-3 X/Y to $D000,Y, sprites 4-7 X/Y
to $D008,Y, sprite pointers to $43F8,Y, colours to $D027,Y), with $D015
written $80→$83→$C3→$80 across the bands (frame capture); which sprite
draws which creature is *open*. The raster bit in $D019 is acknowledged
by the IRQ exit each band; the collision bits latch (read $7A in play,
*live*) — how the game detects hits is *open* (not yet read). Lives show
as yellow idol icons bottom-left (five at round 1 start — icons, not
digits). Three slots in the bottom panel (fireball stock, presumably)
*open*.

## Mechanics

Documented in `features.md` with statuses. Confirmed *live*: walking,
fire = conjure/remove block in facing direction, C= players toggle,
attract cycle (logo → bonus-items table → high-score table), BMS
countdown, key visible in round 1. *Open*: key→door transition, which
blocks are removable, fireballs, fairies' effect, invisible items,
extra rooms, what the disk-save routine saves, and which room-cell
values mean which objects.

## Data tables

- Object system: 16 slots with state tables at $0400 (active), $0410,
  $0420, $0430 (type), $0460, $04F0 (position), $0500 (phase). The main
  loop runs `object_update` $2900 (from $0864) over the slots; each
  active object dispatches by type through the split pointer tables
  $2961/$2975 (20 entries, targets $2989-$29DD) when $0500,X ≠ 0, else
  $2927/$293B (20 entries, targets $2A00-$36FF) — both self-modifying
  JSRs ($295B and $291F). IRQ band 3 runs a second pass over the same
  slots ($15D7 → $1618, dispatching on $0420,X ranges), and
  `object_sprite_sync` $16F0 (from the handlers at $1788/$1798) copies
  object state into band 3's sprite table. `object_behavior` $2220
  computes positions from object state plus the movement tables under
  the KERNAL ($E7CC/$E8AC/$E83C/$E91C).
- Screen drawing: `masked_blit` $1B85 ORs masked graphics into the
  bitmap (mask table $CF00, destination advanced one screen row per
  pass); `plot_block` $2327 plots a block at grid column/row with the
  row-pointer table $2394; `room_draw` $22AE (from $1313) reads room
  coordinates from the tables under the KERNAL ($E6BE/$E74D) and plots
  blocks; `highscore_screen` $0B51 draws the high-score table from
  $0BD6; `attract_cycle` $0A59 cycles the attract screens via the
  pointer table $0AAE. Init draws the title box edge (`title_border_draw`
  $096B, column 39) and clears colour RAM and the screen matrix to #$CC
  (`screen_clear` $19EF).
- Record tables under the KERNAL ROM: the cell→bitmap pointer table
  $E365/$E3F4 is described under Room data below; the
  coordinate/movement tables at $E6BE/$E74D/$E7CC/$E8AC/$E83C/$E91C
  that room_draw and object_behavior read are still *open*.
- Sprite enable masks at $E99C-$E9A3 (bytes $01 $02 $04 $08 $10 $20 $40
  $80, read *live*): ORed into the sprite enable bytes by the object
  update routines; game data in RAM under the KERNAL ROM. The bytes
  after ($E9A4-$E9DB: zeros, then an $FF run with $B5 at $E9CB and $7F
  at $E9CF) are typed but *open* — not yet read.
- Data regions the ledger does not track yet: the work list is printed
  by `coverage.py games/c64/solomons-key --live` ("NOT COUNTED") and
  mirrored in `TODO.md`; 62 stretches, 14.5 KB, the largest $E9F7-$FAF2
  (4.3 KB, under the KERNAL — no CPU load or exec seen during play,
  room change or boot, so its readers run in states not yet exercised)
  and $BA26-$BB43 (286 bytes after the attribute blob). The room
  graphics, colour and sprite regions are typed and tracked (see Room
  graphics above).
- Bonus-items table shown in the attract cycle (point values 100 to
  100000, EXTRA LIFE, FIRE, BIG FIRE, FIRE GROWS, SCROLL, EXTRA RANGE,
  DESTRUCTION, TIME x2/x5/50%/100%, FAIRY) — the game's own
  documentation screen; the data behind it *open*.
- High-score default table: ten SOLOMON entries at ROOM 3-1 (*live*),
  data at $0BD6.

## Room data

Rooms are cell grids loaded by `room_load` $14B8 (A = cell-record index;
called from $09DA/$0A60/$0B55/$0D80/$0FA2/$13C9 and the editor loop).
Two blobs hold the data, both in 143-byte records (a 13-column × 11-row
grid) addressed through the same word table at $E1FF (offsets 0, 143,
286, … 35×143):

- Cell blob at $8000-$941B: 36 records of cell values. Room n uses
  record `room_to_record[n]` (table $208C) — a permutation, not the
  identity: the HI rooms 5, 15, 24 and room 30 map to records 27, 29,
  30, 28. *Live*: the room buffer $0510 is byte-identical to record
  `room_to_record[$1C]` whatever room is loaded.
- Attribute blob at $B6CC: 6 shared records of per-cell attributes,
  record `record_to_attr[cell record]` (table $1500, values 0-5), loaded
  into the second buffer $059F; `room_load` also sets $27/$28 from the
  6-byte tables $1524/$152A per attribute record. *Live*: $059F equals
  attribute record 0 while it is loaded.

Cell values: 0 = empty, 1 and 2 = block types, higher values ($04, $0F,
$11, $24, $28, $5B, $5C, $65, $6A, $8E, $9B-$9D, …) = object markers
(key, door, items, creatures); which value is which object is *open*. The 64-byte table `cell_flags` $23C0, indexed by cell value, marks bit 0
for values 1, 2 and $0A only — the solid cells the object collision
probes test (`object_cell_probe` $1C4F adds an (A,Y) offset to the
object position $0410/$0420,X and falls into `cell_lookup`; wrappers
$1C33/$1C3B/$1C5E and $1BED/$1BFB return whether probed cells are
solid). Bits 6/7 of a cell are attribute flags the editor keys 1/2 set;
`cell_graphics` $3DB8 maps cells with bit 7 or ≥ $40 to graphics index
1 and, when $59 ≠ 0, remaps the value through the table $2600.

`cell_lookup` $1C70 converts coordinates (A = column, Y = row+$3A) to a
cell index through the tables $E144 (row map), $E1F4 (row×13) and
$E0A8 (column) and returns the cell byte from $0510,Y; out of range it
returns A=1, Y=$FF. The split pointer table $E365/$E3F4 maps the 143
cell indices to bitmap addresses ($6140-$7B60, 24 bytes per cell,
352-byte row jumps). Cell scanners: $1F0C finds the first cell valued
$04-$08; $1F1E finds $03/$11/$2B/$31 (from the room-start sequence
$126E). `score_add_bcd` $1F39 adds BCD into the score digits at $36,Y.

Room names come from the 36-byte tables `room_name_char1` $2044 and
`room_name_char2` $2068, drawn by `room_name_draw` $202D into the
bitmap at $7DE8: the 36 rooms read **1..30, HI, HI, HI, HI, TP, HS** —
the four HI rooms sit after levels 5, 14, 22 and 30 (the hidden rooms
the wiki describes, and the "HI" levels it warns crash the game), and
TP/HS are the last two records. The main loop advances the room
($1C += $4A) and wraps at 34, so rooms 0-33 are the progression and
TP/HS (34/35) sit outside it; *live*, $1C reads 34 then 35 during the
attract cycle with the room buffer matching record 34 — the title page
and high-score screens live in the room system as the TP/HS records.
How 34 progression rooms map to the documented "33 levels" is *open*.

## Room graphics

Each cell is drawn by `cell_graphics` $3DB8 (X = cell index) plus
`masked_blit` $1B85. `cell_graphics` builds three pointers: $23/$24,
the graphics pointer $E493[cell]<<8 | $E483[cell&$0F] (remapped through
$2600[cell&$3F] first when $59 ≠ 0); $25/$26, the colour pointer
$E605[v]<<8 | $E54C[v] with v the cell value, clamped to 0 when bit 7
is set and to 1 when ≥ $40 (only when $59 ≠ 0); and $29/$2A, the mask
pointer $E493[attr]<<8 | $E483[attr&$0F] from the attribute byte.
`masked_blit` then ORs the 48 graphics bytes into the bitmap in two
24-byte passes (one screen row, $28, apart) through the mask bytes and
the byte table $CF00, and copies 6 colour bytes from ($25),Y to the
colour destination while writing the room's constant colour $27 (set by
`room_load` from $1524) alongside; the mask-only variant at $1A80
copies the mask bytes straight into the bitmap.

The data, all verified live by pointer arithmetic and watchpoints:

- Cell/mask graphics at $941C-$B6CB: 185 records of 48 bytes (two
  24-byte bitmap rows), pointer(v) = $941C+48*v exactly, ending where
  the attribute blob begins. The split tables are graphics_lo $E483
  (16 lo bytes, cycling) and graphics_hi $E493 (185 hi bytes, ending
  exactly at $E54B). The same records serve as graphics (indexed by
  cell value) and masks (indexed by attribute byte).
- Per-cell colours at $BB44-$BF99: 185 records of 6 bytes (two rows of
  three colour-matrix bytes) via colour_lo $E54C and colour_hi $E605
  (185 entries each; $E605+185 = $E6BE, where the coordinate tables
  begin).
- Remap table $2600: 64 entries, identity except entry 49 ($31) → $11.
- Sprite graphics in the video bank at $443F-$4BBF and $4C0D-$5FB4:
  64-byte sprites; the IRQ band tables' pointers land at $4440, $50C0,
  $5540, $5E40 (round 1 play, live) with the blank sprite at $5FC0.
  Exec-watched during play: data, not code. The full sprite set and the
  regions' exact bounds are *open*.

## Level editor

The game carries a built-in room editor. The main loop at $085A calls
`editor_loop` $3C03 when $5A ≠ 0 and $13 bit 7 is set. Each pass loads
the room via `room_load` $14B8 (A = `room_to_record[$1C]`), writes the
edit value $3C01 into the room buffer at the cursor $3C02 ($3C21),
redraws all 143 cells via $3DAA, and reads input at `editor_input`
$3C27: `keyboard_scan` $3E42, dispatching on a key through the code
table $3C7F (14 keys: F1-F4 = $85-$88, N, P, *, F, B, C, space, Q, 1,
2) to handlers via the split pointer tables $3C8D/$3C9B
(self-modifying JSR at $3C46); with no key it falls through to
`joystick_read` $3CB0, which moves the cursor with the stick and
writes the cell on fire. All 14 handlers are read:

| Key | Handler | Effect |
|---|---|---|
| F1-F4 | $3CDD/$3CED/$3CFB/$3D0B | cursor forward / back / down (+13) / up (−13), wrapping at 143 cells |
| N / P | $3D19 / $3D1D | edit value $3C01 +1 / −1 |
| * | $3D21 | write the value into the cell blob at $8000 + record offset + cursor, advance the cursor |
| F / B | $3D89 / $3D99 | next / previous room ($1C ± 1, wrapping at 36), redraw the room name |
| C | $3DA5 | clear $5A (the activation flag) |
| space | $3E2B | erase the blob cell at the cursor (write 0), keeping the value |
| Q | $3E3C | set $3C00 = 1 — breaks the loop at $3C4F into the exit path that clears $13/$30 and runs the screen-restore calls |
| 1 / 2 | $3D43 / $3D66 | set attribute bit 6 ($40) / bit 7 ($80) on the blob cell at the cursor, advance |

The cursor is $3C02 (0-142), the value $3C01; `editor_cursor_draw`
$3F1B converts the cursor to column/row (mod/div 13) for the cursor
highlight. Activation: `editor_activation` $0D5C, called from $08C2 in
the high-score name-entry sequence right after the name input $0F94,
compares the 10-byte name buffer $0D45 against the table $0D72 —
buffer[Y] + Y + $32 must equal table[Y] for every Y — and on a full
match sets $5A = 1; the code that passes computes to `ASSISTANCE`, so
entering ASSISTANCE as the high-score name enables the editor. The
name buffer is the high-score line buffer (default
`SOLOMON...  ROOM 3-1`, digits at $0D57). Activation is code-verified,
not yet exercised live: poking the name buffer during play leaves $5A
at 0 because the check runs only in the name-entry sequence, which
needs a game over first. *Live*: in play $5A = 0 and $3C02 does not
move with the stick — the editor variables are editor-only, and the
play-mode input reader is still unlocated (the object handlers are
largely undecoded). $5A also gates `object_spawn` $37AE (from $2288),
which runs only when $5A = 0. *Open*: what
attribute bits 6/7 mean in play, and whether $5A is ever cleared
outside the editor's C key. The second entry condition is solved:
$13 bit 7 is RUN/STOP (keyboard_merge $199F maps matrix row 7 column 7
to bit 7; c64-reference matrix), so the editor activates by entering
ASSISTANCE as the high-score name and then holding RUN/STOP in play —
matching the wiki.

## Sound

Music is interrupt-driven: the tick at $C135 is called only from IRQ
band 3 ($15C7). The tick saves $F8/$F9, runs the sequencer $C154 and the
sound-effects player $CB26 on the divider $C255, and restores $F8/$F9.
The sequencer returns at once while $C12D=0; when its divider $C254
reaches 0 it steps the three voices via $C3E7 (X = $00/$23/$46, voice
stride 35) and resets $C254 to 9. `music_init` $C000 (called from $119C
with X = offset into the tune table at $C720) clears the music state and
the voice parameter tables, then loads the tune's divider (patched into
the sequencer operand at $C16E) and note-stream pointers. The SID writer
$C172 (reached from the sequencer at $C15C) steps the voices via $C493
and copies the parameter tables to the SID. The voice slide step $C4BA
(called from $C0AC) moves $C0DF,X toward the target $C132 by $C0DE,X
with direction flags in $C0E0,X, loading an effect pointer from $C62D.
Sound effects: `sfx_start` $CA78 (called from $11A8 with A = effect
number) patches the parameter pointer from $CC2A (A×2), copies 20
parameter bytes into $CBF4 and writes voices 1 and 3; the effects player
$CB26 runs from the music tick. A small LFSR routine at $CC0D (state
$CC26-$CC29) provides noise. SID writes in the decoded code: voice 1 and
voice 3 frequency, pulse, control, attack/decay, sustain/release, and
$D418 filter/volume, first at $C245-$C250 (init) and in the effects code
at $CAC4-$CB0A; voice 2 reached by indexed access from $D400 (census).
Music by David Whittaker per C64-Wiki; the driver ($C35E-$C613) is
decoded but not yet read in detail. *Open*: the music data format and
where the note streams live.

## The listing's error rate

Not yet measured — the verify step (60-verify) does this; Bronze stops
before it. The decode is partial (traced from $080F and the IRQ entry
$1569), so the listing shows decoded blocks with automatic labels plus
the sweep's and the interrupt path's labels; everything undecoded stays
undefined.

## Live tests

- Boot route power-on → cracktro → SPACE → title → FIRE → round 1
  play, repeated across sessions (`orientation.md`).
- Hand-over caught at $0810 (init at $080F) with an exec checkpoint;
  `work/entry.vsf`.
- Frame captures of play and title (`work/frame-play.json`,
  `work/frame-title.json`): no mode splits; sprite multiplexing bands.
- Interrupt verification (`work/irq-check*.py`): exec breakpoints in
  play — $1569 (IRQ handler) 402-403 hits per 2 s, $157D (exit) the
  same, $15CD (band 3's `INC $2F`) 100 per 2 s, $1388 (NMI) 0; $2F
  advancing ~50/s on the title and oscillating 0-2 in play; $D01A=$F1,
  $D019 raster bit toggling; I flag clear except mid-handler samples
  (accepting an IRQ sets I).
- Boot stub verification (`work/stub-test*.py`): the file bytes at
  $0801 read line header next=$0810, number 1001, then
  `00 "1001" <SYS token> "2066" 00 00 00` and machine code at $0812;
  an exec breakpoint at $0812 fires ~18 s into a normal autostart, and
  at entry ($0014)=$0812, TXTPTR=$080F, with BASIC ROM's
  statement-dispatch return and the SYS call thunk's synthetic return
  on the stack — BASIC runs the SYS to $0812.
- Controls: walk, fire-dig, C= players toggle, FIRE start — all
  reproduced live with before/after captures in `work/`.
- String sweep: 36 runs (min 5), all listed above or noise.
- Register census over the decoded blocks: table in this file's
  sources (`kit/cpu/census.py --live`, 2026-12-21); 44 instructions
  name 24 registers. The interrupt-path decode names $D012 (written by
  all four band routines) and $D019 (acknowledged in $157D); the census
  should be re-run at the coverage step.

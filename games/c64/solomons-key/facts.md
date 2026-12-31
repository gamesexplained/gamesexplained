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
(traced from the entry $080F and the IRQ entry $1569).

2026-12-22 session: the contributor supplied the ZZAP!64 issue 31
(November 1987) review page scan (kept in `work/`, not committed) and
contributor ground truths on the block mechanics. This session read the
snapshot's RAM dump directly (in `work/play-round1.vsf` the C64 address
A sits at file offset A+232, verified against five independent anchors:
the panel templates, `room_to_record` $208C, the cell blob $8000, the
room buffer $0510 and the attribute buffer $059F), correlated the
review's round-4/round-5 screenshots and our own round-1 capture with
the room records cell by cell, and read further decoded routines
(`play_input_read`, `s_1967`, the room-start script `s_126E`, the cell
scanners). Facts added in the 2026-12-22 session are marked [2026-12-22].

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
| Sprite band copier + tables | $17B0; four 34-byte bands at $062E-$06B5, each holding eight sprites for one raster window: +0..15 eight interleaved (X,Y) pairs, +16..23 sprite pointers, +24..31 colours, +32 enable mask, +33 X-MSB mask |
| Frame counter / frame wait | $2F (incremented by band 3); `frame_wait` $13D4, called from $0877 |
| Band-3 per-frame work | object update $15D7, music tick $C135, panel update $1FF3 |
| Object state tables | 16 slots: active flag $0400,X, X/2 $0410/X (VIC X = 2×$0410,X, 9-bit via the X-MSB mask), Y $0420/X (VIC Y direct), type $0430/X, colour $0460/X, sprite pointer $04F0/X, phase $0500/X |
| Object dispatch | loop $2900 (from main loop $0864); type tables $2961/$2975 (20 entries, targets $2989-$29DD) and $2927/$293B (20 entries, targets $2A00-$36FF), both self-modifying JSRs; band-3 pass $15D7 iterates the same slots |
| Game code (traced so far) | $080F-$3F6C in blocks; interrupt path $1530-$17EF and $1FF3-$2043; sound code $C135-$C253, $C35E-$C613, $CA78-$CC25 |
| Music tables | tune table $C720 (from music_init $C000), effect pointers $C62D, SFX pointers $CC2A, SFX parameter block $CBF4 |
| High-score data | `highscore_data` $0BD6, 10 entries × 39 bytes (rank string, six-digit score, name, "ROOM  L-R" string), drawn by highscore_screen $0B51; header BEST PLAYERS $0BAD; `highscore_entry_fill` $0B01 stamps the reached room into an entry's ROOM digits ($0D57/$0D59) and the score digits ($0D3C-$0D41) at game over |
| Attract pointers | $0AAE, indexed by $0E from attract_cycle $0A59 |
| Cell blob | $8000-$941B: 36 records × 143 bytes (13×11 cells); room n uses record room_to_record[n] ($208C, a permutation); offset word table $E1FF |
| Attribute blob | $B6CC: 6 shared records × 143 bytes via record_to_attr $1500; loaded into $059F by room_load $14B8 |
| Room buffers | $0510 cells and $059F attributes, 143 bytes each, loaded by room_load $14B8 |
| Room names | char tables $2044/$2068 (36 bytes each), drawn by room_name_draw $202D; names read 1..30, HI×4, TP, HS |
| Cell lookup | $1C70, via the tables $E144/$E1F4/$E0A8; cell→bitmap destination tables `cell_bitmap_dest_lo` $E365 / `cell_bitmap_dest_hi` $E3F4 and cell→matrix index tables `cell_matrix_idx_lo` $E247 / `cell_matrix_idx_hi` $E2D6 (143 entries each, read by `record_pointer_load` $1A16; dest = $6000+idx×8, matrix = $4000+idx, colour RAM = $D800+idx); solidity table cell_flags $23C0 (values 1, 2, $0A) |
| Room graphics | cell/mask graphics $941C-$B6CB (185 records × 48 bytes via graphics_lo $E483 / graphics_hi $E493); per-cell colours $BB44-$BF99 (185 × 6 bytes via colour_lo $E54C / colour_hi $E605); remap table graphics_remap $2600; mask table `blit_mask_table` $CF00; two draw passes: the background pass `cell_background_draw` $1A7D (in `room_background_render` $1A6D, draws the attribute-byte graphic flat) and the foreground pass `masked_blit` $1B85 (draws the cell-value graphic masked); pointer builder `cell_ptrs_build` $1A34 (renderer) / `cell_graphics` $3DB8 (editor) |
| Sprite graphics | 111 sprites in the video bank: pointer p → $4000+p×64, so pointers $11-$7F → $4440-$5FC0, 64 bytes each (21 rows × 3 bytes, multicolour, 2 bits per pixel); pointer $7F at $5FC0 is the blank sprite |
| Level editor | loop $3C03 (from the main loop $085A, gated by $5A≠0 and $13 bit 7); cursor $3C02, value $3C01; key codes $3C7F, handler pointers $3C8D/$3C9B (all 14 read); activation check $0D5C with table $0D72, flag $5A |
| Movement/coordinate tables under the KERNAL | $E6BE/$E74D/$E7CC/$E8AC/$E83C/$E91C — the four movement tables $E7CC/$E83C/$E8AC/$E91C are indexed by sprite pointer $04F0,X (ldy object_sprite_ptr,x at $21DF/$2220/$2DA1), giving per-sprite X low/high and Y low/high bounding-box offsets; read by object_in_rect $21CE, object_behavior $2220 and fireball_flight $2DA0 |
| Title strings | $0A23 (C) TECMO LTD 1986, $0A3E (C) PROBE SOFTWARE LTD 1987, $0AB2 PLAYERS - ONE, $0AC0 PLAYERS - TWO, $0BAD BEST PLAYERS |
| Messages | $1264 GAME OVER, `str_bonus_prison` $1B09 BONUS PRISON, $22A5 TIME UP! |
| Room-message template | `str_room_template` $1B16 `ROOM 1-1` — patched per room by `room_message_plot` (digits at $1B1B/$1B1D from the level-room table) and plotted at bitmap $6E40 for ~1.2 s at room start; the high-score table's ROOM strings are stamped the same way |
| Name-entry charset | *open* — the bytes at $1B20 read as the ASCII string "!1234ABCQRSTUVWabcdefqrstuv" plus glyph codes $11 and $81-$86 (a string-sweep observation), but no disassembled code reads $1B1F-$1B66 as a charset: the verified readers of those bytes are `room_level_room_table` $1B1F and `room_time_bonus_table` $1B43 (live-verified). Where the name-entry screen takes its selectable characters from is not yet found (the name-entry code is only partly read) |
| Bottom panel template | $182C-$187C (spaces, ROUND n, FAIRY n, $0E/$0F control codes; numbers patched in) |
| Top panel template [2026-12-22] | $17F0-$1818: the 40-byte string `PL=  SCR=        BNS=        PTS=       ` + NUL. The label is **BNS** (bonus) |
| Panel string plotter [2026-12-22] | `string_plot` $18F5, reached by `JMP $18F5` from the draw calls at $17DD (top panel: destination $02/$03 = $6000, source $04/$05 = $17F0) and $1819 (bottom panel: destination $7CC0, source $182C); $02/$03 = the bitmap address of the first char cell, $04/$05 = the string; it derives the screen-matrix pointer $4000+((pos−$6000)>>3) and the colour-RAM pointer $D800+idx, calls `font_char_plot` $1931 per character (font at $FC00+char×8) and writes matrix byte 0 / colour byte 1 |
| Screen architecture [2026-12-22] | cell-major multicolour bitmap at $6000: char cell i (i = row×40+col) occupies 8 contiguous bytes at $6000+i×8, its screen-matrix byte at $4000+i, its colour-RAM byte at $D800+i; font at $FC00+char×8. The playfield is a 13×11 grid of 24×16 px game cells: game cell (col,row) = char cols 3·col..3·col+2, char rows 2·row+1..2·row+2 (char cols 0-38, rows 1-22); char row 0 = top panel, rows 23-24 = bottom panel, col 39 = right margin. Verified live: the ROOM message plotted at $6E40 (cell 456 = col 16 row 11) appears at exactly that screen position; $D018=$09 decodes as bitmap offset ($09&$0E)<<10 = $2000 → CPU $6000 and matrix ($09&$F0)<<6 = $0 → CPU $4000 in VIC bank 1 ($DD00=$C6) |
| Level-room table [2026-12-22] | `room_level_room_table` $1B1F, 36 bytes, level<<4\|room per room index $1C (11 21 31 32 33 34 41 … 86 00 00); read by `room_message_plot` $1AE0/$1AEC (the flashed ROOM L-R message) and `highscore_entry_fill` $0B14 (the high-score entry's room stamp). The same bytes read as ASCII from $1B20: "!1234ABCQRSTUVWabcdefqrstuv" + glyph codes — a string-sweep observation; no disassembled reader uses them as a charset (see the name-entry row) |
| Time/bonus table [2026-12-22] | `room_time_bonus_table` $1B43, 36 bytes per room index: low 7 bits = bonus time in units of 10000, bit 7 = BONUS PRISON flag; read by `bonus_timer_init` $12FF and `room_message_plot` $1AC6 |
| Bonus timer [2026-12-22] | 24-bit BCD countdown at $3B:$3A:$39, initialised by `bonus_timer_init` $12F7 from the time/bonus table, ticked by `bonus_timer_tick` $1307 (from $086E; subtracts 2 in decimal mode; at 0 sets $2E=1 and calls `room_draw` $22AE); shown as BNS in the top panel |
| Room-start script [2026-12-22] | `room_start_script` $126E (from $0848): blanks the screen (`screen_blank` $0945), renders the 143 cell backgrounds (`room_background_render` $1A6D), plots the ROOM/BONUS messages (`room_message_plot` $1AC4), shows the screen (`screen_show` $093A), waits ~1.2 s (`busy_wait` $133F, Y=$1E), blanks and re-renders (erasing the message), then the foreground pass (`masked_blit_all_cells` $1B67), the object loader and the key/door block |
| High-score entry fill [2026-12-22] | `highscore_entry_fill` $0B01 (from `s_0AFB`, gated on $0F≠0): packs the BCD score $52/$53/$54 into six ASCII digits at $0D3C-$0D41 and stamps the reached room's digits from the level-room table into the entry's ROOM string at $0D57/$0D59 |
| Disk-save filename | $3E0A `FRONTSCREENDATA` + `S0:` scratch command; no decoded reader of the string has been found — the save routine is not yet located |
| Credits string | $08DA-$0939, ASCII, a handle + name + contact details; cracker or developer addition, *open* which |
| Video | multicolour bitmap at $6000, colour matrix $4000, video bank $4000-$7FFF ($DD00=$C6, $D018=$09, $D011=$3B, $D016=$D8) — no mode split all frame (frame capture); $D018=$09 decodes as bitmap offset ($09&$0E)<<10 = $2000 → CPU $6000 and matrix offset ($09&$F0)<<6 = $0 → CPU $4000 in bank 1, confirmed against the rendered output [2026-12-22] |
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
timing. BNS in the top panel counts down during play (*live*; the label
reads BNS in the template bytes at $17F0). The band-3 routines are read in
full — see "The sprite band system and the cast" under Mechanics. *Open*:
the write that enables the raster IRQ in init ($D01A=$F1 live, writer not
yet traced).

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
the game's input-state variable. [2026-12-22, read in full] the edge
detection at $198E-$199C keeps bits 4-5 of $13 only on their rising
edge: $2D holds the previous frame's bits 4-5 inverted, and
`$13 &= $2D` then `$2D = ~($13 & $30)` leaves a bit set in $13 only on
the frame the button is first pressed. Bit 4 is fire (joystick port 2
bit 4, or SPACE via the merge table), bit 5 is C= (keyboard only) — the
two edge-detected action buttons. A held button registers once, which
matters for live probes. The main loop then calls `s_1967` $1967
[2026-12-22], an input conflict resolver, not a dispatcher: it walks
$13 with `lsr` and clears bit 1 if bit 0 was set (up cancels down),
bit 3 if bit 2 was set (left cancels right) and bit 5 if bit 4 was set
(fire cancels C=), storing the result back to $13. The action dispatch
itself (walk, jump, fire) is not in the decoded code — the $13 readers
at $0A96-$103E belong to the attract and name-entry states, and the
object handlers that would read $13 in play are largely undecoded. The keyboard side is scanned by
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
returns a key code from the table at $3E85. $DC02/$DC03 DDRs are set at init $1361/$1370. Jump, fire and C= fireball are decoded: `player_action_dispatch` $3AA2 reads input $13 each frame — bit 4 (fire) jumps to `fire_start` $37CC, bit 5 (C=) to the fireball path; `player_state_step` $3ABD is the head-bump path (see "The fireball in flight and the stock queue").

## Graphics

Multicolour bitmap room at $6000 with colour matrix $4000; status panels
drawn into the same bitmap (no raster mode split). Hardware sprites are
multiplexed across four raster bands per frame by the IRQ band routines —
the full verified model is in "The sprite band system and the cast" under
Mechanics [2026-12-22]: each band copies its 34-byte table from
$062E+band×$22 straight to the VIC ($D000-$D00F positions, $43F8-$43FF
pointers, $D027-$D02E colours, $D015 enable, $D010 X-MSB), with $D015
written $80→$83→$C3→$80 across the bands (frame capture). The raster bit
in $D019 is acknowledged by the IRQ exit each band; the VIC collision bits
latch (read $7A in play, *live*) but the game does not use them for hits —
hit detection is a software bounding-box probe, solved 2026-12-22 (see
"The collision probe, death and lives" under Mechanics). Lives show as
yellow idol icons bottom-left (five at
round 1 start — icons, not digits; the review confirms five lives and its
round-4/round-5 screenshots show four and three icons left); the lives
counter is $3F, confirmed in code 2026-12-22 (see "The collision probe,
death and lives"). Three slots
in the bottom panel between the lives and the ROUND/FAIRY text: empty in
our round-1 capture, three dark hexagon items in the review's round-4
screenshot, two dark hexagons plus one blue flame item in its round-5
screenshot — what they display is *open* (fireball stock by type is the
working hypothesis; the review text ties a collected "pot emboldened with
a flame" to one fireball chance, and the bonus-items table lists FIRE,
BIG FIRE, FIRE GROWS). The fireball stock itself is an 8-slot queue at
$42-$49 (see "The fireball in flight and the stock queue"), but how the
queue maps to the three visible slots is not yet read.

## Mechanics

Documented in `features.md` with statuses. Confirmed *live*: walking,
fire = conjure/remove block in facing direction, C= players toggle,
attract cycle (logo → bonus-items table → high-score table), BNS
countdown, key visible in round 1, the hit reaction (a monster touched
kills the player, 2026-12-22). *Open*: which blocks are removable beyond
the tested values, fairies' effect, invisible items, extra rooms, what the
disk-save routine saves, the fireball exercised live (its code is read in
full — see below).

### Cell-value semantics [2026-12-22]

Solved by correlating the room records with three screenshots — our own
round-1 capture (`reference/play-round1.png`, pixel-exact grid overlay:
cell (col,row) sits at capture x = 32+24·col, y = 43+16·row, 24×16 px
per cell) and the ZZAP!64 review's round-4 and round-5 screenshots
(records 3 and 4) — and by reading the room-start script. Caveat: cell
graphics are recoloured per room (the per-cell colour records at
$BB44-$BF99), so one value can look different in different rooms; the
identifications below name the round they were seen in.

| Value | Meaning | Evidence |
|---|---|---|
| $00 | empty | everywhere |
| $01 | white/light block (solid) | round 1 r2c4 etc.; round 5 grey blocks; `cell_flags` solid |
| $02 | orange block (solid; maroon speckled in rounds 4/5 palettes) | round 1 temple; round 5 r8c9 |
| $03, $11, $2B, $31 | **the KEY** — four key graphics, exactly one per room record (0-33) | code: `key_cell_scan` $1F1E scans exactly this set from the room-start script; visual: $11 round 1 r8c9 (upright yellow key inside the bottom-right block structure), $2B round 4 r7c6 (yellow key at centre), $31 round 5 r4c6 (yellow key in the centre chain); record census: every record 0-33 has exactly one cell in this set, records 34/35 (TP/HS) none; `graphics_remap` maps $31→$11, so the key-spell variant draws with the $11 key graphic; $31 is additionally the **spell key** — walking into it sets $4A=2 so the next door skips one room (see "The walk-into dispatch") |
| $04, $05 | **the DOOR** — two door graphics, exactly one per room record | code: $1F0C (`door_cell_scan`) scans $04-$08 — the door set per the census; the room-start script writes $08 into this cell when $58≠0; visual: $04 round 1 r0c6 (pink arched shape, top centre), $05 round 4 r7c11 (white arched shape), $04 round 5 r5c0 (red/white arched shape, left edge); record census: every record 0-33 has exactly one cell valued $04 or $05, and **no record contains $08 in its initial data** — $08 is the open-door state written at runtime |
| $08 | open door (runtime state) | written by the room-start script $12CE-$12D0 when $58≠0; absent from all 36 records |
| $09 | maroon mushroom/tree-cap graphic with a white outline (not an arch — cropped from the capture and verified 2026-12-22) | room index 4 (named 5) r0c2/r0c10, top row, two per room; what the graphic means *open* |
| $0B-$0E | TIME items | walk-into handlers (see "The walk-into dispatch"): $0B doubles the bonus timer, $0C multiplies it by 5, $0D doubles it only when the low-time flag $4E is set, $0E only when $4E is clear; each also adds 1000 points (panel value) and erases the cell. Records: $0B in 12, 13; $0C in 10, 18; $0D in 14, 29; $0E in 21 (plus the HS record 35) |
| $0F, $10 | yellow diagonal streak/comet graphic (cropped and verified 2026-12-22) — the game's attract table names these **FAIRYS** | walking into it spawns a type-$0B fairy collectible object at the **door's** cell coordinates (walkinto_spawn_collectible $1D8B scans for the door first), adds 1000 points (panel) and erases the cell; round 1 r3c6 (in the temple); $0F in 13 real records, $10 only on the HS record 35 |
| $12-$22, $28, $29, $2D, $2E | score items (treasures) | walking into one adds its score and erases the cell (walkinto_score_item $1DCC, amounts from walkinto_score_amounts $1DDA via score_add_bcd; panel values): $12-$19 = 100, 200, 500, 1000, 2000, 5000, 10000, 20000 points; $1A-$21 the same eight again; $22 = 50000; $28, $29, $2E = 500; $2D = 100000. Most appear in real rooms only as $1A-$22, $28, $2E; $12-$19, $23, $26, $27, $29, $2D appear in the initial data only on the HS record 35, which displays one of every item |
| $1C, $2E | blue oval / blue diamond, both with yellow outlines, flanking the key **vertically** (cropped and verified 2026-12-22) | room index 4 col 6: $1C at r3c6, the key $31 at r4c6, $2E at r5c6 — the centre chain oval/key/diamond; both are 50-point score items (above) |
| $23 | extra life | walking into it adds a life when lives $3F is below 5 (sound 13, panel redraw), plus 1000 points (panel), and erases the cell (walkinto_extra_life $1DF7); in the initial data only on the HS record 35 |
| $24 | purple spiky graphic — the **basic-fire item** (not a spawn marker) | walking into it fills the first empty fire-stock socket ($42+X holding 8, below the count $41) with power 0, plays sound 13, redraws the slots, adds 1000 points (panel) and erases the cell (walkinto_fire $1E0F); round 1 r3c5/r3c7; zapping toggles it with $2E (zap_table $24↔$2E) |
| $25, $26, $27 | fire items | $25 = big fire (fills an empty socket with power 4, walkinto_big_fire $1E32); $26 = upgrade (raises the first power-0 socket to 4, walkinto_fire_upgrade $1E55); $27 = fire-grows (increments the stock count $41 when below 8 — its only writer besides init, walkinto_fire_grows $1E76); zap cycle $25→$27→$29→$25 |
| $28 | green fairy-looking graphic — a **500-point score item** (panel), not a spawn marker | walking into it adds 500 points and erases the cell; round 1 r4c1/r4c11, round 5 r4c5/r4c7; objects come from the $EA00 object templates (see "The full cast across all rooms"), never from cell markers |
| $2A | **DESTRUCTION** item (the attract table's own name) — walking into it makes every falling star drop | walking into it sets phase $0500,Y=1 on every active type-$03/$04 object (the star cycles, slots 15 down to 1) — each star falls as a white sparkle and leaves a pickup block where it lands — adds 1000 points (panel) and erases the cell (`walkinto_destruction` $1E8E); records 14, 21, 24. Live-verified 2026-12-22, see "The falling stars and the $2A DESTRUCTION item" |
| $5B, $5C | blocks that render **identical to $02** — hidden-content blocks | round 1 r4c5-c7, round 5 r8c3; `graphics_remap` maps every $40-$7F value to the $02 graphic set, which is why they look like orange blocks; zapping reveals the item in one press: `zap_table` $5B→$1B, $5C→$1C (verified live 2026-12-22) |
| $4D, $6E | render as blocks in round 4 | r0c4, r3c10; block-like values, semantics *open* |
| $8E, $9D, $A1, $8B, $A2, $90 | invisible markers (no graphic in any capture) — the **$80+v attribute state**: `graphics_remap` maps every $80-$BF value to the $00 (empty) graphic set and `cell_flags` clears their solid bit, so these cells draw as empty and are walk-through | round 1 r1c6 ($8E), r9c6 ($9D); round 4 r0c0 ($A1), r4c6 ($8B), r5c4 ($A2), r5c10 ($90); round 5 r8c0/r8c1 ($A1); candidates for the invisible items the wiki describes; walking into them does nothing — the walk-into dispatch returns immediately for every value $40 and above |

Moving creatures (monsters, fairies, the player, possibly fireballs)
are **objects** (sprites), not cells: in the round-1 capture they appear
on $00 cells away from their template positions (a fairy at r1c12, small
green figures at r6c2/r6c10, a green/pink monster at r8c3, the player at
r7c6). Five object slots are active in round 1 (types 0, 1, 2, 2, 8;
all with phase $0500,X = 0, so dispatch goes through the second table
$2927/$293B: type 0 → $36DC, 1 → $2A2D, 2 → $2AB0, 8 → $2F8B); the two
type-2 slots share their position bytes, consistent with the two
same-row $24 monsters. Slot 0 (type $00) is the player [2026-12-22] —
verified live: its sprite pointer advances $11→$16→$17→$18 while RIGHT is
held, and its sprite graphic matches the on-screen player pixel for pixel
at its predicted position (see "The sprite band system and the cast").

### The room-start script and the key/door flags [2026-12-22]

The main loop at $0833-$0882 branches on $2E and $2C at $087E-$0882:
in steady play ($2E = 0, $2C = 0) the per-frame loop runs $0854-$0882
(keyboard scan, input read, object update, `frame_wait`) and never
touches $0833-$0848; with $2C ≠ 0 it runs the full script $0833-$0848 —
including `s_126E` — then advances the room ($1C += $4A, wrapping at
$22 = 34) and loops to $0833; with $2E ≠ 0 it takes the $08A0 countdown
path (`dec $3F`, the game-over path at $08AC when $3F wraps negative),
also looping through $0833. So **$2C is the room-change/refresh flag
and `s_126E` $126E runs on the passes through $0833-$0848 — room
changes and the $2E countdown — never in the per-frame play loop**. `s_126E` scans the room buffer for the door set
(`jsr $1F0A` at $1285, the scanner with its `ldx #$00` prefix) and the
key set (`jsr $1F1E` at $128B), calling `s_1B82` after each (draw at the
found cell, not yet read), then at $1297 reads **$58**: when $58 ≠ 0 it
scans the key set again ($129B) and **erases that cell**
(`lda #$00; sta $0510,X` at $129E-$12A0) with a redraw
(`jsr $1A37; jsr $1B85` = masked_blit), then scans the door set again
($12B1) and **writes $08 into that cell** ($12CE-$12D0) with further
draw calls (A = $06, $07 through $1A37/$1B85, Y = $32 through $1EFF).
Reading: **$58 is the key-collected flag** — once the key is taken, the
key graphic is erased from the room and the door cell becomes $08 (open
door). **$58's writer is found** (2026-12-22): walkinto_key $1EB0 — the
walk-into handler for the key cells — sets $58=1 when the key is taken
(see "The walk-into dispatch" below). This matches the review: "find a route to the key
that unlocks the exit door", and going through the door advances the
room. *Open*: what $2C is set by besides room exit (key collection is
the candidate, since the script re-runs to erase the key), and the exact
draw calls. Scanner labels: $1F0C `door_cell_scan` scans $04-$08 (the
door set) and $1F1E `key_cell_scan` scans the key set, per the census and
the script's usage. The script also flashes the room's messages — see
the next section.

The script's tail (2026-12-22, from the listing): after the key/door
handling it runs `lda #$01; sta $30; jsr screen_show; ldy #$20; jsr
busy_wait; lda #$00; sta $30; jsr s_13CC; rts` at $12E3-$12F6 — so the
**object record is loaded twice per room start**: once at $1291
(`jsr s_13CC`) and again as the last call at $12F3, with `object_clear`
$s_1235 $1235 in between at $1294 clearing the active flags of slots
1-15 (and resetting the player sprite to $10+$0470). Verified live
2026-12-22 (`work/s16-objtest2.py`): forcing $2C=1 walks the main loop
through a room change; sampling $0400 once a second shows the record's
types loaded, then the actives cleared during the multi-second message
flash, then the actives restored to the template's values when the
script's final $12F3 load runs — the room's creatures appear only when
the flash ends.

### The walk-into dispatch [2026-12-22]

Every frame the main loop calls `walkinto_dispatch` $1CB0 (at $0866)
with X=0, the player slot. It probes the cell at a fixed offset
(A=4 half-px right, Y=8 px down) from the player's position bytes
$0410/$0420 through the wrapper `s_1C5E` $1C5E (which stores the cell
value in $34 and the cell index in $32 and returns the cell's solid flag
from `cell_flags` bit 0), via `object_cell_probe` $1C4F and the cell
lookup at $1C6D (bounds: x-$0C < $9C, y-$3A < $B0; out of range returns
value 1, index $FF). When the value is **below $40** the dispatch patches
the operand of its own `jmp` at $1CCC from the two 64-entry tables
`probe_handler_lo` $1CCF / `probe_handler_hi` $1D0F (indexed by the cell
value) and jumps to the handler; values $40 and above return immediately
— blocks are handled by the head-bump and fire paths, never by walking.
Handlers enter with X=0, Y=the cell value, $32=the cell index. The
handler map, verified byte by byte against the dispatch tables:

| Cell value | Handler | Effect |
|---|---|---|
| $00-$02, $04-$07, $09, $0A, $2C, $2F, $30, $32-$3F | `walkinto_no_effect` $1D4F | bare rts — nothing happens (this covers the $09 mushroom graphic and the invisible $80+v markers, which are ≥$40 anyway) |
| $08 | `walkinto_open_door` $1D50 | `inc $2C` (the room-change flag), clears $58, rts — walking into the open door advances the room |
| $0B | `walkinto_time_double` $1D57 | `bonus_time_double` $2196 (TIME×2), +1000 points, erases the cell |
| $0C | `walkinto_time_times5` $1D62 | `bonus_time_times5` $21AC (TIME×5), +1000 points, erases the cell |
| $0D | `walkinto_time_cond_set` $1D6D | +1000 points; TIME×2 only when $4E≠0 (the low-time flag, see below) |
| $0E | `walkinto_time_cond_clear` $1D7C | +1000 points; TIME×2 only when $4E==0 |
| $0F, $10 | `walkinto_spawn_collectible` $1D8B | finds a free object slot (15↓1, $0400,Y==0; none free → rts, nothing happens), scans for the door (`s_1F0A`), copies the door cell's coordinates from the per-cell tables $E6BE/$E74D into the new slot, activates it as type $0B with sub-state 0, sprite $47, the player's facing byte copied from $0470, +1000 points, erases the cell |
| $12-$22, $28, $29, $2D, $2E | `walkinto_score_item` $1DCC | loads X from `walkinto_score_amounts` ($1DC8+Y, the table at $1DDA), adds that score via `score_add_bcd`, plays sound 1, erases the cell |
| $23 | `walkinto_extra_life` $1DF7 | when lives $3F < 5: `inc $3F`, sound 13; always redraws the panel ($1F90), +1000 points, erases the cell |
| $24 | `walkinto_fire` $1E0F | first stock socket $42+X holding 8 (empty) below the count $41 → set to 0 (basic fire); sound 13, slot redraw, +1000 points, erases the cell |
| $25 | `walkinto_big_fire` $1E32 | the same socket → 4 (strong fire) |
| $26 | `walkinto_fire_upgrade` $1E55 | first socket holding 0 below $41 → 4 |
| $27 | `walkinto_fire_grows` $1E76 | `inc $41` when the count is below 8 — the only writer of $41 besides init |
| $2A | `walkinto_destruction` $1E8E | sets phase $0500,Y=1 on every active slot 15↓1 whose type is $03 or $04 (the star cycles) — the stars fall and leave pickup blocks where they land — +1000 points, erases the cell |
| $03, $11, $2B | `walkinto_key` $1EB0 | erases the key cell, sets $58=1, scans for the door ($1F0A), animates it through values 6 and 7 (`s_1A37` + `masked_blit` $1B85 with `s_1EFF` waits, Y=$32), writes $08 (open door) into the door cell, redraws, sound 3 |
| $31 | `walkinto_spell_key` $1EEA | sets **$4A=2**, then tail-jumps into walkinto_key — $4A is the room step the main loop adds to the room number $1C at a door ($0885: `lda $4A; adc $1C; sta $1C`), normally 1 from the zero-page init, so the door after this key **skips one room**; $4A is reset to 1 by the A=4 zero-page init pass at every room start ($083C), so the skip applies to exactly one transition. $4A's only writer in the whole image is this handler |
| (common exit) | `walkinto_erase_cell` $1EF1 | loads the cell index from $32, writes $00 into room_buffer $0510 at that index, rebuilds the cell pointers (`s_1A37`) and redraws (`masked_blit`) — most handlers jump here, so the item disappears |

The score mechanics behind the handlers: `score_add_bcd` $1F39 runs in
decimal mode and adds **three** BCD bytes read at `score_amounts` $1F57+X
to the three score bytes at $36-$38 (the loop tail `score_digit_cycle`
$1F75 cycles Y through 0,1,2 and exits; the amount bytes are also copied
to $3C-$3E), then calls `pts_plot` $20F7 and `score_plot` $20BF. X is a
byte offset, not an index: X=0,3,6,…,24 select the ten byte amounts 10,
20, 50, 100, 200, 500, 1000, 2000, 5000, 10000; X=9 (every bonus-item
handler above) selects byte 100; X=$0F (the fairy collectible, below)
selects byte 500.

**The panel shows 10× the raw bytes.** The shared plotter `digit_plot`
$210D appends a trailing '0' after the three score bytes (live-verified
2026-12-22, `work/s16-paneltest.py`: score bytes $36-$38 = 50,0,0 plotted
as SCR=…500), so the player-seeing awards are: treasures 100, 200, 500,
1000, 2000, 5000, 10000, 20000, 50000, 100000; every bonus item 1000;
the fairy 5000. (BNS plots the raw timer bytes with no trailing zero —
`bonus_time_plot` $20CC — and `score_plot` does not clear its field
first, so stale digits from earlier longer plots can linger; `pts_plot`
clears with $AA.) The walk-into score items pass X from
`walkinto_score_amounts` $1DDA: cells $12-$19 → 100, 200, 500, 1000,
2000, 5000, 10000, 20000 (panel); $1A-$21 → the same eight again; $22 →
50000; $28, $29, $2E → 500; $2D → 100000. **These match the game's own
attract-cycle bonus-items table exactly** — see the next section. A
census of all 36 cell records shows the HS record 35 carries one of
nearly every item value — it is the high-score screen displaying the
item graphics — while the real rooms use $0B-$0F, $1A-$22, $24, $25,
$28, $2A, $2E, $31.

### The attract bonus-items table and the fairy [2026-12-22]

The attract cycle shows a bonus-items screen drawn by `attract_bonus_screen`
$0D7C: it loads room $23 (35 — the HS record) as the background and plots
the 11 strings of `bonus_items_table` $0DC8-$0F73 (38 characters plus a
zero terminator each, 39 bytes per row) through `s_187D`, advancing one
text row and 39 source bytes per string. The strings read, row by row:
"100 PTS… FIRE", "200 PTS… BIG FIRE", "500 PTS… FIRE GROWS", "1000 PTS…
SCROLL", "2000 PTS… EXTRA RANGE", "5000 PTS… DESTRUCTION", "10000 PTS…
TIME *2", "20000 PTS… TIME *5", "50000 PTS… TIME 50%", "100000 PTS… TIME
100%", "EXTRA LIFE… FAIRYS".

Record 35's cell grid supplies the item graphics, laid out in columns that
pair with the text rows (2026-12-22 census): column 4 holds $12-$19 by row
then $22, $2D, $23; column 5 holds $1A-$21 then $22, $2D, $23; columns
11-12 hold $28/$29, $24, $25, $26, $27, $2A, $0B, $0C, $0D, $0E, $10/$0F
by row. The **printed treasure values match the walk-into code exactly**
(panel values, see "The walk-into dispatch"): row 0's 100 PTS pairs with
$12/$1A (byte amount 10 → panel 100), row 1's 200 with $13/$1B, … row 9's
100000 with $2D, and row 10's "EXTRA LIFE" with $23. The right-hand names
label the bonus cells: $24=FIRE, $25=BIG FIRE, $26=FIRE GROWS, $27=SCROLL,
$28/$29=EXTRA RANGE, $2A=DESTRUCTION, $0B=TIME *2, $0C=TIME *5, $0D=TIME
50%, $0E=TIME 100%, $0F/$10=FAIRYS. The names for $0B/$0C match their
handlers exactly (bonus_time_double / bonus_time_times5). Two more are
reconciled (2026-12-22): **$27 = SCROLL** — the contributor's explanation,
visually confirmed in `reference/play-round1.png`: the bottom panel draws
the fireball stock as a white scroll-like strip holding the socket icons
(three dark hexagons when empty, with a perforated left edge), and $27's
handler increments the stock count $41, extending that strip; **$26 =
FIRE GROWS** plausibly matches its handler, which raises the weakest
fireball's power from 0 to 4 (the fire grows). Still unreconciled:
$28/$29 ("EXTRA RANGE"; their handler adds 500 panel points) and $2A
("DESTRUCTION"; its handler sets the star cycles' phase) — the mechanics
in "The walk-into dispatch" are the ground truth.

**The type-$0B collectible object is the FAIRY.** The bottom panel's
"FAIRY n" field is plotted by `fairy_counter_plot` $20B0 from the counter
$40, which the collectible path in `object_behavior` $2220 increments on
every collection (sub-state 0 → 3, +5000 panel points via score_add_bcd
with X=$0F, sound 3); every 10th collection resets $40 and grants an extra
life (capped at 5) with sound 13. This matches the ZZAP!64 review
screenshots ("ROUND 4 FAIRY 2", "ROUND 5 FAIRY 4") and the attract table's
last row ("EXTRA LIFE… FAIRYS"), and it identifies the $0F/$10 walk-into
cells as fairy spawners (walkinto_spawn_collectible $1D8B spawns the fairy
at the door's coordinates). The cast table's "identity open" note for
type $0B is thereby solved.

### The in-room messages, the level-room table and the bonus timer [2026-12-22]

At every room start the game flashes messages into the playfield for
about 1.2 seconds and then erases them. `room_start_script` $126E runs:
`screen_blank` $0945 ($D011 &= $6F, DEN=0) → `room_background_render`
$1A6D (the 143 cell backgrounds) → `room_message_plot` $1AC4 →
`screen_show` $093A ($D011 = ($D011&$7F)|$10) → `busy_wait` $133F with
Y=$1E (~1.2 s) → `screen_blank` → `room_background_render` again — the
second pass repaints the cells and erases the messages — then the
foreground pass `masked_blit_all_cells` $1B67, the object loader
`s_13CC` and the key/door block. The flash therefore shows the room's
background with no objects yet (the object loader runs afterwards).

`room_message_plot` $1AC4: if bit 7 of `room_time_bonus_table`[room] is
set it plots `str_bonus_prison` $1B09 ("BONUS PRISON") at bitmap $6930
(char cell col 14, row 7) via `string_plot` $18F5; then it patches the
digits of `str_room_template` $1B16 ("ROOM 1-1") — $1B1B =
$30|(level-room>>4), $1B1D = $30|(level-room&$0F) — and tail-jumps to
`string_plot` to plot "ROOM L-R" at bitmap $6E40 (char cell col 16,
row 11). `string_plot` takes the bitmap address of the first char cell
in $02/$03 and the string pointer in $04/$05, derives the screen-matrix
pointer $4000+((pos−$6000)>>3) and the colour-RAM pointer $D800+idx,
and calls `font_char_plot` $1931 per character (font at $FC00+char×8,
8 bytes per cell, the destination advancing 8 per character, matrix
byte 0 and colour byte 1 written per cell). *Live* (breakpoint at $127F
— the re-blank after the wait — captures the flash frame;
`work/s15-livemsg.py`): room 0 shows "ROOM 1-1", room 2 "ROOM 3-1",
room 3 "ROOM 3-2" + "BONUS PRISON", room 4 "ROOM 3-3", room 5 "ROOM
3-4", room 12 "ROOM 5-4" + "BONUS PRISON"; the patched template bytes
read back per room match the table exactly, and the $6930 bitmap holds
the BONUS PRISON font bytes only in the flagged rooms.

`room_level_room_table` $1B1F (36 bytes, level<<4|room per room index
$1C) — the level-room coordinate, distinct from the room's display name
(the ROUND label): idx 0-35 = 11 21 31 32 33 34 41 42 43 51 52 53 54 55
56 57 61 62 63 64 65 66 71 72 73 74 75 76 81 82 83 84 85 86 00 00.
Levels: L1 = idx 0 (1-1); L2 = idx 1 (2-1); L3 = idx 2-5 (3-1..3-4, the
HI room is 3-4); L4 = idx 6-8 (4-1..4-3); L5 = idx 9-15 (5-1..5-7, HI =
5-7); L6 = idx 16-21 (6-1..6-6); L7 = idx 22-27 (7-1..7-6, HI = 7-3,
mid-level); L8 = idx 28-33 (8-1..8-6, HI = 8-6); TP/HS (idx 34/35) =
$00. The same table stamps the reached room into the high-score entry
at game over: `highscore_entry_fill` $0B01 (from `s_0AFB`, gated on
$0F≠0) writes the digits at $0D57/$0D59 of the entry's ROOM string and
packs the BCD score $52/$53/$54 into six ASCII digits at $0D3C-$0D41.

`room_time_bonus_table` $1B43 (36 bytes per room index): low 7 bits =
the bonus time in units of 10000, bit 7 = the BONUS PRISON flag. Values:
idx 0-2 $01, idx 3 $82, idx 4 $01, idx 5 $02, idx 6-11 $01, idx 12 $82,
idx 13-14 $01, idx 15 $02, idx 16-20 $01, idx 21 $82, idx 22-23 $01,
idx 24 $02, idx 25-29 $01, idx 30 $82, idx 31-32 $01, idx 33 $02, idx
34-35 $00. The BONUS PRISON rooms are idx 3 (3-2), 12 (5-4), 21 (6-6),
30 (8-3) — all $82 (time 2 + flag); the HI rooms idx 5/15/24/33 hold $02
(20000, no flag). `bonus_timer_init` $12F7 loads $3B = table[room]&$7F
with $39=$3A=0 — a 24-bit BCD countdown ($01 → 010000 = 10000, $02 →
020000 = 20000) shown as BNS in the top panel; `bonus_timer_tick` $1307
(from $086E) subtracts 2 per tick in decimal mode (unless $0440==4) and
at 0 sets $2E=1 and calls `room_draw` $22AE (time up). *Live*: room 2's
panel read BNS=10000, rooms 3/5/12 read BNS=20000.

The hint message in room index 3 is part of the room's attribute data,
not this flash: attribute record 2 (used only by cell record 3 = room
index 3, via `record_to_attr`) carries overlay values $69-$7D in a 3×7
grid at rows 4-6, cols 3-9 that render as 'CAST A SPELL ON THE KEY AT
"III - III"' — pointing at level-room 3-3 (room index 4, the spell
room, whose key $31 sits between the $1C oval and the $2E diamond in
col 6).

### The time bonus and the low-time warning [2026-12-22]

Two routines around the bonus timer complete the scoring picture:

- `time_bonus_award` $117B, called from the main loop at $088B
  immediately after the room number advances (`$0885: lda $4A; adc $1C;
  sta $1C`): copies the remaining timer $39-$3B into the scratch at
  $1F7E, shifts the 3-byte value right 4 bits and tail-calls
  `score_add_bcd` with X=$27 — and X=$27 makes the add read its amount
  at $1F57+$27 = $1F7E, the scratch itself. With the panel's trailing
  '0' (see "The walk-into dispatch"), **the displayed time bonus is
  approximately the remaining time itself** (exactly so for round timer
  values: timer 10000 → bonus 10000; 9920 → 9920; the binary shift is
  only approximately a BCD divide for odd values). This is exactly what
  the ZZAP!64 review describes: "Going through the exit door converts
  all the remaining time into bonus points". The award lands at every
  room change, before the new room's timer is initialised.
- `low_time_warning` $11B0, called every frame from the main loop at
  $0874: compares the timer $39-$3B against the per-room limit (the
  36-byte tables $1211 = mid byte and $11ED = high byte, indexed by room
  $1C). Crossing **below** the limit sets the flag **$4E=1** and plays
  tune 1 through the music wrapper `music_play` $1198 (A = tune number →
  `music_init` $C000); crossing back **above** clears $4E and plays tune
  0. $4E initialises to 1 at every room start (zero-page init value 1,
  mask $04), and the first frame's comparison sets it to match the timer.
  **The limit is exactly 50% of the room's full timer in every room**
  (2026-12-22 table dump: bonus 1 rooms start at 10000 with limit 5000;
  bonus 2 rooms start at 20000 with limit 10000), so $4E is the
  below-half-time flag and tune 1 is the hurry-up warning. This is the
  flag the conditional TIME items test: cell $0D (the attract table's
  "TIME 50%") doubles the time only when $4E is set (below half), cell
  $0E ("TIME 100%") only when it is clear (above half).

The wrappers: `music_play` $1198 and `sound_play` $11A4 both save X/Y in
$50/$51, call `music_init` $C000 / `sfx_start` $CA78 with A = the
tune/effect number, and restore X/Y. Sound effects used by the walk-into
handlers: 1 = score item, 3 = key, 13 = life and fire items. The timer
multipliers: `bonus_time_double` $2196 doubles the BCD timer by adding it
to itself (sed, then lda/adc/sta over $39, $3A, $3B); `bonus_time_times5`
$21AC pushes the timer, calls bonus_time_double twice (×4) and adds the
pushed original back (×5).

### The sprite band system and the cast [2026-12-22]

Verified live: VICE's internal VIC-II state (`vice_vicii_get_state`), store
watchpoints on $D000-$D01E catching every writer in a frame, and
pixel-exact template matches of the sprite graphics against play captures
(scripts `work/s11-*.py`, captures `work/s11-*.png`).

The VIC-II sprite position registers are interleaved X,Y pairs: sprite i
takes X at $D000+2i, Y at $D001+2i, X bit 8 at $D010 bit i, enable at
$D015 bit i, colour at $D027+i, pointer at $43F8+i (c64-reference: a write
to $D208 lands in $D008, sprite 4's X). Multicolour sprites ($D01C=$FF)
map bit pairs %00 → transparent, %01 → $D025, %10 → the sprite's own
colour, %11 → $D026; here $D025=$00 (black) and $D026=$05 (green),
constant all frame.

Each 34-byte band table at $062E+band×$22 holds the eight sprites of one
raster window: +0..15 the eight (X,Y) pairs, +16..23 the pointers, +24..31
the colours, +32 the enable mask, +33 the X-MSB mask.
`sprite_band_copy` $17B0 copies them straight to $D000-$D00F, $43F8-$43FF,
$D027-$D02E, $D015 and $D010. The four bands own the windows 40-94, 94-148,
148-202 and 202-40 (wrap); the IRQ fires at 40/94/148/202 (the frame
capture sees the switches one line late, at 41/94/148/203).

The object pass $15D7 (band 3, line 202, gated on $30≠0) rebuilds all four
tables every frame: it clears the four enable and X-MSB bytes and fills
the pointer groups with $7F (blank), then walks object slots 0-15 and, for
each active slot ($0400,X≠0), dispatches on the object's Y ($0420,X):
<$48 → band 0; $48-$67 → bands 0+1; $68-$7D → band 1; $7E-$9D → bands 1+2;
$9E-$B3 → band 2; $B4-$D3 → bands 2+3; ≥$D4 → band 3. The ranges match the
band windows, so a sprite whose Y straddles a boundary is written into both
adjacent tables. Each wrapper allocates a sprite index free in its band's
enable byte — $179C highest free (returns $FF when full), $17A5 lowest free
(returns 8 when full), reading the OR of both bands for two-band objects so
one index serves both — then the band writer ($1648 band 0, $1680 band 1,
$16B8 band 2, `object_sprite_sync` $16F0 band 3) sets the enable bit and
the X-MSB bit (when $0410,X ≥ $80) and writes pointer $04F0,X → +16+index,
colour $0460,X → +24+index, X low (2×$0410,X) → +2×index, Y ($0420,X) →
+2×index+1. Band 3's copy runs before the object pass in the same
interrupt, so displayed positions lag the object tables by one frame.

Object record (16 slots): $0400,X active; $0410,X = X/2 (VIC X =
2×$0410,X, 9-bit via the X-MSB mask); $0420,X = Y (VIC Y direct); $0430,X
type; $0460,X colour; $04F0,X sprite pointer; $0500,X phase. Type dispatch:
tables $2961/$2975 when phase≠0, $2927/$293B when phase=0 (self-modifying
JSRs at $295B/$291F); round-1 actives all phase 0: type 0 → $36DC,
1 → $2A2D, 2 → $2AB0, 8 → $2F8B.

The round-1 cast, each verified by a pixel-exact match of its sprite
graphic against the play capture at its predicted position (capture pixel =
VIC (X+8, Y−15); bitmap pixel (col,row) = capture (col+32, row+35), i.e.
sprite X = bitmap column + 24, sprite Y = bitmap row + 50):

| Slot | Type | Identity | Sprite pointers | Colour | Match at predicted VIC position |
|---|---|---|---|---|---|
| 0 | $00 | the player | $11-$18 (8 frames; advances $11→$16→$17→$18 holding RIGHT) | $0A light red | 172/172 px at (96,186) |
| 1 | $01 | fairy (winged) | $79/$7A | $01 white | 248/248 px at (136,76) |
| 2 | $02 | flame creature | $43/$44 | $0E light blue | 130/164 px at (72,154) |
| 3 | $02 | flame creature, 9-bit X ($0410=$84 → VIC X $108=264, X-MSB bit set) | $43/$44 | $0E light blue | 130/164 px at (264,154) |
| 4 | $08 | brown/green creature | $55/$56 | $08 brown | 148/148 px at (170,170) |

The partial flame scores are animation frames (the pointers alternate
$43/$44 between frames); both flames match at their exact predicted
positions and nowhere else better. Measured VICE palette, sampled from
captures (use these values, not a recalled palette): 0 (0,0,0),
1 (255,255,255), 2 (175,60,88), 5 (98,213,50), 7 (255,255,70),
8 (183,99,30), 9 (119,83,0), 10 (238,123,149), 11 (98,98,98),
12 (148,148,148), 13 (183,255,134), 14 (115,133,255), 15 (205,205,205).

Static cell graphics (the pink door, the $24 purple fire item, the
$28 green treasure) are bitmap cell graphics, not sprites; the moving
creatures are the hardware sprites above.

### The full cast across all rooms [2026-12-22]

The round-1 cast above is one room of 35. Every room spawns its objects
from a **128-byte object template** copied into the object slots at room
start: the room loader `j_1530` $1530 (reached from `s_13CC` $13CC, called
twice by the room-start script `s_126E`) copies the template at
**$EA00 + record×$80** — RAM under the KERNAL ROM — into $0400-$047F
(eight 16-byte rows: active, X, Y, type, state, lifetime, colour, facing),
clears $0480-$04FF, zeroes the phase row and sets every sprite pointer to
$7F (the handlers then assign real sprites). The room index $1C maps to its
record through `room_to_record` $208C (35 entries): rooms 0-4 → records 0-4,
room 5 → record 27, rooms 6-14 → records 5-13, room 15 → record 29, rooms
16-23 → records 14-21, room 24 → record 30, rooms 25-29 → records 22-26,
room 30 → record 28, room 31 → record 31, rooms 32-34 → records 32-34;
record 35 is unmapped and record 34 holds no active slots at all (verified
live). The four HI-named rooms sit at room indices 5, 15, 24 and 33
(records 27, 29, 30 and 33), each immediately after the room named 5, 14,
22 or 30 — the wiki's hidden-room levels; rooms 30 and 31 are the normal
rooms named 28 and 29 (records 28 and 31).

Two ways were used, both 2026-12-22: a static census of all 36 templates
from the snapshot (`work/play-round1.vsf`, address + 232 = file offset),
and live room loads — poking $1C = room, $3F = 5 (lives) and $2E = 1 (the
death-complete flag) makes the main loop respawn into the poked room
(`work/s14-rooms.py`; the respawn block contains multi-second busy-waits,
so the probe polls until the live types match the template). All 35 rooms
were loaded live and dumped; screenshots in /tmp (not committed).

The cast, all types that appear in any template, with live-verified
sprite pointers and colours (pointer p → sprite graphics at $4000+p×64;
colours are C64 palette values):

| Type | Handler | Records (rooms) | Colour | Sprite pointers | Behavior |
|---|---|---|---|---|---|
| $00 player | `player_handler` $36DC | 0-33 (all but 34) | $0A | $10/$11 walk, $1C death | the 8-state dispatch (session 13) |
| $01 fairy | `fairy_walker` $2A2D | 0, 5, 8, 13, 31 | $01 | $77/$78 left, $79/$7A right | horizontal walker; on a blocked cell runs the 3-frame break sequence and writes `zap_table`[cell] through `cell_write`, then flips — fairies break blocks too |
| $02 flame | `flame_handler` $2AB0 | 0, 6, 16-18, 20, 26, 29, 30 | $0E | $43/$44 | falls 2px/frame when the cell below is not solid |
| $03 falling star A | `star_cycle_a` $2ADD | 1, 4-6, 12, 16, 18, 23, 24, 30, 32, 33 | $0E | dormant $7F; active $6B-$70; spawn/vanish $3E-$40; phased fall $38/$39 | dormant (state<>0, invisible, lifetime $0450,X counts down) → wakes, saving its position into $04C0/$04D0/$04E0,X → white burst spawn (sprites $3E-$40, colour 1) → ~4 s active: a spinning ball (5-frame timer $04B0,X) that falls 2px/frame when unsupported, walks 2px/frame otherwise and BREAKS a solid cell it bumps into (sub-state 3: redraws $2F, $30, then writes `zap_table`[cell] and flips) → white burst vanish ($ED-$EF) → reset at >=$F0 to its saved spawn point, dormant again |
| $04 falling star B | `star_cycle_b` $2C0C | 9, 13, 14, 20, 21, 26 | template $02, active $0A | dormant $7F; active $67+($35&1)+2*facing; spawn/vanish $3E-$40; phased fall $38/$39 | the same star cycle with different graphics (active colour $0A overrides the template $02) |
| $06 ricochet ball | `ricochet_ball` $2E29 | 2, 4, 7, 8, 10, 11, 14, 16, 17, 19, 21, 23, 26, 29, 31, 32 | alternates $0E/$0A by frame parity | $61/$62 | moves like the fireball: 3-pattern probing, bounce facings, 2px/frame ricochet (tables $2E9B/$2EA7/$2EB3/$2EE3/$2EEF) |
| $07 block-breaker walker | `block_breaker_walker` $2EFB | 2, 14, 27, 31, 32 | $08 | $5B/$5C left, $5E/$5F right, $5D/$60 break pose | horizontal walker; on a blocked cell saves it, runs the 3-frame break sequence ($2F, $30 redraws) and writes `zap_table`[cell] via `cell_write`, then flips — the contributor's monster block-breaking ground truth |
| $08 creature | `substate_machine_08` $2F8B | 0, 2, 5, 14, 17, 18, 24, 27 | $08 | $53-$5A | nine-phase block-breaking walker (sub-handlers read 2026-12-23, session 18): patrols with ledge detection (probes ground below at +3/+6,+16; turns at ledges), breaks solid blocks ahead (saves the cell, 3-frame crack animation $30→$2F→zap_table), lunges 2px at the player within a 15px box; when no ground below, falls 4px/frame (phase 8) then plays a 4-frame white vanish (sprites $3E→$3F→$40) and deactivates |
| $09 | `substate_machine_09` $3136 | 2, 5-7, 18, 22, 29 | $05 | $4F-$52 | same nine-phase walker skeleton as $08 (sub-handlers read session 18), but when the player is within 15px it SPAWNS a type-$10 child (free slot search from 15 down, child facing = parent×2, sprite $63+facing×2, 50-frame cooldown $04C0,X=$32, sound 0) instead of lunging; seen in pairs and zigzag chains down room edges (room 25) |
| $0A | `substate_machine_0A` $3339 | 2, 4, 21, 26, 29 | $01 | $4B-$4D | same nine-phase walker skeleton as $08 (sub-handlers read session 18) but simplified: no player-proximity check, no spawning, no lunge — a plain ledge-detecting block-breaking walker with sprite animation $4B/$4D |
| $0B fairy | `diagonal_collectible` $3463 | 3, 11, 19, 28 (rooms 3, 12, 21, 30) | $01 | $47-$4A | bounces diagonally (2px/frame, cell probes); collected → shrink animation → gone; +5000 panel points, the FAIRY counter $40 increments (panel 'FAIRY n', fairy_counter_plot $20B0), every 10th collected grants an extra life — identified as the fairy 2026-12-22 (attract table 'FAIRYS' row, ZZAP screenshots) |
| $0E vertical walker | `vertical_walker` $351B | 8, 26, 31 | template $0E/$07/$04 | $45/$46 | the walker skeleton moved vertically (probes above/below); same 3-frame break sequence with `zap_table` on sub-state 1 |
| $11 spawner | `spawner_11` $3652 | 2, 10, 15, 18, 24 | $06 | $30-$36 | sub-state 2 activates a free slot as a **type-$10 child** at its position (colour $08, sprite $63+facing, sound 0); record 15 carries five as a staircase (states $10-$50, same X, descending Y) — its room shows a swarm of small winged creatures |
| $10 spawned child | `spawned_child_10` $3595 | none in templates (spawned by $11) | $08 at spawn | $63+facing at spawn, then f_364A animation | handler partly read; the swarm creatures in record 15's room; breaks blocks — zap_table break sequence at $3615-$3618 |
| $0F | `stub_0F` $3594 | none | — | — | a single RTS — dispatched but does nothing |

Type $05 (fireball) appears in no template — it is spawned at runtime by
`fireball_start`. The panel's ROUND label is the room's name from
`room_name_char1`/`room_name_char2` (see Room data and The bottom panel).

### The falling stars and the $2A DESTRUCTION item [2026-12-22]

The type-$03/$04 creatures are **falling stars** (confirmed against the
sprite data and live 2026-12-22): they
materialise at a fixed spawn point as a **white burst** (sprites $3E-$40,
colour 1 — the dormant object sits invisible there, sprite $7F, lifetime
$0450,X counting down, which reads on screen as a spawner), live about four
seconds as a **spinning ball** (sprites $6B-$70 colour $0E for type $03 —
the spinning blue balls — and $67+($35&1)+2*facing colour $0A pink for type
$04, animated by a 5-frame timer in $04B0,X), **fall 2px/frame when
unsupported**, walk 2px/frame otherwise, **break solid cells they bump
into** (below), vanish as a white burst ($ED-$EF) and respawn at the
position saved on their wake frame ($04C0/$04D0/$04E0,X, written at
$2AFD-$2B0C).

Walking into **$2A** (`walkinto_destruction` $1E8E, the attract table's
DESTRUCTION item) sets phase $0500,Y=1 on every active type-$03/$04 slot
(15 down to 1), adds 1000 panel points (X=9) and erases the cell. A phased
star dispatches to `state_restore` $29B3 instead of its cycle: it **falls as
a white sparkle** (the shared tail b_299D sets colour 1 and sprites
$38/$39 alternating by $35&1 — rendered from the sprite data as a plus-shaped
twinkle; net 1px/frame live, the handler running every other frame) until
the cell below is solid, then `block_left_on_landing` $29E3 writes a pickup
block into the landing cell if empty — the value comes from
`landing_block_values` $2A0D (16 entries: $12-$19 treasures worth 100-20000
panel, $28/$29 500-point items, $24-$27 fire items, $23 extra life, $2D
100000) selected by the frame-counter window table
`landing_window_thresholds` $2A1D — plus sound 6, and `state_restore`
resets the star (state 1, phase 0, sprite $7F, position from the saved
$04C0/$04D0/$04E0,X). The same landing path runs for any object hit by the
player's fire (`falling_mode` $298F deactivates non-star types instead of
resetting them) — ZZAP's "turning every guard it touches into a
score-boosting item of treasure".

Live-verified 2026-12-22 in room 16 (record 14: two $2A cells at row 10
cols 4/8, two type-$04 stars at the top of the central shaft), scripts
`work/s17-destruction.py` and `work/s17b-destruction.py`, screenshots
`work/s17-destruction-*.png` and `work/s17b-*.png`:

- Parking the player on the $2A cell (x=60, y=216; the walk-into probe is
  at x+4, y+8) triggers on the first frame: score +1000 panel (SCR
  30670→31670, PTS field shows 1000), the cell erases within a few frames,
  both stars get phase 1.
- The stars fall down the shaft (y 60→218, net 1px/frame, sprites
  alternating $38/$39 = 56/57 live) and land at row 10 cols 5/7, leaving
  pickups there: **$16 (a 2000-point treasure)** in one run, **$26 (a fire
  item)** in another — the value follows the frame counter at the landing
  moment, so 20000 points ($19) is one of the possible outcomes.
- A star phased **before ever waking** has zero save bytes and restores to
  (0,0) — parked off-screen top-left, where it wakes ~4 s later but cannot
  move (every probe is out of bounds). A star phased **while awake**
  restores to its saved spawn point, respawns and resumes; in one run the
  two respawned stars fell down the shaft, broke the $41 block at row 10
  col 3 (→$01, their zap_table write) and killed the parked player
  (lives 5→4, room reloaded with fresh $2A cells).

### Which creatures break blocks [2026-12-22]

Two tables drive every block change, and a whole-image byte scan of the
snapshot (`play-round1.vsf`) finds every reader (all stretches now annotated
as of session 18, 2026-12-23):

- **`zap_table` $24C0** — fire and monster zaps. Ten `LDA $24C0,Y` sites,
  each followed by `JSR cell_write` $228B three bytes later: $2A95 (type
  $01 fairy, in `fairy_walker` $2A2D), $2BF1 (type $03 star,
  `star_cycle_a` $2ADD, in `star_break_sequence` $2BD7), $2D10 (type $04 star, `star_cycle_b` $2C0C),
  $2F63 (type $07, `block_breaker_walker` $2EFB), $30B7 (type $08, in
  `creature08_break` $30A5), $32D3 (type $09, in `machine09_break` $32C1),
  $33FD (type $0A, in `machine0A_break` $33EB),
  $3579 (type $0E, `vertical_walker` $351B), $3615 (type $10,
  `spawned_child_10` $3595), $3A85 (the player's fire, `fire_cell_apply`
  $3A73, player state 5). The monster sites share one shape: save the
  probed cell's index/value in $0490/$04A0,X, sub-state 3 redraws the cell
  as $30 then $2F (the crack frames), then writes `zap_table`[value] through
  `cell_write`, redraws and flips facing.
- **`block_damage_table` $2700** — head-bumps. Exactly one reader,
  `LDA $2700,X` at $3ADD in `player_state_step` $3ABD (the player only):
  $02→$0A→$00 (two bumps destroy an orange block), $01→$01 (white blocks
  indestructible).

So the creatures that **break blocks**: the fairy ($01), both falling stars
($03/$04 — the spinning blue and pink balls), the block-breaker walker
($07), the type-$08 creature, both nine-phase sub-state machines ($09/$0A —
all three fully read session 18 as variants of one nine-phase walker
skeleton: patrol with ledge detection, 3-frame crack-and-break, fall and
vanish), the vertical walker ($0E) and the spawner's children ($10) — plus the
player, twice over (fire zap and head-bump). The creatures that **cannot**:
the flame ($02, falls only), the fireball ($05 — its zap is executed by the
player's `fire_cell_apply`, not by `fireball_flight` $2D2B, which contains
no cell write), the ricochet ball ($06, no cell write in $2E29-$2EFB; what
it does with the cell index/value it saves at $2E4C is not fully read),
the diagonal collectible ($0B), the spawner ($11, it spawns rather than
breaks), and the stubs $0C/$0D/$0F/$13 (single RTS; $12 only transforms
itself into $13 and animates). Note: the $30BA, $32D6 and $3400 writes sit
in stretches the listing leaves uncounted ($30A5-$3135, $315A-$3338,
$335D-$3462) — verified here from the raw snapshot bytes, still to be
annotated in the coverage pass.

### The fire, conjure and head-bump handlers [2026-12-22]

Verified live with a store watchpoint on the room buffer $0510-$059E
(snapshot `play-round1.vsf`; scripts `work/s11-fire*.py`, `work/s12-probe*.py`)
and read in full in the disassembler (session 12 annotations).

`cell_write` $228B is the shared cell writer every mechanic uses:
`CPX #$FF / BEQ $2292 / STA $0510,X / RTS` — it writes A into room buffer
cell X (X=$FF skips the write). Twelve `JSR $228B` callers exist in the
game code: $2A00, $2A98, $2BF4, $2D13, $2F66, $30BA, $32D6, $3400, $357C,
$3618, $3A88, $3AE2 — among them the monster handlers (the type dispatch
targets $2A00-$36FF).

Two transition tables drive every cell change, one application per action:

- **`zap_table` $24C0-$25BF — fire and monster zaps.** Read by
  `fire_cell_apply` $3A73 (`LDA $24C0,Y` at $3A85, Y = the target cell's
  saved value) and by monster handlers (e.g. $30BA: `LDA $24C0,Y` before
  `cell_write` — monsters break blocks through the same table, the
  contributor's ground truth in code). Non-identity entries: $00→$02
  (conjure into an empty cell), $02→$00 (erase an orange block), $01→$01
  (white blocks indestructible), $0A→$00, **$5B→$1B and $5C→$1C (a
  hidden-content block reveals its item in one zap)**, $03↔$31 (the key
  spell — zapping a key toggles between two key graphics), $24↔$2E
  (the basic-fire item ↔ the 50-point diamond), $25→$27→$29→$25
  (big fire → fire-grows → 50-point item → big fire), and the
  attribute flags rotate down one step per zap: $C0+v→$80+v→$40+v→v.
- **`block_damage_table` $2700-$27FF — head-bumps.** Read by
  `player_state_step` $3ABD (`LDA $2700,X` at $3ADD, X = the probed cell's
  value). Non-identity entries: $02→$0A→$00 (two bumps destroy an orange
  block; $0A is the damaged state, solid per `cell_flags`), $01→$01
  (white blocks take no bump damage); attribute ranges $40+v→$C0+v,
  $80+v→v, $C0+v→v.

The player path: `player_action_dispatch` $3AA2 reads input $13 each
frame — bit 4 (fire) jumps to `fire_start` $37CC, bit 5 (C=) to
`fireball_start` $3877, otherwise the state timer at $3AB4 and step at
$3ABD run. `fire_start` sets state $0440,X=5, picks the fire-pose sprite
from the direction tables $3856 (X offsets) / $385A (Y offsets) / $385E
(sprite pointers), indexed by facing $0470,X | ($13&2) (0=left, 1=right,
2=down-left, 3=down-right), probes the target cell, and calls
`object_in_rect` $21CE on the target rectangle — **the enemy-occupied fail
case in code**: $21CE returns the slot of any active object whose bounding
box (tables $E7CC/$E8AC for X, $E83C/$E91C for Y, indexed by sprite pointer
$04F0,X, plus position) overlaps the rectangle, skipping the caller's own
slot; an object of type other than 2 aborts the fire (state restored, no
write), type 2 sets the flame's $0480,Y=$64 and plays sound $0A. With no
object, the target cell index/value ($32/$34) are saved into
$04D0,X/$04E0,X and `fire_cell_apply` $3A73 later writes
`zap_table[target value]` into the target cell through `cell_write`, then
redraws via $1C96. `player_state_step` $3ABD is the head-bump path: when
the timer $0490,X (loaded from $3B47[$0480,X]) expires, it probes cells
via `object_cell_test_near` $1BED and $1C25, and when both probe points
land in one solid cell writes `block_damage_table[cell value]` back.
`player_walk` $3729 handles walking (facing $0470,X = 0 left / 1 right,
walk-frame sprite $0470,X+$10). `fireball_start` $3877 (C=) requires
$4F=0 (no fireball in flight) and $42≠8 (stock head; 8 = empty), sets the
player to state 7 (casting), then activates a free object slot as a
type-5 fireball at the player's even-aligned position — sprite $7D,
colour 1, lifetime $0450,Y=$64 when the consumed stock value $42 is 0 else
$C8, sub-state $0480,Y=$42, direction from facing — and shifts the stock
queue (see "The fireball in flight and the stock queue").

Live results, cell by cell: FIRE facing left erased cell (2,8) $02→$00;
FIRE facing right erased cell (4,8) $02→$00; FIRE on an emptied cell
conjured $02 back — the target is always the cell adjacent in the facing
direction ($0470,X, set by the last horizontal input that actually moved
the player). FIRE down-left at the $01 white block (2,9) produced **no
change** (cell_write ran, wrote nothing) while the control fire at a $02
erased it — $01 is indestructible by fire as well as by jumping. JUMP into
the block directly above (3,7) changed $02→$0A on the first head-bump and
$0A→$00 on the second, both writes from the `JSR $228B` at $3AE2 — the
contributor's "jumping twice into a block breaks it" verified. Poking a
$5B hidden-content block into (4,8) and firing at it turned it into **$1B**
— the hidden item revealed, matching `zap_table[$5B]=$1B`; further zaps
leave $1B unchanged (identity). Conjuring needs **no support below**:
a 2026-12-22 probe conjured $02 into (4,8) both with and without a block
underneath (the earlier single failure into (4,9) had a different cause,
not isolated). The enemy-occupied fail case is confirmed in code (above);
a live probe that poked a creature into the target cell and fired still
erased the cell, but the probe is ambiguous — the type-8 handler
recomputes its X each frame from its patrol state and its own sub-handler
at $30BA applies `zap_table` itself, so the erase may have been the
creature's own zap rather than the player's fire. The same session
demonstrated the collision probe live the other way (see "The collision
probe, death and lives").

### Object dispatch: two tables by phase [2026-12-22]

`object_update` $2900 (called from the main loop $0864) loops over the 16
object slots X=$0F down to 0; for each active object ($0400,X≠0) it
dispatches on the type $0430,X through one of two split pointer tables,
chosen by the phase byte $0500,X, both calls self-modifying their JSR
operand:

- **phase = 0** → `object_state_handlers` $2927 (lo) / $293B (hi), 20
  entries: type 0 → `player_handler` $36DC, 1 → fairy $2A2D, 2 → flame
  $2AB0, 3 → $2ADD, 4 → $2C0C, 5 → `fireball_flight` $2D2B, 6 → $2E29,
  7 → $2EFB, 8 → creature $2F8B, 9 → $3136, 10 → $3339, 11 → collectible
  $3463, 12-19 → $3519-$36DB (not yet read).
- **phase ≠ 0** → `object_type_handlers` $2961 (lo) / $2975 (hi): types
  0,2,5,12,13,15,16,18,19 → `phase_clear` $2989 (clears $0500,X — a
  one-frame pause, e.g. the fireball's first frame after spawn); types
  1,6,7,8,9,10,14,17 → `falling_mode` $298F; types 3,4 → `state_restore`
  $29B3; type 11 → `item_remove` $29DD (deactivates — a collected item
  disappears).

`falling_mode` $298F tests the cell below via `object_cell_test_far`
$1BFB; on solid ground it deactivates the object and calls
`block_left_on_landing` $29E3, otherwise it falls 2px per frame with
colour 1 and alternating sprites $38/$39. `block_left_on_landing` $29E3
writes a block into the emptied cell — the value comes from
`landing_block_values` $2A0D (16 values $12-$2D) selected by the frame
counter $35 through the window thresholds `landing_window_thresholds`
$2A1D — then redraws and plays sound 6. This is the mechanic behind
ZZAP's "turning every guard it touches into a score-boosting item of
treasure": a monster hit by a fireball falls, lands and leaves a block
(see the fireball section below).

### The collision probe, death and lives [2026-12-22]

Hit detection is software, not the VIC collision bits. `object_behavior`
$2220 runs every frame from `player_handler` $36DC (before the state
dispatch): it builds the object's bounding box from its position
$0410/$0420,X plus the tables $E7CC/$E8AC (X low/high) and $E83C/$E91C
(Y low/high), indexed by sprite pointer $04F0,X, into $02-$05, and calls
`object_in_rect` $21CE, which returns the slot of any active object whose
box overlaps. On an overlap, dispatching on the **other** object's type
$0430,Y:

- type 5 (fireball) → ignored (fireballs never hurt through this probe);
- type $0B (the **fairy**, identified 2026-12-22 — see "The attract
  bonus-items table and the fairy") with sub-state $0480,Y=0 → collected:
  sub-state set to 3, the fairy counter $40 incremented (plotted as the
  panel's 'FAIRY n' by `fairy_counter_plot` $20B0), and every 10th
  collection grants an extra life ($3F incremented, capped at 5) with
  sound $0D, then +5000 panel points via `score_add_bcd` with X=$0F and
  sound 3; the collected object's phase≠0 dispatch (`item_remove` $29DD)
  deactivates it;
- any other type → `object_hit_reaction` $37AE (named `object_spawn` in
  earlier exports): skipped in the editor ($5A≠0) and when already in
  state 4; otherwise sets state $0440,X=4, sprite $1C, sub-state
  $0480,X=$50 (an 80-frame timer) and starts tune 2 through the music
  wrapper $1198 (A = tune number; `music_init` $C000 takes the tune
  number in A and computes X = 7×A into the tune table at $C720).

The player's state dispatch (`player_handler` $36DC, tables
`player_state_handlers_lo` $36EF / `_hi` $36F7) maps state 4 to
`player_death_anim` $3B50: it decrements the sub-state timer, alternates
the sprite $1C/$1D by frame parity and sinks the player 2px per frame
while `object_cell_test_far` returns 0; when the timer reaches 0 it sets
the death-complete flag $2E=1. The main loop checks $2E at $087C
(`lives_check`): panel update ($133F with Y=$10), then **DEC $3F — $3F is
the lives counter** (5 at the start of a game, capped at 5 by the
extra-life path); a negative result enters the game-over path at $08AC
($0D=1, high-score screen), otherwise respawn via $0833.

Live demonstration 2026-12-22 (`work/s13-probe2.py`): poking the round-1
creature (slot 4) onto the player's own cell with no joystick input
drove the player from state 0 to state 4 within 1.5 s — the hit reaction
through `object_behavior` → `object_in_rect`, caught mid-countdown at
sub-state 42 of the 80-frame timer.

### The fireball in flight and the stock queue [2026-12-22]

`fireball_flight` $2D2B (type 5, phase 0) runs the fireball each frame:

- lifetime $0450,X counts down; at 0 the fireball deactivates and clears
  $4F, the in-flight flag `fireball_start` checks;
- sprite from `fireball_sprites` $2E21 indexed by ($35&1) + 2×facing —
  two frames per direction: left $63/$64, up $65/$66, right $7B/$7C,
  down $7D/$7E;
- it probes ahead with up to 3 patterns (attempts in $0490,X; pattern
  index $04A0,X = 3×facing + $24 when state $0440,X≠0 — the state byte
  records the horizontal cast direction, selecting between two banks of
  12 probe/bounce tables: `fireball_probe_x_right` $2DD1,
  `fireball_probe_y_right` $2DDD, `fireball_bounce_right` $2DE9 for
  right-cast, and `fireball_probe_x_left` $2DF5, `fireball_probe_y_left`
  $2E01, `fireball_bounce_left` $2E0D for left-cast); on a solid cell
  (probe wrapper `s_1C5E` $1C5E) it bounces — the new facing comes from
  the bounce table;
- it moves 2px per frame by `fireball_delta_x` $2E19 / `fireball_delta_y`
  $2E1D (facing 0=left, 1=up, 2=right, 3=down) — the fireball ricochets
  around the room;
- on overlap with another object (its own bounding box through the same
  $E7CC-$E91C tables, then `object_in_rect`) it sets **that object's
  phase $0500,Y=1** and plays sound 5 — a hit monster (types
  1,6,7,8,9,10,14,17) enters `falling_mode` $298F, falls, lands and
  leaves a block via `block_left_on_landing` $29E3. The fireball itself
  is not deactivated by the hit.

The stock is an **8-slot queue at $42-$49**: `fireball_start` requires
the head $42≠8 (8 = the empty marker; round 1 starts with $42=8, so C=
does nothing until stock is collected), consumes the head as the
fireball's sub-state $0480,Y and lifetime selector ($64 = 100 frames when
the head is 0, else $C8 = 200), then `stock_queue_shift` $2293 shifts the
queue down one slot toward the head and appends 8 at the tail $49,
tail-calling $1FC5 (panel redraw). **Who refills the queue is solved**
(2026-12-22): the four walk-into fire handlers — walkinto_fire $1E0F
(cell $24) fills the first empty socket (value 8, below the count $41)
with 0, walkinto_big_fire $1E32 (cell $25) fills it with 4,
walkinto_fire_upgrade $1E55 (cell $26) raises the first 0 socket to 4,
and walkinto_fire_grows $1E76 (cell $27) increments the count $41 itself
when below 8 — each with sound 13, a slot redraw through $1FC5, 100
points and the cell erased. How the queue maps to the three bottom-panel
slots is *open*.

### Attribute bits are visual states [2026-12-22]

The cell-value tables form a consecutive row: `row_pointers` $2394-$23BF
(22 screen-row pointers for the play area, first $4028 — play-field row 0
is character row 1 of the screen at $4000, leaving row 0 for the status
panel; read by the frame-plotting loop at $2341, which writes characters
to screen RAM and colours to colour RAM at $D800), `cell_flags`
$23C0-$24BF (256), `zap_table` $24C0-$25BF (256), an ascending $00-$3F
table $25C0-$25FF (no reader identified), `graphics_remap` $2600-$26FF
(256), `block_damage_table` $2700-$27FF (256).

`cell_flags` (indexed by the room-buffer value) holds the solid flag in
bit 0: set for $01, $02, $0A, every $40-$7F and every $C0-$FF value;
clear for $00, the rest of $00-$3F and every $80-$BF value.
`graphics_remap` (read at $1A3C and $3DC2 to select the
graphics_lo/graphics_hi and colour_lo/colour_hi pointer tables that draw
a cell) is near-identity for $00-$3F except **$31→$11** (the key-spell
block draws with the key graphic), and maps $40-$7F→$02, $80-$BF→$00,
$C0-$FF→$0A. Together: **$40+v is a solid block that looks like an orange
block, $80+v is an invisible walk-through cell, $C0+v is a solid block
that looks cracked** — the attribute bits the editor's 1/2 keys set are
visual/physical states, and the zap rotation $C0→$80→$40→plain walks a
block through cracked → invisible → solid → normal. This also explains
the $5B/$5C hidden-content blocks (they draw as $02 because every
$40-$7F value maps to the $02 graphic) and the "invisible markers"
($8E/$9D/$A1… are $80+v cells). The status-panel label template is at
$17F0 (`panel_labels`, 40 bytes: "PL=  SCR=        BNS=        PTS=").

## Data tables

- Object system: 16 slots with state tables at $0400 (active), $0410
  (X/2), $0420 (Y), $0430 (type), $0460 (colour), $04F0 (sprite pointer),
  $0500 (phase) — the full record and the band-table writers are in "The
  sprite band system and the cast" above. The main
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
  identity: the HI rooms at indices 5, 15, 24, 33 map to records 27, 29,
  30, 33. *Live*: the room buffer $0510 is byte-identical to record
  `room_to_record[$1C]` whatever room is loaded.
- Attribute blob `room_attr_data` $B6CC: 6 shared records of per-cell
  attribute bytes, record `record_to_attr[cell record]` (table $1500,
  values 0-5), loaded into the second buffer $059F; `room_load` also
  sets $27/$28 from the 6-byte tables attr_param_lo $1524 /
  attr_param_hi $152A per attribute record ($27 = the colour-RAM byte
  written under every cell: $0B $0B $00 $0B $00 $0B; $28 = the VIC
  background $D021: $0C $0C $09 $0C $09 $0C). *Live*: $059F equals
  attribute record 0 while it is loaded. Each attribute byte selects
  the cell's **background** graphic via graphics_lo[attr&$0F] /
  graphics_hi[attr]. The six records [2026-12-22]: attr 0 = $32-$61,
  48 distinct values — brick variants plus the dragon statues flanking
  room 0's left/right edges (also used by the TP/HS records 34/35);
  attr 1 = $62-$64 row banding; attr 2 = $65-$68 checkerboard plus the
  $69-$7D hint-message grid at rows 4-6, cols 3-9 ('CAST A SPELL ON THE
  KEY AT "III - III"', room index 3 only — record_to_attr maps only
  cell record 3 to attr 2); attr 3 = $62-$7E banding with a dotted row;
  attr 4 = $65-$68 pure checkerboard; attr 5 = $32/$33 brick texture.

Cell values: 0 = empty, 1 and 2 = block types, higher values = object
markers — **semantics now largely solved, see "Cell-value semantics"
under Mechanics [2026-12-22]**: $03/$11/$2B/$31 = key (one per room;
$31 is the spell key), $04/$05 = door (one per room), $08 = open door
(runtime), $0B-$2E = the walk-into items (time, score, fire, life,
collectible-spawner, DESTRUCTION — see "The walk-into dispatch"),
$5B/$5C = hidden-content blocks, several values invisible. Objects do
NOT spawn from cell markers: each room's creatures come from its
128-byte object template at $EA00 + record×$80 (see "The full cast
across all rooms"). The 64-byte table `cell_flags` $23C0, indexed by cell value, marks bit 0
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
returns A=1, Y=$FF. The split tables cell_bitmap_dest_lo $E365 /
cell_bitmap_dest_hi $E3F4 map the 143 cell indices to bitmap addresses
($6140-$7B60, dest = $6000+idx×8; 24 bytes per char row of a cell,
352-byte jumps between game-cell rows), and cell_matrix_idx_lo $E247 /
cell_matrix_idx_hi $E2D6 give the matching matrix/colour-RAM indices.
Cell scanners: $1F0C finds the first cell valued $04-$08 (the door
set — the listing label `key_cell_scan` is swapped with $1F1E's, see
Mechanics); $1F1E finds $03/$11/$2B/$31 (the key set; listing label
`marker_cell_scan`), both from the room-start sequence $126E. `score_add_bcd` $1F39 adds BCD into the score digits at $36,Y.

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
The level-room coordinate of each room (1-1 … 8-6) is a separate table,
`room_level_room_table` $1B1F, and the per-room bonus time and BONUS
PRISON flag are in `room_time_bonus_table` $1B43 — see "The in-room
messages, the level-room table and the bonus timer" above.

### The bottom panel: ROUND label and fire-stock slots [2026-12-22]

The number after ROUND in the bottom panel **is the room's name** from
the tables above — verified visually by loading rooms and magnifying the
panel (room index 2 shows "ROUND 3", room index 5 shows "ROUND HI";
`work/s15-slots.py`, crops in /tmp). The panel-draw sequence at $09C0
(falling through from `s_09B7`, called from the respawn block at $0845)
draws, in order: `s_20BF`, `s_20CC`, `s_20F7`, the lives idols
(`s_1F90`), the fire-stock slots (`fire_slots_draw`), `s_20B0` and the room name
(`room_name_draw`).

The fire-stock slots work like this (all read 2026-12-22, rendered live
by poking state and respawning):

- **$41 = the number of stock icons drawn (1-8; 3 in a fresh game)**.
  `fire_slots_draw` $1FC5 selects a bitmap pointer from the table at $1FE3 by
  $41 — right-aligning the icon row ($7D80 for one icon, $7D60 for
  three, $10 less per extra icon) — draws the slot frame via `s_2150`
  with Y=$0C, then loops X=$41 down to 1 drawing each queue byte as an
  icon via `s_2150` (X = slot position, Y = graphic).
- **The queue $42-$49 holds the icon values: 8 = the empty hexagon
  socket, 0-7 = fire-power icons** (a fresh game reads $41=3 with all
  eight queue bytes 8 — three empty sockets, matching the round-1
  panel). `fireball_start` consumes the head $42 (8 = empty, cannot
  cast; 0 = a 100-frame fireball, 1-7 = a 200-frame one) and
  `stock_queue_shift` $2293 shifts the queue and tail-calls `fire_slots_draw` to
  redraw. Who writes $41 and refills the queue with non-8 values is
  *open* (no disassembled writer found; the collection path lives in
  undisassembled code).
- **`panel_update` $1FF3 animates the slot colours**: every fourth
  frame (counter $4B & 3) it advances $55 by $11 and writes that byte
  as 2×2 blocks into the colour matrix from $43B2, marching left two
  columns per step for $41 steps — cycling the icons' colours. The ZZAP
  screenshots catch different phases of this cycle (dark hexagons, a
  blue flame, yellow icons — all reproduced live by poking $41/queue
  and respawning). With $41=0 the DEX wraps and the loop runs 256
  steps, painting a wide swath — a degenerate state, not reached in
  normal play.
- `s_2150` $2150 is the shared icon drawer (X = position, Y = graphic,
  $02/$03 = bitmap pointer); `s_1F90` uses it for the lives idols
  (Y=$10 filled, $14 empty).

## Room graphics

Each cell is drawn in **two passes** over the 143-cell grid (13×11 game
cells of 24×16 px; game cell (col,row) = char cols 3·col..3·col+2, char
rows 2·row+1..2·row+2 of the cell-major bitmap at $6000 — char cell i at
$6000+i×8, matrix byte $4000+i, colour-RAM byte $D800+i):

- **Background pass** — `room_background_render` $1A6D loops X=0..$8E
  calling `cell_background_draw` $1A7D, which copies the 48-byte
  **attribute-byte** graphic ($29/$2A) flat into the bitmap (24 bytes,
  then dest += $128, then 24 more — the second char row lands at +320)
  and writes the room's constant colour $27 to six colour-RAM bytes
  (3, then +$25 so the second three land at +40); at the end
  `room_background_render` sets the VIC background $D021 = $28.
- **Foreground pass** — `masked_blit_all_cells` $1B67 loops all 143
  cells through `masked_blit_entry` $1B82 (which rebuilds the pointers
  via `cell_ptrs_build` $1A34) into `masked_blit` $1B85: per byte,
  result = (attribute-graphic byte AND `blit_mask_table`[value-graphic
  byte]) OR value-graphic byte — the **cell-value** graphic ($23/$24)
  supplies the foreground pixels and the mask index into the 256-byte
  table $CF00, the attribute graphic shows through where the mask
  allows. It also writes colour RAM ← $27 and the screen matrix ←
  ($25) (the value's colour pointer), three bytes per char row with the
  second row at +40. `s_1B72` $1B72 is the variant that skips cells
  whose value is 0 (partial redraws); the editor redraws through
  `cell_graphics` $3DB8 + `masked_blit`.

`cell_ptrs_build` $1A34 (X = cell index; alternate entry `s_1A37`
$1A37 skips the room_buffer load) builds the pointers: $23/$24, the
value graphic $E493[v]<<8 | $E483[v&$0F] (remapped through graphics_remap
$2600 first when $59 ≠ 0); $25/$26, the value colour pointer
$E605[v]<<8 | $E54C[v]; and $29/$2A, the attribute graphic
$E493[attr]<<8 | $E483[attr&$0F] from the attribute byte
(`room_buffer_attr` $059F). `record_pointer_load` $1A16 supplies the
destinations from the split tables: bitmap dest $1D/$1E =
cell_bitmap_dest_hi $E3F4 / cell_bitmap_dest_lo $E365 (= $6000+idx×8),
matrix $1F/$20 = $4000+idx (cell_matrix_idx_lo $E247 low,
cell_matrix_idx_hi $E2D6 + $40 high), colour RAM $21/$22 = $D800+idx.
The editor's variant `cell_graphics` $3DB8 adds the colour clamping
(value with bit 7 → colour index 0, ≥ $40 → 1, when $59 ≠ 0).

The data, all verified live by pointer arithmetic and watchpoints:

- Cell/attribute graphics at $941C-$B6CB: 185 records of 48 bytes (two
  24-byte bitmap rows), pointer(v) = $941C+48*v exactly, ending where
  the attribute blob begins. The split tables are graphics_lo $E483
  (16 lo bytes, cycling) and graphics_hi $E493 (185 hi bytes, ending
  exactly at $E54B). The same records serve as the cell-value graphics
  (foreground, indexed by cell value) and the attribute graphics
  (background, indexed by attribute byte); the per-byte mask they are
  combined through is the separate 256-byte `blit_mask_table` $CF00.
- Per-cell colours at $BB44-$BF99: 185 records of 6 bytes (two rows of
  three colour-matrix bytes) via colour_lo $E54C and colour_hi $E605
  (185 entries each; $E605+185 = $E6BE, where the coordinate tables
  begin).
- Remap table $2600: 64 entries, identity except entry 49 ($31) → $11.
- Sprite graphics in the video bank: 111 sprites, pointer p → $4000+p×64,
  pointers $11-$7F → $4440-$5FC0, 64 bytes each (21 rows × 3 bytes,
  multicolour); pointer $7F at $5FC0 is the blank sprite the object pass
  fills into unused pointer slots. The round-1 band-table pointers land at
  $4440 (player $11), $50C0 (flame $44), $5540 (creature $56), $5E40
  (fairy $7A) — live. Exec-watched during play: data, not code. The cast
  identities and colours are in "The sprite band system and the cast".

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
decoded and extensively annotated: voice parameter tables ($C0C4+ per
voice), the command pointer table $C256, tune table $C722, SFX pointer
table $CC2A and the SFX parameter buffer $CBF4-$CC07 are all labeled in
the listing. *Open*: the note-stream data format (how melody lines are
encoded in the tune data).

The table holds four tunes of 7 bytes each (`adc #$07` at $C00D). Which
plays when, *live* on 2026-12-27 in the game run from the listing's bytes
on the kit's C64 (`kit/c64/machine.js`), with `music_play` $1198 logged:
tune 0 at the start of a room ($11CE); tune 1 when the clock falls below
half ($11E0); tune 3 at game over ($08BF through $0F94), and it carries on
over the title screens, which are silent before the first game. Tune 2
starts from `object_hit_reaction` $37C8 when a monster touches Dana.
Tune 2 ends after 153 frames. The others repeat for as long as they play:
tune 0 every 1152 frames, tune 1 every 1470 and tune 3 every 3744. The 14
effects last from 16 to 81 frames. `test_sound.js` holds the page's
players to all of this.

Tune 3 opens with voice 3 resting: its first block, $CA0E, is `FF 80`, a
duration of 32 steps and then command 0, which leaves the waveform, the
envelope and the sustain at 0, so the voice is silent for 288 frames. The
driver still writes it a frequency, and because no arpeggio table is
chosen yet (the pointer $C113/$C114 is 0), it takes the steps from $0000
on (`lda ($F8),y` at $C4A4), the game's bitmap pointer at $02 among them.
Only $D40E/$D40F differ with what $02 holds, so none of it is heard. The
page's player keeps $88 there, the value in the running game from frame 31.

## The listing's error rate

Sample seed 42, 60 of 788 comments drawn at random, checked by the run's
own model (Mistral 5 Flash (Preview)[max]) — no independent checker was
available (the contributor did not authorize subagents), so this is a
self-check and reads as a lower bound on the true error rate. 7 of the
60 were wrong (11.7 %, 95 % Wilson interval 5.8 % to 22.2 %), well over
the mark of 2 in 60. The wrong comments: $1B41 called the last 2 bytes
of room_level_room_table an open per-character table; $1DC8 called the
high byte of a JSR instruction "the tail of the walk-into score amounts
table"; $2180 called a byte of the icon character stream "object
behavior data"; $2921 placed the object-loop-decrement label on a JSR
operand byte instead of the DEC instruction at $2922; $3E2A called a
padding byte after the FRONTSCREENDATA string "the editor data reference"
when the real space-erase handler starts at $3E2B; $CE78 misread the
cracker text "  TO  $" as "OCATED FR"; $E91C called the movement
tables "one byte per object type" when they are indexed by sprite
pointer. All 7 were corrected, plus 3 more outside the sample with the
same errors ($E7CC/$E83C/$E8AC movement tables, $217F icon stream). A
full audit is recommended.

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
- Sprite band system (`work/s11-*.py`, 2026-12-22): store watchpoints on
  $D000-$D01E caught every writer in a frame — only the four band copies,
  each writing its table's bytes straight through; VICE's internal VIC-II
  state and pixel-exact template matches confirmed the interleaved
  register layout, the object→sprite mapping and the round-1 cast
  identities at their predicted positions (scores in "The sprite band
  system and the cast").
- String sweep: 36 runs (min 5), all listed above or noise.
- Register census over the decoded blocks: table in this file's
  sources (`kit/cpu/census.py --live`, 2026-12-21); 44 instructions
  name 24 registers. The interrupt-path decode names $D012 (written by
  all four band routines) and $D019 (acknowledged in $157D); the census
  should be re-run at the coverage step.
- Session-13 probes (`work/s13-probe1.py`, `work/s13-probe2.py`,
  2026-12-22): conjure into (4,8) succeeded both with and without a
  block below (no support needed); poking the creature onto the player's
  cell with no input produced the hit reaction (player state 0→4, caught
  at sub-state 42 of the 80-frame death timer) — the software collision
  probe live; poking the creature into the fire target cell and firing
  still erased the cell, but ambiguously (the creature's handler moves
  it and zaps blocks itself).

# Solomon's Key — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: bronze (run of 2026-12-20/21, chosen by the contributor). The model
was Mistral 5 Flash (Preview)[max], not on the proven list, so the game
also waits on the maintainer's check in `kit/CHECKING.md` before any
later tier.

Done: orient (`orientation.md`, snapshots `entry`/`title`/`play-round1`),
media list (`media.json`, one file, answered `part --packed`: boot stub,
loader, packed cracktro and packed game in one), features (`features.md`,
`reference/`), text question settled (no charset; all text is ASCII drawn
into the bitmap), sweep (`facts.md`: string list, register census, dispatch
table, data regions), `symbols.json` and `listing.json` built from
`work/play-round1.vsf` (coverage 79.0 % explained of tracked bytes, code
57.8 %, data 84.0 %, after the coverage sessions named the object system,
music driver, input readers, screen drawing, the room data format, the
level editor, the room loader with its mapping tables, and the room
graphics system), Bronze
cut (`index.html`, `how-it-works.html` deleted), retrospective
(`kit-feedback.md`, lesson file).

2026-12-22 session (review ingestion + static decode, no new annotations
exported yet): the contributor supplied the ZZAP!64 issue 31 review scan
(`work/`, not committed) and block-mechanics ground truths. Findings,
all in `facts.md`/`features.md`: the top-panel label is **BNS** not BMS
(template bytes at $17F0; panel plotter $18F5, draw calls $17DD/$1819);
cell-value semantics largely solved by correlating three screenshots
with the room records — **key = $03/$11/$2B/$31 (exactly one per room),
door = $04/$05 (exactly one per room), $08 = open door written at
runtime, $58 = key-collected flag, $2C = room-change flag**, $24/$28 =
monster/fairy spawn markers, $5B/$5C = hidden-content blocks rendering
identical to $02, several invisible markers; the room-start script
`s_126E` read (erases the key cell and opens the door when $58≠0);
`play_input_read` fully read (bits 4-5 = fire/C=, rising-edge detected
against $2D) and `s_1967` = input conflict resolver (up cancels down,
left cancels right, fire cancels C=); round-1 object slots dumped
(types 0, 1, 2, 2, 8 active, phase 0 → second dispatch table). The
listing labels `key_cell_scan`/`marker_cell_scan` are swapped — fix in
the next annotation session.

2026-12-22 session 11 (sprite system solved, no new annotations exported
yet): the contributor asked for a cast widget and a raster-band widget
and for the cast sprites found and rendering with correct colours. The
sprite band system is now fully verified live (`facts.md`, The sprite
band system and the cast): the VIC-II sprite position registers are
interleaved X,Y pairs ($D000+2i = sprite i X, $D001+2i = sprite i Y —
c64-reference's $D208→$D008 example confirms it), each 34-byte band
table at $062E+band×$22 holds eight (X,Y) pairs + pointers + colours +
enable + X-MSB, `sprite_band_copy` $17B0 copies them straight to the VIC,
and the object pass $15D7 (band 3, line 202) rebuilds all four tables
every frame from the object slots, dispatching on object Y ranges that
match the band windows (40-94 / 94-148 / 148-202 / 202-40). The round-1
cast is identified and pixel-verified: slot 0 type $00 = the player
(ptrs $11-$18, colour $0A), slot 1 type $01 = fairy (ptrs $79/$7A,
colour $01), slots 2-3 type $02 = flame creatures (ptrs $43/$44, colour
$0E, one with 9-bit X via the X-MSB mask), slot 4 type $08 = brown
creature (ptrs $55/$56, colour $08); multicolour mapping %01→$D025
(black), %10→sprite colour, %11→$D026 (green); measured VICE palette in
`facts.md`; capture pixel = VIC (X+8, Y−15). Displayed positions lag the
object tables by one frame (band 3's copy runs before the object pass).
Also recorded: the contributor's ground truth that monsters break
destructible blocks (seen during emulator drives) — handler open.
The same session found the fire path by a store watchpoint on the room
buffer $0510-$059E: `cell_write` $228B is the shared cell writer (twelve
callers), the player dispatcher $3AA2 sends fire to $37CC and C= to
$3877, and live cell-by-cell results verified erase ($02→$00), conjure
($00→$02) and the two-bump head-bump ($02→$0A→$00, writes from the JSR at
$3AE2) — details in `facts.md`, The fire, conjure and head-bump handlers.

2026-12-22 session 12 (zap tables solved, annotation session applied,
coverage 79.0% -> 80.1% explained, code 57.8% -> 64.9%): the two
transition tables behind every cell change are read — `zap_table` $24C0
(fire and monster zaps, one application per press: $00->$02 conjure,
$02->$00 erase, $01->$01 indestructible, $5B->$1B / $5C->$1C hidden-content
reveal, $03<->$31 key spell, $24<->$2E marker<->item, $25->$27->$29->$25,
attribute flags rotate down $C0->$80->$40->plain) and `block_damage_table`
$2700 (head-bumps: $02->$0A->$00, $01->$01). The fire path is read in full:
`player_action_dispatch` $3AA2, `fire_start` $37CC (with `object_in_rect`
$21CE — the enemy-occupied fail case in code: any object in the target
rectangle aborts the fire; type 2 flames get sub-state $64 + a sound),
`fire_cell_apply` $3A73, `player_state_step` $3ABD (head-bump path),
`player_walk` $3729, `fireball_start` $3877 (C=; needs $4F=0 and $42<>8).
Live probes: fire vs $01 fails (indestructible by fire too); a poked $5B
hidden-content block became $1B in one zap (item revealed). Monster
handlers zap through the same $24C0 (e.g. $30BA) — the contributor's
monster block-breaking ground truth in code. Annotation session applied:
scanner labels swapped ($1F0C door_cell_scan, $1F1E key_cell_scan), 50
labels/comments/types for the fire path, band writers, allocators, probe
wrappers and both tables; symbols.json (129 blocks, 896 symbols, 174
comments) and listing.json (7543 records) rebuilt. Remaining open: a live
enemy-occupied probe, whether conjuring needs support below, the fireball
flight handler (type 5), and the NOT COUNTED data regions.

2026-12-22 session 13 (collision, death and fireball solved, annotations
exported, coverage 80.1% -> 81.0% explained, code 64.9% -> 65.6%): the
hit-detection question is answered — the game uses a software
bounding-box probe, not the VIC collision bits. `object_behavior` $2220
runs every frame from the player handler and calls `object_in_rect`
$21CE; an overlapping object of type other than 5 (fireball, ignored) or
$0B (collectible) jumps to `object_hit_reaction` $37AE (renamed from the
misleading `object_spawn`), which starts an 80-frame death animation
(state 4, `player_death_anim` $3B50) and tune 2; the main loop at $087C
then decrements the lives counter **$3F** (5 at start, capped at 5) and
enters game over at $08AC when it goes negative. Demonstrated live:
poking the creature onto the player's cell with no input produced the hit
reaction within 1.5 s. The type-$0B collectible grants an extra life
every 10 collected. The fireball is read in full: `fireball_flight` $2D2B
(lifetime $0450,X, sprite animation, 3-pattern probing with two banks of
probe/bounce tables selected by cast direction, ricochet movement 2px/frame
in four directions) and — the monster-killing mechanic — on touching an
object it sets that object's phase to 1, sending monsters into
`falling_mode` $298F (fall 2px/frame), which on landing deactivates and
leaves a block via `block_left_on_landing` $29E3 (value from a 16-entry
table by frame-counter window) — ZZAP's "turning every guard into an item
of treasure". The stock is an 8-slot queue at $42-$49 (head $42, empty
marker 8, shifted by `stock_queue_shift` $2293 after each cast; round 1
starts empty so C= was not exercised live). Both object dispatch tables
are mapped (phase 0: $2927/$293B; phase≠0: $2961/$2975 with phase_clear
$2989, falling_mode $298F, state_restore $29B3, item_remove $29DD). The
attribute bits are solved as visual states: `cell_flags` $23C0 (solidity
per cell value) and `graphics_remap` $2600 (cell value → graphics set;
$31→$11 key graphic, $40-$7F→$02 orange, $80-$BF→$00 invisible,
$C0-$FF→$0A cracked) — $40+v solid orange-looking, $80+v invisible
walk-through, $C0+v solid cracked-looking; this explains the $5B/$5C
hidden-content blocks and the $8E/$9D "invisible markers". Also typed:
`row_pointers` $2394 (22 screen-row pointers, play area starts at char
row 1, panel on row 0), `panel_labels` $17F0 ("PL= SCR= BNS= PTS="
template), the ascending $00-$3F table at $25C0 (no reader found).
Probes: conjuring needs no support below; the enemy-occupied live probe
stayed ambiguous (the creature moves itself and zaps blocks at $30BA).
Annotations applied in two passes (s13-annotations.txt, s13-annotations2.txt);
symbols.json and listing.json rebuilt. Stale doc fixes: the scanner label
swap was already applied in session 12 — facts.md/features.md said
"queued", now corrected. Remaining open: the stock refill writer, the
type-$0B identity, the unread object handlers (types 3,4,6,7,9,10,12-19),
the creature's sub-handlers, a clean live enemy-occupied demonstration,
and the NOT COUNTED regions (57 stretches, 12.4 KB).

2026-12-22 session 14 (the full cast across all rooms, annotations
exported, coverage 81.0% -> 85.0% explained, code 65.6% -> 70.8%): the
contributor asked that the cast table not stay round-1-only. The room
loader is solved: `j_1530` $1530 (from `s_13CC` $13CC, called by the
room-start script) copies a 128-byte object template from
**$EA00 + record×$80** (RAM under the KERNAL) into the object slots;
`room_to_record` $208C maps the 35 room indices to records (HI-named
rooms at indices 5→27, 15→29, 24→30, 33→33, each after the room named
5/14/22/30; rooms 30/31 are the normal rooms named 28/29; record 34 has
no objects at all, record 35 unmapped). All 36 templates were censused statically from the
snapshot and all 35 rooms loaded live (poke $1C=room, $3F=5, $2E=1 → the
main loop respawns into the room; `work/s14-rooms.py`, polling past the
respawn block's multi-second busy-waits). The cast is now 14 template
types plus the spawned child, each with handler, rooms, colour and
live-verified sprite pointers (`facts.md`, The full cast across all
rooms): player $00, fairy $01 (`fairy_walker` $2A2D — walks and breaks
blocks via `zap_table`), flame $02 (`flame_handler` $2AB0 — falls when
unsupported), ghost cycles $03/$04 (`ghost_cycle_a` $2ADD /
`ghost_cycle_b` $2C0C — dormant invisible → wake → ~4 s active → vanish
→ respawn), ricochet ball $06 (`ricochet_ball` $2E29 — fireball-style
movement, colour alternating $0E/$0A), block-breaker walker $07
(`block_breaker_walker` $2EFB — the contributor's monster
block-breaking, now fully in code), creature $08, nine-phase machines
$09/$0A (`substate_machine_09` $3136 / `substate_machine_0A` $3339 —
dispatch read, sub-handlers not), diagonal collectible $0B
(`diagonal_collectible` $3463 — bounces diagonally, every 10th grants an
extra life), vertical walker $0E (`vertical_walker` $351B — same break
skeleton moved vertically), spawner $11 (`spawner_11` $3652 — activates
type-$10 children, `spawned_child_10` $3595; record 15's room shows the
swarm), and $0F = a bare RTS. Fairies and the $0E walker share the
block-breaking skeleton with $07. Annotations in two passes
(s14-annotations.txt 25 calls, s14-annotations2.txt 30 calls) including
the template region labels every 8 records (the ledger counts 1024 bytes
of reach per label); symbols.json 151 blocks / 1026 symbols / 224
comments. New open after session 15: the $09/$0A sub-handlers, the
type-$10 child's full behavior, who writes $41 / refills the stock queue,
and the NOT COUNTED regions (46 stretches, 7.1 KB). Session 15 also
solved the ROUND label (it is the room's name from $2044/$2068 — room 5
shows "ROUND HI") and the slot display, and corrected the HI-room
indices (5, 15, 24, 33 → records 27, 29, 30, 33).

2026-12-22 session 15 (room messages, renderer and timer solved,
annotations exported, coverage 85.2% -> 87.0% explained, code 71.6% ->
76.0%): the in-room messages are solved and live-verified
(`work/s15-livemsg.py`, breakpoint at $127F captures the flash frame):
`room_message_plot` $1AC4 flashes "ROOM L-R" (template `str_room_template`
$1B16, digits patched from `room_level_room_table` $1B1F = level<<4|room
per room index) at bitmap $6E40 and "BONUS PRISON" (`str_bonus_prison`
$1B09) at $6930 when `room_time_bonus_table` $1B43 bit 7 is set — shown
for ~1.2 s between the two `room_background_render` $1A6D passes of
`room_start_script` $126E, the second erasing it. Live per room: room 0
"ROOM 1-1", room 2 "ROOM 3-1", room 3 "ROOM 3-2"+"BONUS PRISON", room 4
"ROOM 3-3", room 5 "ROOM 3-4", room 12 "ROOM 5-4"+"BONUS PRISON". The
level-room table decodes the progression: L1=idx0, L2=idx1, L3=idx2-5
(HI=3-4), L4=idx6-8, L5=idx9-15 (HI=5-7), L6=idx16-21, L7=idx22-27
(HI=7-3), L8=idx28-33 (HI=8-6), TP/HS=$00; the same table stamps the
reached room into the high-score entry at game over
(`highscore_entry_fill` $0B01, digits at $0D57/$0D59, score digits at
$0D3C-$0D41). The bonus timer is solved: `room_time_bonus_table` low 7
bits = time in units of 10000 (BONUS rooms idx 3/12/21/30 = $82; HI rooms
$02), loaded by `bonus_timer_init` $12F7 into the 24-bit BCD countdown
$3B:$3A:$39, ticked by `bonus_timer_tick` $1307 (subtract 2; at 0 →
$2E=1 + `room_draw` $22AE); live BNS=10000 (room 2) / 20000 (rooms
3/5/12). The screen architecture is verified end-to-end: cell-major
bitmap $6000 (char cell i at $6000+i×8, matrix $4000+i, colour RAM
$D800+i, font $FC00+char×8; $D018=$09 decodes to bitmap $6000 / matrix
$4000 in VIC bank 1), playfield 13×11 game cells at char cols 0-38 rows
1-22, top panel row 0, bottom panel rows 23-24. The renderer is two
passes: background `cell_background_draw` $1A7D (attribute-byte graphic
flat + colour RAM $27) and foreground `masked_blit` $1B85 (cell-value
graphic masked through `blit_mask_table` $CF00 + matrix colours);
`cell_ptrs_build` $1A34 / `record_pointer_load` $1A16 build the pointers
from the split tables cell_bitmap_dest_lo/hi $E365/$E3F4 and
cell_matrix_idx_lo/hi $E247/$E2D6. The six attribute records at $B6CC
are decoded (attr 0 = bricks + the dragon statues flanking room 0; attr
2 = checkerboard + the $69-$7D hint grid 'CAST A SPELL ON THE KEY AT
"III - III"' in room index 3 only, pointing at 3-3 = room index 4).
Cell-value graphics verified by crop: $09 = maroon mushroom/tree-cap
(not an arch), $0F = yellow diagonal streak, $1C/$2E = blue oval /
diamond flanking the key vertically in room index 4 col 6. Corrected:
facts.md's "name-entry charset at $1B1F" claim — no disassembled reader
uses those bytes as a charset; the verified readers are the level-room
and time/bonus tables (the charset location is open). Annotations:
s15-annotations2.txt (85 calls) + s15-annotations3.txt (2 comment fixes);
symbols.json 152 blocks / 1029 symbols / 255 comments. New open: the
name-entry charset location, the $41 writer / queue refill, the $09/$0A
sub-handlers, the type-$10 child, the NOT COUNTED regions (46 stretches,
7.1 KB).


What Silver needs, in workflow order:

- media answers: done — the one file is answered `part --packed`
- annotation and coverage (`50-coverage`): the decode is partial
  (traced from $080F and $1569); the untracked data regions are listed by
  `coverage.py --live` (46 stretches, 7.1 KB — the largest $C766-$CA77
  music tune data and $FD00-$FEFF just past the template labels' reach;
  the rest are
  small gaps between decoded routines); the coordinate/movement
  tables under the KERNAL ($E6BE-$E91C) are
  named leads; the save routine
  that uses FRONTSCREENDATA ($3E0A, no decoded reader yet) is open; the
  room-cell value semantics are largely solved (key, door, spawn markers,
  hidden-content and attribute-state cells — `facts.md`), the remaining
  identities ($09, $0F, $1C/$2E, $4D/$6E) and the unread object handlers
  are open
- verify (`60-verify`): **done (session 22)** — live tests recorded in
  `facts.md`; the listing sample drawn (seed 42, 60 of 788), checked and
  recorded in `game.json`'s `accuracy` ledger; 7 of 60 wrong (11.7 %,
  over the mark of 2 in 60), all corrected plus 4 more outside the
  sample; **a full audit is recommended** — the sample was self-checked
  (no independent checker available) and is well over the mark
- inputs (`65-inputs`) if a step needs a recording
- the full minisite (`70-minisite`): How it works, Discoveries, Source
  tab from `listing.json`, Levels, Graphics (the game has moving
  things), optional Play
- reader review (`75-review`)

## Minisite widget plan: the block mechanics (contributor request, 2026-12-22)

The contributor asked for widgets demonstrating the block mechanics —
conjuring a block into an empty square, erasing an existing block,
zapping an indestructible block or an enemy-occupied square failing,
jumping twice into a block breaking it, items revealed by zapping
certain blocks (some themselves conjured) — "by running the decoded
real game code".

Kit rules that govern this (`kit/skills/core/70-minisite`, AGENTS.md
"No binaries"): a **widget may run the game's own code on the listing's
bytes** through the kit's 6502 simulator `lib/cpu6502.js` as `C64Cpu`
(the skill names exactly this pattern; the wizball `graphics.html#cast`
widget "moves sprites with the game's own code"), drawing from
`listing.json` via `C64.load`. A page never carries the whole program
or enough of the game to rebuild it, and a **Play tab remains a port**:
the game's logic written again in JavaScript and checked against the
game's own code, never that code run on a model of the machine. So the
block-mechanics widgets can run the decoded routines (once decoded and
verified) on the listing's bytes; any full playable tab must be ported.

Each widget needs, per the skill: the routine decoded and verified; a
comparison against the game while the mechanic runs (a pass-by-pass
trace of the game's own variables recorded in the emulator); a node
test beside the page (`test_<what>.js`, CI-run, taking the port/block
from the page via `kit/scripts/port_check.js`); and a `facts.md` note
on how it was checked. Room data and cell graphics embed as data (a
level, the pictures a viewer shows — allowed); the program does not.

Decode targets the widgets map onto (all open, in priority order):

1. **The fire handler** — read in full 2026-12-22 (session 12): see
   `facts.md`, The fire, conjure and head-bump handlers. Conjuring needs
   no support below (probed 2026-12-22, session 13). Remaining: a clean
   live probe of the enemy-occupied fail case (the session-13 attempt was
   ambiguous — the creature moves itself and zaps blocks at $30BA; freeze
   its patrol state or use a different monster).
2. **The head-bump handler** — read in full 2026-12-22: `player_state_step`
   $3ABD writes `block_damage_table` $2700[cell value] back through
   `cell_write`; $02→$0A→$00 over two bumps, $01 identity.
3. **The hidden-content transition** — solved 2026-12-22: `zap_table`
   $24C0 maps $5B→$1B, $5C→$1C (verified live by poking $5B next to the
   player and firing); the attribute flags rotate down $C0→$80→$40→plain
   per zap, and session 13 solved what the flags mean: $40+v solid
   orange-looking, $80+v invisible walk-through, $C0+v solid
   cracked-looking (`cell_flags` $23C0 + `graphics_remap` $2600;
   `facts.md`, Attribute bits are visual states) — the $8E/$9D/$A1…
   "invisible markers" are $80+v cells. Remaining: what walking into an
   $80+v cell does.
4. **The object handlers** — both dispatch tables mapped and nearly all
   cast handlers read (sessions 13-14; `facts.md`, Object dispatch and
   The full cast across all rooms): player, fairy, flame, ghost cycles,
   ricochet ball, block-breaker walker, vertical walker, diagonal
   collectible, spawner. Unread: the nine-phase sub-handlers of $09/$0A,
   the type-$10 child's full behavior, the creature's sub-handlers
   ($2FAF-$3107), types 12-19 (mostly stubs).
5. **`panel_update` $1FF3 and the bottom panel** — solved in session 15
   (`facts.md`, The bottom panel): the ROUND label is the room's name
   ($2044/$2068), the slots are the fire-stock display ($41 icons from
   the queue $42-$49 via `fire_slots_draw`/`s_2150`, 8 = empty socket), colours
   animated by `panel_update`. Remaining: who writes $41 and refills the
   queue (undisassembled collection path).
6. **Annotation queue** (session 14 applied the room loader, the object
   templates, the full cast handlers and the sub-state pointer tables;
   symbols.json 151 blocks / 1026 symbols / 224 comments, listing.json
   8996 records): routines still
   keeping automatic names (listed by listing.py); finish reading
   `s_126E`'s draw calls; name the remaining panel template $182C and
   plotter $18F5; type the object slot tables; work through the NOT
   COUNTED regions (57 stretches, 12.4 KB — largest $E9F7-$FAF2 under the
   KERNAL).

## Minisite widget plan: the cast (contributor request, 2026-12-22)

A cast widget showing every enemy encountered in the levels, including
special actions (the contributor has seen enemies break destructible
blocks during emulator drives). **The full cast is now known** (session
14, `facts.md`, The full cast across all rooms): 14 template types plus
the spawned child, each with its handler, the records/rooms it appears
in, its colour and its live-verified sprite pointers — player $00,
fairy $01, flame $02, ghost cycles $03/$04, ricochet ball $06,
block-breaker walker $07, creature $08, nine-phase machines $09/$0A,
diagonal collectible $0B, vertical walker $0E, spawner $11 and its
type-$10 child. Every room's roster comes from its 128-byte object
template at $EA00+record×$80 (census method in `facts.md`), so the
widget can enumerate the cast per room from the listing's data. The
round-1 pixel-verification facts still hold for drawing: the player
(slot 0, type $00, sprite pointers $11-$18, colour $0A light
red), the fairy (slot 1, type $01, pointers $79/$7A, colour $01 white),
the flame creatures (slots 2-3, type $02, pointers $43/$44, colour $0E
light blue — one instance uses 9-bit X through the X-MSB mask) and the
brown/green creature (slot 4, type $08, pointers $55/$56, colour $08
brown). Sprite graphics: pointer p → $4000+p×64, pointers $11-$7F →
$4440-$5FC0, 64 bytes each (21 rows × 3 bytes, multicolour); bit pairs
%00 transparent, %01 → $D025 (black here), %10 → the sprite's colour,
%11 → $D026 (green here). The measured VICE palette is in `facts.md` —
use it, not a recalled palette. Capture pixel = VIC (X+8, Y−15); sprite
X = bitmap column + 24, sprite Y = bitmap row + 50. The widget can draw
each cast member from the listing's sprite bytes with these colours
(data a page may carry), and demonstrate special actions by running the
decoded handler on the listing's bytes via `C64Cpu`. Special-action
chains now in code (sessions 13-14, `facts.md`): a fireball touching a
monster sets its phase to 1 → `falling_mode` $298F → it falls, lands and
leaves a block (`block_left_on_landing` $29E3); the walkers (fairy $01,
$07, vertical $0E) run a 3-frame break sequence and write `zap_table`[cell]
through `cell_write` when blocked; the ghost cycles ($03/$04) wake, live
~4 s, vanish and respawn; the spawner ($11) activates type-$10 children;	ouching a monster kills the
player (`object_hit_reaction` $37AE → 80-frame death animation → life
lost from $3F). Each
widget needs the emulator trace comparison, a CI-run node test via
`port_check.js`, and a `facts.md` note, per the block-mechanics plan
above.

## Minisite widget plan: the raster bands (contributor request, 2026-12-22)

A widget showing the four raster interrupt bands over a play screenshot,
hovering or clicking a band to show what it drives. Verified facts
(`facts.md`, Timing and The sprite band system and the cast): the IRQ
fires at lines 40/94/148/202 (the frame capture sees the switches one
line late, at 41/94/148/203); the dispatcher $1569 reads the band counter
$12 and vectors through $1590/$1594 to the band routines $1598/$15A5/
$15B2/$15BF; each routine runs `sprite_band_copy` $17B0 on its 34-byte
table at $062E+band×$22 (eight interleaved (X,Y) pairs → $D000-$D00F,
pointers → $43F8-$43FF, colours → $D027-$D02E, enable → $D015, X-MSB →
$D010) and sets $D012 to the next band's line; band 3 (line 202) additionally
runs the object pass $15D7 (rebuilds all four band tables from the object
slots), the music tick $C135, the panel update $1FF3 and `INC $2F` (frame
counter). Band windows: 40-94, 94-148, 148-202, 202-40 (wrap); an object
whose Y straddles a boundary is written into both adjacent tables with one
shared sprite index. Live round-1 enable masks per band: $80 / $83 / $C3 /
$80. The widget draws the band boundaries over the screenshot (capture
pixel = VIC (X+8, Y−15) for sprites, (col+32, row+35) for bitmap cells)
and lists each band's routine and work; the band tables themselves embed
as data.

## Minisite widget plan: walk-into effects (contributor idea, 2026-12-22)

A widget listing every cell that does something special when the player
walks into it — apart from the monsters that kill on touch (hit
detection, session 13). Idea noted during session 16 while reading the
walk-into dispatch; all facts below verified in the code
(`facts.md`, "The walk-into dispatch").

The mechanism: every frame the main loop (call at $0866) runs
`walkinto_dispatch` $1CB0, which probes the cell at offset (4,8) from
the player (object slot 0) through `object_cell_probe` $1C4F / the cell
lookup at $1C6D, and when the probed cell value is < $40 dispatches
through the 64-entry table pair `probe_handler_lo` $1CCF /
`probe_handler_hi` $1D0F by patching the jmp at $1CCC — values ≥ $40 do
nothing. The widget can run the decoded code
(the dispatch plus the handlers at $1D4F-$1EFF) and show, per cell
value, the cell graphic (from the room records) and the effect:

| Cell value | Effect on walk-into | Handler |
|---|---|---|
| $03, $11, $2B | the KEY: sets the key flag $58=1, finds the door, animates it open (writes $08) with waits, sound 3 | $1EB0 |
| $31 | the spell-room key: sets $4A=2, then the same key collection | $1EEA → $1EB0 |
| $08 | the open door: increments the room-change flag $2C, clears $58 | $1D50 |
| $0B | TIME ×2: doubles the BCD bonus timer, +1000 panel points | $1D57 |
| $0C | TIME ×5: multiplies the bonus timer by 5, +1000 panel points | $1D62 |
| $0D | +1000 panel points, and doubles the timer too when $4E ≠ 0 (below half time) | $1D6D |
| $0E | +1000 panel points, and doubles the timer too when $4E = 0 (above half time) | $1D7C |
| $0F, $10 | spawns a type-$0B **fairy** at the **door's** cell coordinates (the handler scans for the door first; free slot searched from 15 down, none free → nothing), +1000 panel points | $1D8B |
| $12-$22, $28, $29, $2D, $2E | score items (treasures): panel awards 100…100000 from the embedded table at $1DC8+Y (see below), sound 1, cell erased and redrawn | $1DCC |
| $23 | EXTRA LIFE: lives $3F++ when below 5, sound 13, redraws the lives idols, +1000 panel points | $1DF7 |
| $24 | FIRE: fills the first empty stock socket (queue value 8) with power 0, sound, redraws the slots, +1000 panel points | $1E0F |
| $25 | BIG FIRE: fills the first empty socket with power 4 | $1E32 |
| $26 | upgrades the first power-0 socket to power 4 | $1E55 |
| $27 | FIRE GROWS: increments the stock count $41 (capped at 8), sound, redraws, +1000 panel points — **this is one writer of $41** | $1E76 |
| $2A | sets phase 1 on every active type-$03/$04 (ghost-cycle) object, +1000 panel points | $1E8E |
| all other values < $40 | nothing (a bare rts) | $1D4F |

The common exit $1EF1 erases the probed cell (writes $00 into
`room_buffer` at the probed index $32) and redraws it through
`masked_blit`, so collected items disappear. All three open items from
the first draft of this note are now solved (2026-12-22, session 16):

- **$4E is the low-time flag**: `low_time_warning` $11B0 (called every
  frame at $0874) compares the bonus timer against per-room limits
  (tables $1211/$11ED) and sets $4E=1 with tune 1 when the timer crosses
  below the limit, clears it with tune 0 when it crosses back above — so
  $0D doubles the time only when time is already low, $0E only when it
  is not (`facts.md`, The time bonus and the low-time warning).
- **The score amounts are known**: `score_add_bcd` $1F39 adds three BCD
  bytes read at `score_amounts` $1F57+X to the score bytes at $36-$38; X
  is a byte offset (X=0,3,…,24 → byte values 10…10000; X=9 → byte 100,
  used by every non-score handler; X=$0F → byte 500 for the fairy). The
  panel plotter `digit_plot` $210D appends a trailing '0', so the PANEL
  shows 10× the bytes: treasures 100…100000, bonus items 1000, fairy
  5000 (live-verified 2026-12-22, work/s16-paneltest.py). The walk-into
  items pass X from `walkinto_score_amounts` $1DDA: $12-$19 → panel
  100,200,500,1000,2000,5000,10000,20000; $1A-$21 the same again; $22 →
  50000; $28/$29/$2E → 500; $2D → 100000 — matching the game's own
  attract table (below) row for row.
- **The census is done**: all 36 cell records were counted — the HS
  record 35 carries one of nearly every item value (it displays the item
  graphics), and the real rooms use $0B in records 12,13; $0C in 10,18;
  $0D in 14,29; $0E in 21; $0F in 13 records; $1A in 7,17,31; $1B in 5;
  $1C in 4,16,29; $1D in 14,16,17,27,29; $1E in 8,20,23; $1F in 6,12,14;
  $20 in 21,23; $21 in 10,31; $22 in 20,23,32; $24 in 0; $25 in 4,6,8,26;
  $28 in 11 records; $2A in 14,21,24; $2E in 4,7; $31 (spell key) in
  4,13,21,32.

Two more facts the widget should show: the **spell key** $31 sets
$4A=2 — the room step the main loop adds to $1C at a door — so the door
after it skips one room (reset to 1 at the next room start); and at every
room change `time_bonus_award` $117B adds the remaining time (shifted
right 4 bits into the score bytes, which the panel displays ×10 — so the
bonus ≈ the remaining time itself, exactly as the ZZAP!64 review
describes: "Going through the exit door converts all the remaining time
into bonus points").

**The game's own attract-cycle bonus-items table** (`bonus_items_table`
$0DC8-$0F73, 11 strings, drawn by `attract_bonus_screen` $0D7C over the
room-35 record whose cells supply the item graphics) prints the treasure
values 100…100000 — matching the walk-into code exactly under the panel's
×10 display rule — and names the bonus cells: $24=FIRE, $25=BIG FIRE,
$26=FIRE GROWS, $27=SCROLL, $28/$29=EXTRA RANGE, $2A=DESTRUCTION,
$0B=TIME *2, $0C=TIME *5, $0D=TIME 50%, $0E=TIME 100%, $0F/$10=FAIRYS.
The names for $27 (SCROLL — the contributor's explanation: the bottom
panel draws the fire stock as a scroll-like strip of socket icons, and
$27's handler extends it by incrementing $41) and $26 (FIRE GROWS — its
handler raises the weakest fire's power 0→4) are reconciled; $28/$29
(EXTRA RANGE) remain open — the handler mechanics
are the ground truth. $2A (DESTRUCTION) is reconciled (session 17): walking
into it phases every falling star, which falls as a white sparkle and leaves
a pickup block where it lands — see `facts.md`, The falling stars and the
$2A DESTRUCTION item. The table also identifies the type-$0B
collectible as the **fairy**: the panel's 'FAIRY n' counter ($40, plotted
by `fairy_counter_plot` $20B0) increments per collection, every 10th
grants an extra life, and the ZZAP screenshots show 'FAIRY 2'/'FAIRY 4' —
see `facts.md`, The attract bonus-items table and the fairy.

Open questions for the code (from `features.md`, updated 2026-12-22):
which blocks can be removed (StrategyWiki says the grey ones cannot,
second-hand; the contributor says indestructible blocks and
enemy-occupied squares make zapping fail); jumping and fire+down (old
live probes showed no response — fire is rising-edge detected, so held
probes register once, and the position may have been a fail case); the
fire and head-bump handlers (see the widget plan above); fireballs
(read in full, session 13) and the bottom-panel slots (solved, session
15 — `facts.md`, The bottom panel); what the invisible $80+v markers ($8E/$9D/$A1…) are for — walking into them does nothing (the dispatch ignores values ≥ $40), so their trigger is elsewhere; extra rooms in levels 5, 14, 22, 30
(the HI rooms at indices 5, 15, 24, 33 — mapped, session 15);
what the disk-save routine saves as FRONTSCREENDATA (the filename at
$3E0A has no decoded reader yet); what cell attribute bits 6/7 mean;
how monsters break destructible blocks — SOLVED session 17 (see
`facts.md`, Which creatures break blocks: the fairy $01, both falling
stars $03/$04, $07, $08, $09, $0A, the vertical walker $0E and the
spawner's children $10 all run the zap_table break sequence; the flame,
fireball, ricochet ball, collectible, spawner and stubs cannot); the font routine and
glyph data; whether the crack patches the game (needs an original
release to compare — ask the contributor); what the credits string at
$08DA is (cracker or developer addition); which keyboard keys map to
which actions; the identity of cell values $09 (mushroom graphic, no walk-into effect), $4D/$6E (block-like); the
room-count discrepancy (wiki 33, ZZAP 20, code 36 records wrapping at
34); whether the game is keyboard-playable despite ZZAP's "joystick
only" header.

Open questions on the interrupt path, objects and sound: the write that
enables the raster IRQ ($D01A=$F1 live, writer not yet traced); the
coordinate/movement tables under the KERNAL ($E6BE/$E74D
coordinates, $E7CC-$E91C movement) — their format; the music driver
$C35E-$C613 and its note data (decoded, not read); the sound-effects parameter format ($CBF4 block, pointers $CC2A);
how the game detects sprite hits (the $D019 collision bits latch but no
reader of $D01E/$D01F is decoded — hits may be software position checks
in the object code); the bytes at $E9A4-$E9DB under the KERNAL; the main
loop's game logic (partially decoded — the object loop $2900 and the
scripted sequences $126E/$0F94 are named; $126E is now read as the
room-start script, see `facts.md`); how BASIC's parser walks the
deliberately awkward boot stub (the SYS to $0812 is verified live; the
byte-level parse was not chased).

2026-12-22 session 17 (falling stars solved, $2A DESTRUCTION live-verified,
block-breaker survey done, annotations exported): the contributor corrected
the "ghost" nomenclature — the type-$03/$04 creatures are falling stars
(white burst spawn/vanish sprites $3E-$40 colour 1, spinning ball active
phase, falls when unsupported) — confirmed against the sprite data rendered
from the snapshot and live. Renamed `walkinto_ghost_phase`→
`walkinto_destruction` $1E8E, `ghost_cycle_a/b`→`star_cycle_a/b`
($2ADD/$2C0C) via work/s17-star-apply.txt; symbols.json and listing.json
rebuilt. The $2A walk-into was demonstrated live in room 16 with
frame-stepped captures (work/s17-destruction.py, work/s17b-destruction.py,
screenshots work/s17*-*.png): +1000 panel (PTS field shows 1000), the cell
erases, every active star falls as a white sparkle (sprites $38/$39,
colour 1, net 1px/frame) and leaves a pickup block where it lands (value
from landing_block_values $2A0D by frame-counter window — $16/2000 pts and
$26/fire item observed; 20000 pts = $19 is possible), then resets to its
saved spawn position (a star phased before ever waking restores to (0,0)
and is stuck off-screen; one phased while awake respawns and resumes).
The block-breaker survey (contributor request): a whole-image byte scan
found all ten zap_table $24C0 readers and the single block_damage_table
$2700 reader — breakers: fairy $01, stars $03/$04, $07, $08 ($30B7),
$09 ($32D3), $0A ($33FD), vertical walker $0E, spawned child $10, plus the
player's fire ($3A85) and head-bump ($3ADD, block_damage_table only);
non-breakers: flame $02, fireball $05 (its zap runs in the player's
fire_cell_apply), ricochet $06, collectible $0B, spawner $11, stubs
$0C/$0D/$0F/$13. Recorded in facts.md (The falling stars and the $2A
DESTRUCTION item; Which creatures break blocks). The $30BA/$32D6/$3400
writes sit in still-unannotated stretches ($30A5-$3135, $315A-$3338,
$335D-$3462) — verified from raw bytes, annotation still queued in the
coverage pass.

2026-12-23 session 18 (the $08/$09/$0A sub-state machines fully read,
coverage 91.1% -> 93.1% explained, code 82.5% -> 92.0%): the three
NOT COUNTED sub-handler stretches are now annotated. All three machines
share one nine-phase block-breaking walker skeleton, read in full from
their pointer tables:

- **Phase 0 (patrol)**: probes solid ground below (offsets +3,+16 and
  +6,+16 via s_1C5E); if neither is solid, enters phase 8 (fall) with
  sound $0B. If ground exists, probes ahead in the facing direction
  (left: -1,+2; right: +10,+2). A solid cell ahead saves its index
  ($0490,X) and value ($04A0,X) and enters phase 3 (wind up break). No
  block ahead but no ground below-ahead flips facing (ledge turn).
  Otherwise walks 1px.
- **Phases 3→2→1 (break)**: phase 3 redraws the saved cell with graphics
  $30 (first crack frame), phase 2 with $2F (second crack frame), phase 1
  applies zap_table[saved value] through cell_write $228B — the actual
  break — flips facing, and returns to phase 0.
- **Phases 8→7→6→5→4 (fall and vanish)**: phase 8 falls 4px/frame until
  solid ground is found below, then phases 7-5 play a 4-frame white
  vanish animation (sprites $3E→$3F→$40, colour white via $0460,X=1) and
  phase 4 deactivates the object (type=0).

The variants: **$08** (`substate_machine_08` $2F8B, pointers
$2F9D/$2FA6, sub-handlers $2FAF-$3135) lunges 2px at the player within a
15px box; **$09** (`substate_machine_09` $3136, pointers $3148/$3151,
sub-handlers $315A-$331A) spawns a type-$10 child when the player is
within 15px (free slot from 15 down, child facing=parent×2, sprite
$63+facing×2, 50-frame cooldown $04C0,X=$32, sound 0); **$0A**
(`substate_machine_0A` $3339, pointers $334B/$3354, sub-handlers
$335D-$3444) is a plain walker with no player interaction.

Also annotated this session: `cell_redraw_if_not_indestructible` $1C96
(the shared cell redraw helper used by all break sequences),
`cell_graphics_ptrs_build` $1A37 (builds graphics/colour pointers for a
cell redraw), the star's block-break sub-handlers (`star_break_probe`
$2BA5, `star_break_sequence` $2BD7), `music_command_dispatch` $C35E (the
music driver's command interpreter), the sfx_start SID writer tail
($CA98), `attract_title_screen` $09D6 (the attract mode copyright screen),
`highscore_sort` $10ED (the high-score table bubble sort),
`editor_exit_restore` $3C48 (the editor Q-key exit), `lives_display_draw`
$1F90 (the lives/idol panel), and `name_entry_input` $1035 (the name-entry
input handler with auto-repeat).

Remaining work queue: the under-KERNAL coordinate/movement tables
($E6BE-$E91C, ~400 bytes across 6 tables), the music tune data
($C766-$CA77, 786 bytes — the largest NOT COUNTED stretch), the sfx
parameter data ($CC6E-$CEC7), the zp save buffer tail ($0703-$07E7), and
several small code gaps ($36FF-$3728, $3769-$37AD, $390F-$3A72,
$3F6D-$3FFE). NOT COUNTED is now 19 stretches / 3122 bytes (was 22/4008).

2026-12-23 session 19 (music system, player states, zero NOT COUNTED,
coverage 93.1% -> 94.2% explained): the music driver is fully mapped —
23 command handlers (from the pointer table $C256), the tune note-stream
data $C766-$CA77, the frequency table $C66E (51 word pairs), the SFX
pointer table $CC2A and parameter blocks, the SFX player code
$CD8F-$CE37. The player state handlers are read: state 0 (standing)
$390F, state 1 (walking) $3966, state 2 (falling) $39CC, plus the state
transition helpers $36FF/$3713/$3769/$3862 and the fire crack frames
$3A8E/$3A96. The editor cursor position display $3F7C. The under-KERNAL
coordinate tables $E6BE/$E74D (143 entries each) and movement tables
$E7CC/$E83C/$E8AC/$E91C typed at full extent. Cracker residue identified
at $CE38-$CEC7 ("START OF BLOCK $", "RELOCATED FROM $") and $CD87
(CHROUT debug). **NOT COUNTED is now ZERO stretches** — every byte the
game uses is accounted for in the ledger. The remaining work queue items
are bare (tracked but uncommented) runs, lower priority: $CA97 (sfx_start
self-modifying operand), $CD16 (SFX helper), various data tables
($C62E, $C726, $E200, $C6E3, $3E85, $2EB3, $1395), and small code gaps
($1933, $187D, $1079).

2026-12-23 session 20 (work-queue clearance, coverage 94.2% -> 97.8%
explained, code 97.9%, data 97.8%): cleared ~30 bare work-queue items —
the SFX parameter data and player code, the font/string plotters, the
name-entry routines, the music voice SID writer, the editor activation
check, zero-page variables, the music effect tables, the low-time
limits, the object dispatch table high bytes, the panel draw calls, the
SID clearer, the attract wait, the input conflict resolver, the
high-score routines, and various small data tables. Bare bytes 2976 ->
1111 (2.2%). Auto-named routines 37 -> 20. NOT COUNTED remains at zero.
symbols.json 160 blocks / 1247 symbols (440 user) / 469 comments. The
remaining 20 auto-named routines and 1111 bare bytes are the last
coverage items before the verify step (60-verify).

2026-12-23 session 21 (100% coverage reached): cleared every remaining
bare byte — the 17 object slot tables ($0400-$0500), all zero-page
variables ($00-$59, $F8-$FE), the sprite band table bytes, the music
voice parameter tables ($C0C4-$C134, three 35-byte tables documented
byte by byte), the SFX parameter buffer ($CBF4-$CC0A), all
self-modifying code operands, and the high-score data. **Coverage:
100.0% explained — 0 bare bytes.** Code 11991/11991 (100.0%), data
39026/39026 (100.0%). All 13 memory regions at 100%. NOT COUNTED at
zero. symbols.json 160 blocks / 1252 symbols (757 user) / 788 comments.
The 8 remaining auto-named routines are KERNAL/basic-system addresses,
not game code. The coverage step (50-coverage) is complete; the next
step is verify (60-verify).

2026-12-23 session 22 (verify step — sample drawn, checked, corrected):
the 60-verify sample is done. Drew 60 of 788 comments at random (seed
42, `work/reports/sample-42/sample.json`), checked each against the
code and the live snapshot, and corrected every wrong one found. **7 of
60 were wrong (11.7 %, 95 % Wilson interval 5.8 % to 22.2 %) — well
over the mark of 2 in 60.** The wrong comments and their fixes:

- $1B41: called the last 2 bytes of room_level_room_table $1B1F an open
  per-character table → corrected to name them as the table's tail
- $1DC8: called the high byte of a JSR instruction "the tail of the
  walk-into score amounts table" → corrected to name it as the JSR
  operand byte used as the base for `ldx $1DC8,y`
- $2180 (and $217F outside the sample): called bytes of the icon
  character stream $217E "object behavior data" → corrected to name
  them as icon stream bytes read by s_2150
- $2921: placed the object-loop-decrement label on a JSR operand byte
  → moved to $2922 where the DEC instruction is
- $3E2A: called a padding byte after the FRONTSCREENDATA string "the
  editor data reference" → corrected; the real space-erase handler
  starts at $3E2B (key 10 in the editor key table points there)
- $CE78: misread the cracker text "  TO  $" as "OCATED FR" → corrected
  to "RELOCATED  TO  $"
- $E91C (and $E7CC/$E83C/$E8AC outside the sample): called the movement
  tables "one byte per object type" → corrected to "indexed by sprite
  pointer $04F0,X"

All 7 sampled wrong comments were corrected, plus 4 more outside the
sample with the same errors. symbols.json and listing.json rebuilt.

**Limitation**: the sample was self-checked — the contributor did not
authorize subagents, so no independent checker (an agent that wrote
none of the comments) was available. The 11.7 % rate is a lower bound;
a checker that wrote none of the comments would likely find more.

**Audit recommended**: the sample is well over the mark. A full audit
of all 788 comments by fresh checkers is recommended before the listing
is called checked. The game stays at bronze until a maintainer samples
the listing on a proven model (`kit/CHECKING.md`).

2026-12-23 session 23 (minisite built): all five authored pages written —
index.html (Overview: the game, the makers, the ZZAP!64 reception, where
history meets the code), how-it-works.html (block mechanics widget with
zap_table/block_damage_table stepper, walk-into dispatch table, fireball,
collision, bonus timer, sprite bands), discoveries.html (9 sections:
spell key room-skip, level editor, $2A DESTRUCTION, fireball→treasure,
keyboard vs "joystick only", room-count discrepancy, panel 10× score, HI
rooms, cracker residue), levels.html (all 36 room records drawn from
$8000+record×143 with object cast table), graphics.html (110 sprites
drawn from $4000+ptr×64, cast grid, loading picture, screen
architecture). game.json updated with tabs, levels_tab, graphics_tab.
work/minisite-plan.md records the leads list. build.py, check_binaries,
check_docs, check_listing, copy_lint all pass.

Remaining for Silver: the one-frame-rebuilt-from-memory section (C64.renderFrame
against reference/play-round1.png), browser checks (shoot.js), the
reader review (75-review), and a full listing audit (the verify sample
was 7/60 wrong, over the mark). The game stays at bronze until a
maintainer checks the listing on a proven model.

2026-12-27 session 24 (copy-only pass to the Astra 6.3 style, branch
`game/c64/solomons-key-astra-copy`, model mistral-5-0-flash; the run
message named `kit/style/astra-6.3/` as the writing guide, which
`kit/style.md`'s routing rule allows): all five authored pages rewritten
game-first, code as evidence second. No widget, listing.json or
symbols.json changes; `copy` stays `agent-draft`; game.json
`step_models` gains `70-minisite: [mistral-5-0-flash]`.

Provenance moved off the pages (all already in `facts.md` unless noted):
the discoveries "Evidence:" lines no longer name sessions, dates or
`work/` scripts (spell-key, destruction/session 17, score-times-ten
session 16); the removed index.html section 06 (coverage, verify sample,
audit recommendation, bronze status) lives in this file and in
`facts.md`'s error-rate section; the music/SFX captions no longer say
"recorded from the emulator" or "the full driver port is future work"
(the recording provenance is now in `facts.md`, Sound); the bands caption
no longer mentions the capture's one-line lag; the graphics caption no
longer names the VICE palette (measured values in `facts.md`).

Factual errors spotted during the pass (recorded here, not silently
changed):

- The removed index.html section 06 claimed the BASIC stub reads
  `0 SYS(2063)`. `orientation.md` and `facts.md` verify the stub is line
  1001 `SYS 2066` ($0812, the relocator); SYS 2063 ($080F) is the init
  entry C64-Wiki lists as a restart (`cheats.md`). Do not re-add the old
  claim.
- The discoveries HI-rooms section claimed "The HI rooms are the bonus
  prisons". `facts.md` separates them: the BONUS PRISON flag rooms are
  indices 3/12/21/30 (3-2, 5-4, 6-6, 8-3, table value $82), while the HI
  rooms are indices 5/15/24/33 (value $02, no flag). `features.md`'s
  open-question line carries the same conflation ("The 'HI' rooms ...
  are the bonus prison rooms — solved") and needs the contributor's
  ruling. The page now presents the two sets separately.
- levels.html's caption said cells are "2×2 character blocks";
  `facts.md` verifies 3×2 char cells (24×16 px). Fixed on the page.
- graphics.html's cast lede listed the round-1 cast with stale pointers
  (Dana $10/$11, fairy $47-$4A, "ghost creature" $77-$7A). The
  pixel-verified round-1 table in `facts.md` is Dana $11-$18 colour $0A,
  fairy $79/$7A colour $01, flames $43/$44 colour $0E, brown creature
  $55/$56 colour $08; the page now uses it. Related, left untouched
  (widget script data): the `SPRITE_NAMES`/`SPRITE_COLOURS` labels inside
  graphics.html predate the session-14/17 cast identification and
  conflict with `facts.md` in places ($77-$7A labelled "ghost creature"
  are the fairy walker's sprites; $6B-$70 are the type-$03 star's active
  frames; "ghost" was renamed "falling star" in session 17). Needs a
  verification pass of its own.
- how-it-works' fireball prose labelled $27 "FIRE GROWS"; the game's own
  attract table names $26 FIRE GROWS and $27 SCROLL. The page now uses
  the attract table's names. The walkinto widget table's $27 row still
  says FIRE GROWS (script text, left untouched).
- Two links pointed at `how-it-works.html#frame`, a section that does
  not exist (the frame-rebuild section is still future work, below).
  Repointed: the index.html round-1 caption now links `#bands`, the
  levels.html caption now links `graphics.html#screen`.
- The index.html history-meets-code table dropped its fireball row: a
  claim the code simply bears out stays off that table
  (`70-minisite/overview.md`); the fireball discovery is linked from
  section 01 instead.

Tag decisions: the build tags only headings beginning `Bug:`, `Secret:`,
`Music:` or `Sound:` (`build.py` `section_tag`; `70-minisite`), so the
three `Quirk:` headings were remapped — keyboard became `Secret:` (a
hidden control scheme the review never mentions), roomcount and
score-times-ten carry no tag with finding headings, since neither a
secret nor a bug fits them. `Music:`/`Sound:` tags were added to the
how-it-works h2s, as the skill asks; the fig labels now carry the topic.
Capitalization after tags is consistent (sentence case) across the game.

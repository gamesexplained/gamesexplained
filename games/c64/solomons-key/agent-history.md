# Solomon's Key — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2026-12-20 — first session: boot and mechanical probing (orient, unfinished)

Booted the contributor's image, `Solomons_Key_1987_U.S._Gold_cr_Dominators.d64`
(1987 U.S. Gold release, cracked by Dominators). Capture of the boot route in
screenshots, `work/bc-1`…`bc-6`: cracktro → SPACE → title → players → room
intro → play. VICE snapshots saved in `work/`: `title.vsf`, `room-intro.vsf`,
`play-round1.vsf` (steady-state play).

Probed mechanics live through the VICE MCP client (`kit/c64/vice.py`); the
scripts and their screenshots are all in `work/`: digging left and right
(`dig*.py`, `dig-00`…`dig-20`), fireballs (`fireball1`–`6.py`, `fbtest.py`),
movement and jumping (`nav1/2.py`), keyboard sweeps (`keysweep*.py`), the
status panel (`panel.py`) and sprites (`spriteprobe.py`). Machine state
inspected with `state1.py` and `vecs.py` (PC, registers, $01, IRQ/NMI vectors,
VIC registers). Began disassembly probing in regenerator2000 on
`play-round1.vsf`; the addresses asked about are logged in
`work/annotations.jsonl`.

None of this is written up yet: `orientation.md`, `facts.md` and
`features.md` are still templates, and `work/` is a cache, so the next session
must re-derive any finding it needs from the scripts and screenshots or from
the emulator, and then write it into the top-level docs. Tools installed under
`tools/`: VICE with vice-mcp (port 6510) and regenerator2000 (port 3000), plus
the Rust toolchain that built them. At wrap-up VICE was not running and the
r2000 MCP server was still up on `play-round1.vsf`.

## 2026-12-21 — second session: orient finished, Bronze run chosen

The contributor settled the run's open questions: Bronze tier, web lookup
allowed, pull request waits for them, commits under their own identity.
The model is Mistral 5 Flash (Preview)[max], not on the proven list, so
the game stays at bronze until a maintainer checks the listing; recorded
in `game.json`.

Re-derived everything from the emulator rather than trusting `work/`:
`check-emulator` 57 passed / 0 failed; fresh boot route captured
(`work/orient*.py`, screenshots `or-*.png`, PC traces `work/boot-trace.txt`).
The route: autostart (~17 s warp load) → cracktro at `$C000` → SPACE held
→ ~6 s depack chain → title (bitmap) → FIRE → round 1 draws → play.
Two traps worth remembering: a SPACE press lands only once the cracktro is
fully up (PC in `$C000`–`$CFFF` twice, then wait ~10 s more), and
`press_key`'s frame hold lets the machine run, so long holds can run whole
loader phases during the press.

The hand-over was caught with an exec checkpoint on `$0810` armed as soon
as the cracktro exited: the depacker exits on the stack page at `$012B`
(`LDA #$37; STA $01; CLI; JMP $080F`) into the game's init at `$080F`.
`work/entry.vsf` is that stop. Snapshot diffs (`work/cmp1.py`): entry vs
play differ in zero page, the stack top, the colour matrix `$4000`–`$43FF`
and the bitmap `$6000`–`$7F3F` (title picture vs room), plus a few bytes
in `$C0xx`–`$C6xx` (cracktro residue being overwritten); the depacker
code on the stack page `$0100`–`$0180` is identical in all snapshots — it
stays resident during play.

The disk holds one file, `SOLOMONS KEY/DOM` (27125 bytes at `$0801`):
boot stub, loader, packed cracktro and packed game. No 16-byte piece of
it survives verbatim in any post-depack snapshot (`work/filemap*.py`) —
the game arrives unpacked. The boot stub is deliberately malformed BASIC
(a line numbered 1001 whose content reads `1001 SYS 2066`); a backtrace
out of BASIC ROM's statement dispatch confirmed the SYS 2066 (`$0812`)
is what runs, so the exact byte parse was not chased further.

`orientation.md` written; `media.json` scanned (one item, open). Next:
features, text, sweep, then the Bronze cut.

## 2026-12-21 — second session continued: features, sweep, Bronze cut, retro

Features: web lookup allowed, so C64-Wiki was read (saved to
`reference/wiki-*`); the title screen was probed live and turns out to
cycle logo → bonus-items table → high-score table, with C= toggling
PLAYERS - ONE/TWO and fire starting a game only from the logo screen.
Controls probed live from snapshots: walking works, fire conjures/
removes the block in the facing direction (reproduced from the first
session's `fbtest` state after a first attempt from `play-round1.vsf`
showed nothing — the player's position matters), jump and fireball left
open. The yellow bottom-left display is idol icons for lives, not the
digits "9999" (the contributor corrected a misreading).

Text question settled with `frame.py capture`: no $D011/$D018 writes in
a frame on title or play, so no hardware charset exists; all text is
ASCII strings a software font draws into the bitmap. The same captures
showed the sprites multiplexed across four raster bands, correcting an
early "software sprites" reading from single register samples.

Interrupt investigation: $0314 holds $EA31 (the KERNAL default; the RAM
under it is zeros, $01=$35 banks the KERNAL out) and hit counters on
$EA31 and $FF48 stay at zero over seconds of play — the game uses no
interrupts and polls everything, collisions via $D019. An early
draft of `orientation.md` called $EA31 "the game's handler"; corrected.

Sweep: `strings.py` found 36 runs — the game's strings are ASCII
(copyright, PLAYERS - ONE/TWO, BEST PLAYERS, GAME OVER, ROUND/FAIRY
panel template, BONUS PRISON, TIME UP!, ROOM 1-1, the name-entry
charset at $1B1F, the disk-save filename FRONTSCREENDATA at $3E0A), plus
cracker residue (a credits string with contact details at $08DA,
depacker messages at $CE4A+). The census needed code blocks, so the
entry $080F and $EA31 were disassembled and the tracer's wanderings
cleaned (zero page via the self-modified JSR $0000 dispatch at $295B;
the $EA31 probe block). Strings were typed petscii with comments via
`r2000.py --apply`; missed routines at $1033, $1388, $1A0F, $3D19 were
disassembled. `symbols.json` exported (99 blocks, 553 symbols, 17
comments) and `listing.json` built (3020 records, 2240 instructions);
coverage 6.7 % explained of tracked bytes, with ~40 KB of data stretches
reported untracked (the coverage step's work list, recorded in
`facts.md`).

Bronze cut: `index.html` rewritten as header + what the run learned +
reference screenshots, `how-it-works.html` deleted, copy_lint clean.
Retrospective: lesson file `kit/lessons/2026-12-21-solomons-key.md`,
`kit-feedback.md` finalized (skill_usage.py OK), `game.json` completed,
`TODO.md` lists what Silver needs.

## 2026-12-21 — third session: correction — the game DOES use interrupts

Before pushing, a conflict surfaced: the contributor's 16 December fork
branch (an earlier session, on a different disk image — the Nostalgia
+4HI trainer crack) claimed a four-band raster interrupt at $1569,
while this run's documents said no interrupts fire. Asked which image
is canonical and what to do with the branches, the contributor chose
the Dominators image and this branch (the Dec 16 branch backed up on
the fork as `backup/solomons-key-2026-12-16`), on the understanding
that this run's analysis was the verified one. Re-verification then
reversed that understanding: **the Dec 16 branch's interrupt
architecture was right, and this run's "no interrupts" claim was
wrong.**

Evidence, all live on the Dominators image (`work/irq-check*.py`): the
RAM hardware vector $FFFE points to $1569 (init installs it at
$1373-$1387; `CLI` at $0823); an exec breakpoint at $1569 counts
402-403 hits per 2 s in play — four per frame at 50 fps; band 3's
`INC $2F` at $15CD counts 100 per 2 s — once per frame; $2F advances
~50 per second; the NMI vector $FFFA=$1388 is a bare RTI with zero
hits; $D01A=$F1 and $D019's raster bit toggles; the I flag reads clear
except when sampled mid-handler (accepting an IRQ sets I — which also
explains an earlier confusing I-flag reading recorded in
`kit-feedback.md`).

Root cause of the wrong claim: the hit counters sat at KERNAL addresses
($EA31 via $0314, $FF48) while $01=$35 banks the KERNAL out — the CPU
takes its vectors from RAM at $FFFA-$FFFF, which was never read, so
real interrupts entering at $1569 never touched the watched addresses.
The `SEI` at init $080F was read as "nothing re-enables interrupts",
but `CLI` follows at $0823. Single register samples ($D019, the I
flag) were read as steady state when they catch mid-frame moments.

Corrected in place: `orientation.md`, `facts.md`, the lesson file and
`kit-feedback.md`. The decode was extended to the interrupt path
(handler $1569, exit $157D, bands $1598-$15BF, sprite copier $17B0,
band-3 work $15D7/$C135/$1FF3, `frame_wait` $13D4, music driver
$C135-$C613, effects $CA78-$CC25, NMI $1388, vector setup $134F) and
`symbols.json`/`listing.json` re-exported (107 blocks, 756 symbols;
coverage 6.7 % → 13.0 % explained). The boot stub was re-verified too:
the file bytes read line numbered 1001 + `1001` + SYS token + `2066`,
and a breakpoint at $0812 with a backtrace confirms BASIC's statement
dispatch runs the SYS to $0812 (at entry ($0014)=$0812, TXTPTR=$080F);
the sweep comment's "SYS(2063)" was wrong and is fixed (2063=$080F is
the wiki restart cheat, a different thing). The exact byte-level parse
of the awkward stub was not chased further.

## 2026-12-21 — fourth session: coverage pass toward pre-Silver

At the contributor's request ("continue resolving the open issues").
The media ledger's one item was answered `part --packed` (boot stub,
loader, packed cracktro and packed game in one file; it unpacks into the
game's memory image). Then a coverage pass (`50-coverage`, worked alone —
the contributor has not authorized subagents): read the top of the work
queue and the named leads, named and commented what was understood, and
re-exported. Coverage went 13.0 % → 31.0 % explained (code 45.9 %).

Identified and annotated: the object system (16 slots with state tables
at $0400-$0500; `object_update` $2900 from the main loop at $0864;
dispatch by type through the split tables $2961/$2975 and $2927/$293B,
both self-modifying JSRs; a second pass in IRQ band 3 at $15D7;
`object_sprite_sync` $16F0); the music driver (`music_init` $C000 from
$119C with the tune table $C720, SID writer $C172, voice slide $C4BA,
`sfx_start` $CA78 from $11A8 with the pointer table $CC2A); the input
readers (`joystick_read` $3CB0, `keyboard_scan` $3E42 with the key table
$3E85 — the game reads the keyboard matrix directly); the screen drawing
(`masked_blit` $1B85, `plot_block` $2327 with the row table $2394,
`room_draw` $22AE reading coordinates from the tables under the KERNAL,
`highscore_screen` $0B51 with the score data at $0BD6, `attract_cycle`
$0A59 with the pointer table $0AAE, init's `title_border_draw` $096B and
`screen_clear` $19EF); and the record tables under the KERNAL ROM
($E365/$E3F4 pointers, $E6BE/$E74D coordinates, $E7CC-$E91C movement) —
a record directory, likely room data, format still open.

Live probing of jump and fire+down from `play-round1.vsf`'s position
showed no input response (sprite-register samples catch different
multiplex bands; band-table diffs show only ambient animation) — the
same wall the second session hit; those questions stay open and need
code reading or a better-placed snapshot. VICE exited on its own mid-
session (log shows a clean wrapper exit) and was restarted through
`tools.py vice` with `play-round1.vsf` reloaded.

## 2026-12-21 — fifth session: room data format and the level editor

At the contributor's "Proceed". Cracked the room data: the rooms live in
one blob at $8000-$941B, 36 records of 143 bytes (a 13×11 cell grid),
room n at $8000+143×n, offsets mirrored in the word table at $E1FF;
live-verified that the room buffer $0510 is byte-identical to record 0
while round 1 room 1 is loaded, and that all 36 records differ. Cell
values 0/1/2 are empty and the two block types; higher values are object
markers whose exact semantics stay open. Named `cell_lookup` $1C70
(coordinate→cell via $E144/$E1F4/$E0A8), the cell→bitmap pointer table
$E365/$E3F4 (143 entries, 24-byte steps, 352-byte row jumps), the second
room buffer $059F read by `cell_graphics` $3DB8, the cell scanners
$1F0C/$1F1E and `score_add_bcd` $1F39. Then found the built-in level
editor: `editor_loop` $3C03 (from the main loop $085A, gated by $5A≠0
and $13 bit 7), input dispatch through the key table $3C7F (14 keys) and
the split handler pointers $3C8D/$3C9B (self-modifying JSR), cursor
$3C02 and value $3C01, F1-F4 moving the cursor (wrapping at 143 cells),
N/P changing the value, * writing it into the blob at
$8000+offset+cursor. The activation check $0D5C runs in the high-score
name-entry sequence (from $08C2, after the name input $0F94): the
10-byte name buffer $0D45 must satisfy buffer[Y]+Y+$32 == table[Y]
against the obfuscated table $0D72, which computes to the code
ASSISTANCE and sets $5A=1. A live poke of the name buffer in play state
did not set $5A — the check runs only in the name-entry sequence — so
activation is code-verified but not yet exercised end-to-end; reaching
the name entry needs a game over, which was not played through this
session. $5A also gates `object_spawn` $37AE (runs only when $5A=0).
Applied 61 annotations, re-exported and rebuilt: coverage 31.0 % →
53.6 % explained (code 51.7 %, data 54.8 %); the blob typing alone
brought ~5 KB into the tracked ledger. The listing still notes two
untyped stretches ($1BED-$1BFA between code, $E240-$E246 after f_E200) —
left for the next pass.

## 2026-12-21 — sixth session: editor keys completed, room loader and the second blob

At the contributor's "Proceed". Finished the editor: all 14 key handlers
read — F/B change the room ($1C ± 1, wrapping at 36, redrawing the name),
C clears $5A, space erases the blob cell, Q sets $3C00 which breaks the
loop into a screen-restore exit path, 1/2 set attribute bits $40/$80 on
the blob cell; the stick moves the cursor and fire writes (joystick_read
$3CB0 serves only the editor path — verified live that $3C02 does not
move in play, so the play-mode input reader is still unlocated). Then the
room loader $14B8: rooms load from TWO blobs — cells from $8000 (record
room_to_record[room], table $208C, a permutation that puts the HI rooms
out of order) and per-cell attributes from a second blob at $B6CC (6
shared records via record_to_attr $1500), both 143-byte records through
the same offsets table $E1FF; both verified live against the buffers
$0510/$059F. Room names come from tables $2044/$2068 and read
1..30, HI, HI, HI, HI, TP, HS — the four HI rooms sit exactly after
levels 5, 14, 22, 30 (the wiki's hidden rooms and its crash-warning
"HI" levels), and the main loop wraps progression at 34, leaving TP/HS
outside it; live, the attract cycle sits in rooms 34/35. Also decoded
cell_flags $23C0 (only values 1, 2, $0A are solid) and the object cell
probes ($1C4F/$1C33/$1C3B/$1C5E, wrappers $1BED/$1BFB). Fixed both
listing warnings ($1BED-$1BFA typed as the probe wrapper code,
$E1FF-$E246 typed word as the offsets table). Applied 59 annotations;
coverage 53.6 % → 58.4 % (code 56.4 %, data 59.6 %). A live attempt to
start a game from attract by spamming FIRE worked only after ~10 tries
(FIRE acts only on the logo screen); the fresh-start state differed from
the play-round1 snapshot, which is why input probes must use the
snapshot. Remaining big untracked regions ($944D-$ABE7, $4C0D-$5FB4,
$E9F7-$FAF2, $BA26-$BF6F) sampled but not yet identified — next session.

## 2026-12-21 — seventh session: the room graphics system

At the contributor's "Proceed", targeting the big untracked regions.
Method: watchpoints (load and exec) plus live pointer arithmetic, since
no decoded code references the regions directly. Results: the area after
the cell blob is the room graphics system — cell/mask graphics at
$941C-$B6CB (185 records x 48 bytes, pointer(v) = $941C+48*v exactly,
ending where the attribute blob begins) via the split tables $E483 (16 lo
bytes) / $E493 (185 hi bytes); per-cell colour bytes at $BB44-$BF99 (185
records x 6 bytes) via $E54C/$E605; remap table $2600 (identity except
entry 49 -> $11). The table boundaries align exactly ($E493+185 = $E54C,
$E54C+185 = $E605, $E605+185 = $E6BE), which confirmed the extents.
cell_graphics $3DB8 and masked_blit $1B85 are now fully read (graphics,
colour and mask pointers; two 24-byte bitmap passes; 6 colour bytes plus
the room constant $27). The video-bank regions $443F-$4BBF and
$4C0D-$5FB4 are sprite graphics (band-table pointers seen live at $4440,
$50C0, $5540, $5E40, blank $5FC0; exec-watched: data, not code). Typed
all of it with per-span labels — first attempt had identical span
comments, which the ledger ignores as duplicates (coverage read 53.4 %
with the denominator grown); unique per-span comments fixed it.
Coverage 58.4 % -> 78.6 % (data 83.9 %). Still unidentified: $E9F7-$FAF2
(4.3 KB under the KERNAL — no load or exec hit during play, room change
or boot; its readers run in states not yet exercised) and $BA26-$BB43
(286 bytes, $41/$40 pattern). Also learned: VICE load watchpoints catch
CPU reads only, not VIC DMA fetches, so sprite/bitmap data never fires
them; and a forced room change (poke $2E=0, $2C=1) is a reliable way to
exercise the room-draw path.

## 2026-12-21 — eighth session: the play-mode input reader, and a session recovery

At the contributor's "Proceed". Found the play-mode input reader with a
$DC00 load watchpoint: `play_input_read` $1982, called from the main loop
at $0857 — it reads joystick port 2 into the input-state variable $13 and
merges keyboard matrix bits via `keyboard_merge` $199F (tables
$19B7/$19BF/$19C7 at zero page $14+). This also answers the editor's
second entry condition: "$13 bit 7" is a keyboard key merged through
$19C7, not a joystick direction (which key exactly is still open; the wiki
says RUN/STOP). The FRONTSCREENDATA string at $3E0A has no decoded reader
— the old "save routine at $3E2A" note was wrong ($3E2A is misaligned
data before the space-key handler); corrected in facts.md.

Session recovery, recorded for the kit: the queue-read helper
disassembles every address it is given, and two of this session's probes
($3E2A mid-instruction, $19C7 a data table) corrupted the disassembler's
block structure — the export then refused to write ("this export holds
less than the file"), and retyping attempts made the drift worse
(36124 -> 36079 tracked bytes). Recovery followed the tool's own advice:
stop r2000 --force, restart on the snapshot (a restarted session rebuilds
from the last export), re-apply the session's apply file. The restarted
session exported byte-identical counts to the last good export, and the
re-applied annotations exported cleanly. Lesson for kit-feedback: a
read helper must not disassemble addresses that may be data or
mid-instruction; disassemble only verified routine starts.

## 2026-12-21 — ninth session: RUN/STOP confirmed as the editor key

At the contributor's "Proceed", a scoped unit after the long eighth
session. Read s_19CF and s_3DAA with read_region only (no disassemble
calls, per the eighth session's lesson): s_19CF is the play-mode keyboard
matrix scanner — it drives each row via the table $19E7, debounces $DC01,
and stores inverted columns at $14-$1B (row 7 at $14), the exact state
keyboard_merge $199F reads. That let the editor's second entry condition
be solved against kit/skills/c64/c64-reference (matrix row 7, column 7 =
RUN/STOP): keyboard_merge maps row 7 col 7 to $13 bit 7, so the editor
activates by entering ASSISTANCE as the high-score name ($5A=1) and
holding RUN/STOP in play ($13 bit 7) — exactly the wiki's note. The merge
table also maps C= -> bit 5, SPACE -> bit 4, Z -> bit 1, A -> bit 0, two
row-5 keys -> bits 2-3, one entry disabled. Named keyboard_matrix_scan
$19CF, key_row_selects $19E7, key_matrix_state $14, room_redraw_all
$3DAA (redraws all 143 cells for the editor). Coverage 78.8 % -> 79.0 %
(code 57.8 %). Also fixed the work/queue-read.py helper's habit in
practice: all reads this session used read_region alone.

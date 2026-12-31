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

## 2026-12-22 — tenth session: the ZZAP!64 review, cell-value semantics, and the key/door flags

At the contributor's message: they had manually downloaded the ZZAP!64
issue 31 (November 1987) review of Solomon's Key into `work/` (the page
scan `14_4xIr.jpeg` inside the saved-page folder; the main HTML did not
save — only a Cloudflare challenge stub — but the scan carries the whole
review), asked for its ground truths to be folded into the analysis and
copy, proposed minisite widgets for the block mechanics "running the
decoded real game code", and gave contributor ground truths: conjuring
into an empty square, erasing an existing block, zapping an
indestructible block or an enemy-occupied square failing, jumping twice
into a block breaking it, items revealed by zapping certain blocks
(some themselves conjured).

Review ingestion. The review (U.S. Gold, £9.99/£14.99, scores
67/73/61/90/79/86) confirms: five lives; fire+direction conjures and
erases blocks; breaking blocks can reveal treasure; the fireball needs
a collected "pot emboldened with a flame" and gives one chance, the orb
turning guards into treasure; timeout costs a life and the exit converts
remaining time to bonus; treasures pay when run into; guards either
follow patterns or track the player. Discrepancies recorded as open:
"20 screens" (wiki says 33, code has 36 records wrapping at 34) and
"joystick only" (the code merges keyboard bits into play input). The
scan itself stays in `work/` uncommitted (magazine copyright); the
review is cited bibliographically in `features.md`.

Correction found by cross-checking: the top-panel label is **BNS**, not
the "BMS" of our notes (and not the scan's "BHS" — both misread the same
glyph). Proof: the template string bytes in the snapshot read
`PL=  SCR=        BNS=        PTS=`, at $17F0, with the bottom template
at $182C (matching the existing annotation exactly) and both drawn by
the plotter at $18F5 via the draw calls at $17DD/$1819. Method note: in
`work/play-round1.vsf` the C64 address A sits at file offset A+232 —
verified against five independent anchors (both panel templates,
`room_to_record` $208C, the cell blob $8000, the room buffer $0510, the
attribute buffer $059F) — which lets any RAM question be answered
statically without starting the emulator.

Cell-value semantics, solved by correlation. Our own round-1 capture
overlaid with record 0's grid (cell (col,row) at capture x=32+24·col,
y=43+16·row, 24×16 px — calibrated from the panel text rows and
verified against the block structures) gave pixel-exact identifications;
the review's round-4/round-5 screenshots were calibrated the same way
against records 3 and 4 (magazine scan, so approximate). Wrong turns
worth recording: (1) the cell→bitmap pointer table $E365/$E3F4 shows a
staggered address pattern that does not match the linear grid — it was
not needed for the correlation and its meaning is still open; (2) the
first visual pass misidentified $04-$08 as monster markers (the pink
blob, white "ghost", red "mushroom" are actually the DOOR graphics in
each room's palette) — corrected by the record census below.

The decisive evidence was the census plus the room-start script. Every
room record 0-33 contains **exactly one** cell in {$03,$11,$2B,$31} and
**exactly one** valued $04 or $05, and no record contains $08. Reading
`s_126E` (which runs on the main-loop passes through $0833-$0848 — room
changes gated by $2C and the $2E countdown — never in the per-frame play
loop $0854-$0882): it scans
for both sets, and when $58≠0 erases the key-set cell (`sta $0510,X`
with A=0) and writes $08 into the door-set cell. So $03/$11/$2B/$31 =
KEY (four graphics), $04/$05 = DOOR (two graphics), $08 = open door
written at runtime, $58 = key-collected flag (writer undecoded). The
listing labels `key_cell_scan` $1F0C (scans $04-$08) and
`marker_cell_scan` $1F1E (scans the key set) are therefore **swapped** —
recorded for the next annotation session, not yet fixed in the
disassembler. Also identified: $24 = monster spawn, $28 = fairy spawn
(0-13 per room), $5B/$5C = blocks rendering identical to $02
(hidden-content blocks, matching the contributor's item-reveal truth),
$09 = arch graphic, $0F = recurring yellow diagonal item, $1C/$2E =
items flanking the round-5 key, $8E/$9D/$A1/$8B/$A2/$90 = invisible
markers. Moving creatures are objects, not cells (they appear on $00
cells away from their markers); round 1 has five active object slots
(types 0, 1, 2, 2, 8, all phase 0 → second dispatch table $2927/$293B;
the two type-2 slots share position bytes = the two same-row $24
monsters); which slot is the player is still open.

Input path read further: `play_input_read` $1982 in full — bits 4-5 of
$13 (fire = joystick fire or SPACE; C=) are **rising-edge detected**
against $2D, so a held button registers only on its first frame (this
likely explains the old "fire did nothing" probes); `s_1967` $1967 is an
input conflict resolver (up cancels down, left cancels right, fire
cancels C=), not the action dispatcher — the fire handler itself is
still undecoded and is the top next target (VICE write watchpoint on
$0510-$059E; method recorded in `TODO.md`).

Widget plan recorded in `TODO.md` with the kit rules checked first:
`kit/skills/core/70-minisite` explicitly allows **a widget running the
game's own code on the listing's bytes** via `C64Cpu` (`lib/cpu6502.js`;
the wizball `graphics.html#cast` example moves sprites with the game's
own code), while a page never carries the whole program and a **Play tab
remains a port** (AGENTS.md "No binaries"). The contributor's
"running the decoded real game code" is therefore feasible for the
mechanic widgets as stated, with the Play-tab distinction noted; each
widget needs the routine decoded, an emulator trace comparison, a
CI-run node test via `port_check.js`, and a `facts.md` note.

Docs updated in place: `facts.md` (BNS correction, panel templates,
cell-value table, room-start script, input path, object dump),
`features.md` (ZZAP source, review-confirmed rows, contributor rows,
open questions), `orientation.md` (BNS), `TODO.md` (session findings,
widget plan, next units). No disassembler annotations were applied this
session (no emulator/disassembler session was started), so
`symbols.json`/`listing.json` are unchanged and coverage stands at
79.0 %; the annotation fixes (scanner label swap, panel template
labels, s_126E comments, object data) are queued in `TODO.md`.

## 2026-12-22 — eleventh session: the sprite band system solved, and a register-map wrong turn

The contributor asked for a cast widget (all enemies, with special
actions — they have seen enemies break destructible blocks during
emulator drives), a raster-band widget (band positions over a screenshot,
hover/click shows what each band drives), continued coverage, and the
cast sprites found and rendering with correct colours.

The session began by chasing an apparent contradiction in the band
system. The band-table writers (`s_1648`/`s_1680`/`s_16B8`/
`object_sprite_sync` $16F0) provably write object X at table+2×index and
Y at table+2×index+1 (interleaved), while `sprite_band_copy` $17B0
appeared to read X from table+0..7 and Y from table+8..15 (grouped) —
and live io-bank readbacks of $D000-$D00F matched the grouped reading at
all four band lines. Hours went into reconciling the two, including a
store watchpoint on $D000-$D01E that caught every write in a frame (only
the four band copies, each writing its table's bytes straight through).
The resolution: **the VIC-II sprite position registers are interleaved
X,Y pairs** — sprite i takes X at $D000+2i and Y at $D001+2i — so
band_copy's straight 16-byte copy lands each pair correctly and there is
no contradiction at all. The io readback was never wrong; the grouped
register map was recalled wrong. The c64-reference settles it in one
line ("a write to $D208 lands in $D008, sprite 4's X"), and VICE's
`vice_vicii_get_state` shows the internal sprite positions directly —
both should be consulted before concluding a code bug from a register
readback. Lesson candidate recorded in `kit-feedback.md`.

Two earlier template-match failures also had tooling causes, both fixed:
the match scripts used a recalled C64 palette instead of the emulator's
measured one, and swapped the multicolour bit-pair mapping. With the
measured palette and the correct mapping (%01→$D025, %10→sprite colour,
%11→$D026), every round-1 object matches its sprite graphic pixel-exact
at its predicted position: the player 172/172, the fairy 248/248, the
creature 148/148, both flames at their exact predicted spots (one with
9-bit X through the X-MSB mask). Capture pixel = VIC (X+8, Y−15);
sprite X = bitmap column + 24, sprite Y = bitmap row + 50. Displayed
positions lag the object tables by one frame because band 3's copy runs
before the object pass in the same interrupt — this explained a 2 px
offset that initially looked like a model error.

Findings written to `facts.md` (new section "The sprite band system and
the cast": register layout, band table layout, object pass dispatch
ranges, writers, allocators, object record, cast table, palette),
`features.md` (cast row, monster block-breaking ground truth),
`TODO.md` (cast widget and raster-band widget plans with the verified
facts). No disassembler annotations applied this session, so
`symbols.json`/`listing.json` are unchanged; the annotation fixes
(including typing the band system) are queued in `TODO.md`. The fire
handler remains the top coverage target.

### Session 11 addendum — the fire path found the same day

The coverage target of the session turned out to be reachable in one
afternoon. A store watchpoint on the room buffer $0510-$059E (snapshot
`play-round1.vsf`, player at cell (3,8), surrounded by $02 blocks) caught
every cell change: fire facing left erased (2,8) $02→$00, fire facing
right erased (4,8) $02→$00, fire on the emptied cell conjured $02 back,
and jumping into the block above changed (3,7) $02→$0A then $0A→$00 on
the second bump — the contributor's "twice breaks it" verified live. All
writes go through one tiny shared routine, `cell_write` $228B
(`CPX #$FF / BEQ / STA $0510,X / RTS`), which has twelve JSR callers
including the monster handlers. Reading the stack return address at each
stop attributed the head-bump writes to the JSR at $3AE2 inside the
player-handler state code ($3ABD-$3AED, sub-state $0480,X via the jump
table $3B47). The player action dispatcher at $3AA2 sends fire (bit 4) to
$37CC and C= (bit 5) to $3877. The old "fire did nothing from
play-round1" mystery is explained: the earlier probes held fire (rising-
dedge detection registers one frame) or faced a fail case; a single
short press at a $02 block works cleanly. Still open: the fail-case
checks (indestructible, enemy-occupied), the conjure value table $2700,
and the fireball handler $3877.

### Session 11 addendum 2 — the fail cases probed

Two more watchpoint runs refined the mechanics. First run misfired: the
snapshot's player faced right, so the "fire left" press erased the right
block and the left walk was blocked — a reminder that facing comes from
the last horizontal input ($0470,X), not from the fire press itself.
Corrected run: fire right erased (4,8), the player walked right into the
gap (VIC X 96→124), and two jumps at the $01 white block above (4,7)
produced no cell change — cell_write ran (the watchpoint stopped) but no
value changed, so $01 takes no head-bump damage while $02 takes
$02→$0A→$00. A fire press with no direction held fires along the current
facing: it erased (5,8) and the next press conjured $02 back into it,
confirming fire targets the adjacent cell in the facing direction and
conjures into empty cells. Still open: fire vs $01, and the
enemy-occupied case (no monster was adjacent in these probes).

## 2026-12-22 — twelfth session: the zap tables, the fire path read in full, and the annotation session

Picked up the queued items: the fail-case probes, reading the fire path,
and the long-queued annotation session.

Probes first. Fire vs $01 needed the facing set correctly — the snapshot's
player faced right, and a blocked walk never updates facing $0470,X, so
the first down-left tap actually fired down-right. Walking right into an
erased gap and back left set facing to 0, and the down-left fire at the
$01 block then produced no change (cell_write ran, wrote nothing) while
the control fire at a $02 erased it: $01 is indestructible by fire as
well as by jumping. A poked $5B hidden-content block next to the player
became $1B under fire — the item reveal the contributor described,
verified live. One conjure into (4,9) failed where conjures with blocks
below succeeded; whether conjuring needs support below stays open. The
enemy-occupied probe was impractical live (the monsters patrol rows above
the player's reach), so it was settled in code instead.

The code reading paid off beyond the fail case. Two transition tables
drive every cell change, one application per action: `zap_table` $24C0
(fire and monster zaps — read by fire_cell_apply $3A73 and by monster
handlers like $30BA, which is the contributor's monster block-breaking
ground truth in code) and `block_damage_table` $2700 (head-bumps, read by
player_state_step $3ABD). $24C0 holds the whole mechanic set: conjure
($00→$02), erase ($02→$00), indestructible ($01→$01), hidden-content
reveal ($5B→$1B, $5C→$1C), the key spell ($03↔$31 — the likely "cast a
spell on the key" the wiki mentions for hidden rooms), marker↔item
($24↔$2E), a three-cycle ($25→$27→$29→$25), and the attribute flags
rotating down $C0→$80→$40→plain. $2700 holds the head-bump chain
$02→$0A→$00 with $01 identity. The enemy-occupied fail case is
`object_in_rect` $21CE called from fire_start $37CC: any object overlapping
the target rectangle aborts the fire (type≠2) or reacts (type 2 flames get
sub-state $64 + a sound); the probe skips the caller's own slot. The full
player path is now named: player_action_dispatch $3AA2, fire_start $37CC,
fire_cell_apply $3A73, player_state_step $3ABD, player_walk $3729,
fireball_start $3877.

The annotation session applied the queued scanner label swap ($1F0C is now
door_cell_scan, $1F1E key_cell_scan — the swap needed the old name cleared
first to avoid a two-addresses-one-name refusal) plus 50 labels, comments
and data types for the fire path, band writers, allocators, probe wrappers
and both tables; three older comments that cited the auto name j_1C3B were
rewritten to the new name. symbols.json exported (129 blocks, 896 symbols,
174 comments) and listing.json rebuilt (7543 records). Coverage moved from
79.0% to 80.1% explained, code 57.8% to 64.9%. Traps hit: a range typo
($2700-$26FF ends before it starts — the apply file refused everything
until fixed) and two decimal-address miscalculations when calling
r2000_disassemble (always convert hex carefully).

Session 13 opened on the four items session 12 left open. The
enemy-occupied live probe came first and taught the most: poking the
round-1 creature into the fire target cell still let the erase happen,
because the type-8 handler recomputes its X from patrol state every frame
and its own sub-handler at $30BA applies zap_table itself — the creature
breaks blocks on its own, so the probe could not isolate the player's
fire. Read the handler instead: it is a self-modifying sub-state machine
(sub-state $0480,X indexes the pointer tables $2F9D/$2FA6 that patch a
JMP). The conjugate probe (creature poked onto the player's own cell, no
input) DID demonstrate the collision system live — the player entered
state 4 within 1.5 s — which sent the reading into object_behavior $2220
and solved hit detection entirely: a software bounding-box probe
(object_in_rect $21CE over boxes built from the $E7CC-$E91C tables), not
the VIC collision bits. The overlap dispatch ignores fireballs (type 5),
collects type-$0B objects (every 10th grants an extra life, lives $3F
capped at 5), and sends everything else to object_hit_reaction $37AE —
the routine an earlier session had named object_spawn, a misleading name
now renamed (it is the death trigger: state 4, 80-frame timer, tune 2).
The death animation (player_death_anim $3B50) sets flag $2E, and the main
loop at $087C decrements the lives counter $3F on it, game over at
$08AC when negative. $3F = lives, confirmed.

The fireball followed: fireball_start $3877 spends the head of an 8-slot
stock queue at $42-$49 (empty marker 8; round 1 starts empty, which is
why C= never worked in probes) and stock_queue_shift $2293 rotates the
queue after each cast. fireball_flight $2D2B is a ricochet: lifetime
$0450,X, two probe/bounce table banks selected by cast direction, 2px/frame
in four directions — and on touching an object it sets that object's
phase to 1, which routes monsters into falling_mode $298F; they fall,
land and leave a block behind (block_left_on_landing $29E3, value cycling
through 16 entries by frame-counter window). That is ZZAP's "turning
every guard it touches into a score-boosting item of treasure", in code.
Both object dispatch tables (phase 0 vs phase≠0) are now mapped.

The attribute-bit question closed as a bonus: cell_flags $23C0 (solidity
per cell value) and graphics_remap $2600 (cell value → graphics set) make
$40+v a solid orange-looking block, $80+v an invisible walk-through cell
and $C0+v a solid cracked-looking one — the editor's 1/2 keys set visual
states, and the zap rotation $C0→$80→$40→plain walks a block through
cracked → invisible → solid → normal. This also explains why $5B/$5C
render identical to $02 and what the $8E/$9D "invisible markers" are.
row_pointers $2394 (22 screen-row pointers; the play area starts at
character row 1, the status panel sits on row 0) and the panel label
template at $17F0 were typed in the same pass.

Two annotation passes applied (work/s13-annotations.txt,
work/s13-annotations2.txt; 74 + 15 calls), symbols.json and listing.json
rebuilt, coverage 80.1% → 81.0% explained (code 64.9% → 65.6%), NOT
COUNTED 63 → 57 stretches. Doc hygiene: three stale "label swap queued"
notes corrected (the swap landed in session 12). Traps hit: r2000 regions
that are not yet disassembled read back as raw bytes (disassemble first,
then read); the fireball probe/bounce tables looked like one 48-entry
table until the byte layout showed two banks of 12 (pattern index =
3×facing + 36×state, indices 12-35 unused); music_init's old comment said
the tune number arrives in X — the entry instruction is TAX, it is A.

Session 14 answered the contributor's request that the cast table not
stay round-1-only. The way in was the room loader: s_13CC $13CC (called
twice by the room-start script) loads room_to_record[$1C] $208C and jumps
to j_1530 $1530, which copies a 128-byte object template from
$EA00 + record*$80 — RAM under the KERNAL, which is why the region looked
like dead space — into the object slots $0400-$047F, then clears the rest
and sets every sprite pointer to $7F. Every room's roster is therefore
statically censusable from any snapshot, and the census matched the live
round-1 slots exactly (types 00/01/02/02/08, colours 0A/01/0E/0E/08).
room_to_record maps 35 rooms to records, with the HI rooms at rooms
5/15/24/30/31 (records 27/29/30/28/31); record 34 has no active slots at
all (verified live) and record 35 is unmapped.

For live verification the respawn path doubles as a room loader: poking
$1C = room, $3F = 5 and $2E = 1 (the death-complete flag) makes the main
loop respawn into the poked room. The trap: the respawn block and the
room-start script contain multi-second busy-wait delays (s_133F with
Y=$1E/$32), so a fixed short wait samples mid-load (all pointers still
$7F from s_1334/j_1530) — the probe must poll until the live types match
the template. All 35 rooms were loaded and dumped this way
(work/s14-rooms.py), giving live sprite pointers and colours per type.

The cast grew from 4 types to 14 template types plus a spawned child,
each handler read enough to name its behavior: fairy_walker $2A2D and
vertical_walker $351B share block_breaker_walker $2EFB's skeleton
(walk, save the blocked cell, 3-frame break sequence, zap_table write,
flip) — so fairies break blocks too; ghost_cycle_a/b $2ADD/$2C0C are
dormant-invisible creatures that wake, live ~4 s, vanish and respawn at
their template position (the ptr $7F sightings in early dumps were
dormant ghosts, not missing sprites); ricochet_ball $2E29 moves with the
fireball's own probe/bounce logic; diagonal_collectible $3463 bounces
diagonally and feeds the every-10-extra-life counter; spawner_11 $3652
activates type-$10 children (spawned_child_10 $3595) — record 15's room
shows the swarm; $09/$0A are nine-phase self-modifying sub-state
machines (dispatch read, sub-handlers not); $0F is a bare RTS. The flame
$2AB0 just falls when unsupported.

Two annotation passes (work/s14-annotations.txt 25 calls,
work/s14-annotations2.txt 30 calls). Coverage trap: typing the template
region grew the tracked denominator by ~5.9 KB and the percentage
temporarily dropped 81.0% → 76.0% until labels were added every 8
records — the ledger counts only 1024 bytes of reach per label — after
which it rose to 85.0% explained (code 70.8%, data 89.1%), NOT COUNTED
57 → 46 stretches. New open questions recorded: the $09/$0A
sub-handlers, the type-$10 child's full behavior, and the panel's ROUND
label formula (room 5 showed "ROUND 41" — neither room index nor record
number alone explains it).

Session 15 took the TODO's next item (annotation and coverage) into the
bottom panel and corrected a session-14 error. The panel questions fell
fast: the number after ROUND is the room's name from room_name_char1/2
$2044/$2068 (verified visually — room index 5 shows "ROUND HI", which
the session-14 notes had misread as "ROUND 41" at screenshot scale;
room 2 shows "ROUND 3"). The fire-stock slots are drawn by s_1FC5 $1FC5:
$41 is the icon count (3 in a fresh game, queue all 8 = empty sockets),
the pointer table at $1FE3 right-aligns the row ($7D80 for one icon,
$10 less per extra), and the loop draws each queue byte via s_2150
(8 = empty hexagon, 0-7 = fire-power icons). panel_update $1FF3 cycles
the icon colours (+$11 every fourth frame, 2x2 blocks marching left from
$43B2 for $41 steps) — the ZZAP phases (dark hexagons, blue flame,
yellow) are phases of that cycle, all reproduced live by poking
$41/queue and respawning. Still open: who writes $41 and refills the
queue (no disassembled writer; the collection path is undisassembled).

The correction: session 14 had placed the HI rooms at indices
5/15/24/30/31 from the record numbers; the name tables show the four
HI-named rooms are at indices 5, 15, 24, 33 (records 27, 29, 30, 33),
each after the room named 5, 14, 22 or 30 — exactly the wiki's hidden
levels. Rooms 30/31 are the normal rooms named 28/29. facts.md, TODO.md
and the room_to_record annotation were corrected in place; an older
Room-data line with the same error was fixed too.

Annotations: work/s15-annotations.txt (16 calls: room_name_draw, the
name tables, s_1FC5, panel_update, s_2150, and the corrected
room_to_record comment). Live experiments: work/s15-slots.py (poked
$41/queue + respawn, magnified crops in /tmp).

Session 15 continued into the room messages, the renderer and the bonus
timer — all live-verified. The room-start script s_126E $126E flashes
messages into the playfield for ~1.2 s: screen_blank s_0945 →
room_background_render s_1A6D → room_message_plot s_1AC4 → screen_show
s_093A → busy_wait s_133F (Y=$1E) → screen_blank → room_background_render
again (the second pass erases the messages). room_message_plot patches
the digits of the "ROOM 1-1" template at $1B16 from room_level_room_table
$1B1F (level<<4|room per room index) and plots "ROOM L-R" at bitmap $6E40
via string_plot s_18F5 (cell-major bitmap: char cell i at $6000+i*8,
matrix $4000+i, colour RAM $D800+i, font $FC00+char*8); when
room_time_bonus_table $1B43 bit 7 is set it also plots "BONUS PRISON"
($1B09) at $6930. A breakpoint at $127F (the re-blank after the wait)
captures the flash frame: room 0 "ROOM 1-1", room 2 "ROOM 3-1", room 3
"ROOM 3-2"+"BONUS PRISON", room 4 "ROOM 3-3", room 5 "ROOM 3-4", room 12
"ROOM 5-4"+"BONUS PRISON" — the patched template bytes read back per room
match the table exactly (work/s15-livemsg.py). The level-room table
decodes the progression (L1=idx0 … L8=idx28-33, HI rooms 3-4/5-7/7-3/8-6,
TP/HS=$00) and also stamps the reached room into the high-score entry at
game over (highscore_entry_fill $0B01: room digits at $0D57/$0D59, BCD
score $52-$54 packed to six ASCII digits at $0D3C-$0D41). The bonus
timer: room_time_bonus_table low 7 bits = time in units of 10000 (BONUS
rooms idx 3/12/21/30 = $82; HI rooms $02), bonus_timer_init s_12F7 loads
it into the 24-bit BCD countdown $3B:$3A:$39, bonus_timer_tick s_1307
subtracts 2 per tick and at 0 sets $2E=1 + room_draw $22AE; live BNS=
10000 (room 2) / 20000 (rooms 3/5/12).

The renderer turned out to be two passes over the 143-cell grid:
background cell_background_draw s_1A7D (in room_background_render s_1A6D)
copies the attribute-byte graphic flat and writes colour RAM $27;
foreground masked_blit $1B85 draws the cell-value graphic masked through
blit_mask_table $CF00 (result = (attr byte AND mask[value byte]) OR value
byte) plus matrix colours from ($25). cell_ptrs_build s_1A34 and
record_pointer_load $1A16 build the pointers from the split tables
($E365/$E3F4 bitmap dest = $6000+idx*8; $E247/$E2D6 matrix index). The
screen architecture verified end-to-end: playfield 13x11 game cells at
char cols 0-38 rows 1-22, top panel row 0, bottom panel rows 23-24;
$D018=$09 decodes to bitmap $6000 / matrix $4000 in VIC bank 1 ($DD00=
$C6) — an earlier reading of the register bits had suggested otherwise;
the decode ((D018&$0E)<<10 = $2000) matches the rendered output. The six
attribute records at $B6CC are decoded: attr 0 = bricks + the dragon
statues flanking room 0 (seen live), attr 2 = checkerboard + the
$69-$7D hint grid rendering 'CAST A SPELL ON THE KEY AT "III - III"' in
room index 3 only (pointing at 3-3 = room index 4, the spell room).
Cell-value graphics verified by crop: $09 = maroon mushroom/tree-cap
(not an arch — facts.md corrected), $0F = yellow diagonal streak,
$1C/$2E = blue oval / blue diamond flanking the key vertically in room
index 4 col 6.

One correction of an older claim: facts.md called $1B1F-$1B40 the
name-entry charset (the bytes read as "!1234ABCQRSTUVWabcdefqrstuv" +
glyph codes), but no disassembled code reads those bytes as a charset —
the verified readers are room_level_room_table $1B1F and
room_time_bonus_table $1B43. The row now says the charset location is
open. Also noted: $1B00 is not a stub — it is sta $04 inside
room_message_plot's tail (an earlier handoff note misread it).

Annotations: work/s15-annotations2.txt (85 calls: room_message_plot,
string_plot, font_char_plot, the message strings, room_level_room_table,
room_time_bonus_table, room_start_script, screen_blank/screen_show,
busy_wait, bonus_timer_init/tick, room_background_render,
cell_background_draw, cell_ptrs_build, record_pointer_load,
masked_blit_all_cells/entry, masked_blit, highscore_entry_fill,
blit_mask_table, the dest/index tables, room_load, record_to_attr,
attr_param_lo/hi, room_attr_data, room_data, room_offsets,
highscore_data, room_buffer, room_buffer_attr + call-site comments) and
work/s15-annotations3.txt (2 comment fixes after the renames).
symbols.json 152 blocks / 1029 symbols / 255 comments; listing.json
rebuilt; coverage 85.2% -> 87.0% explained (code 71.6% -> 76.0%, data
89.1% -> 90.1%).

Session 16 solved the walk-into dispatch — what every cell does when the
player walks into it — plus the score and time-bonus machinery around it.
The mechanism: the main loop calls walkinto_dispatch $1CB0 every frame
(call site $0866, not $0877 as an earlier note said) with X=0; it probes
the cell at offset (4,8) from the player through s_1C5E $1C5E /
object_cell_probe $1C4F / the lookup at $1C6D (which stores the value in
$34, the index in $32 and returns the solid flag), and for values below
$40 patches the operand of its own jmp at $1CCC from probe_handler_lo
$1CCF / probe_handler_hi $1D0F and jumps; values ≥ $40 return untouched.
All 17 handlers at $1D4F-$1EFF were retyped from data to code,
disassembled from their entries and labeled (walkinto_no_effect,
walkinto_open_door, walkinto_time_double, walkinto_time_times5,
walkinto_time_cond_set/clear, walkinto_spawn_collectible,
walkinto_score_item, walkinto_extra_life, walkinto_fire,
walkinto_big_fire, walkinto_fire_upgrade, walkinto_fire_grows,
walkinto_ghost_phase, walkinto_key, walkinto_spell_key,
walkinto_erase_cell) — facts.md, "The walk-into dispatch", carries the
full table.

Three corrections of earlier notes fell out of the decode. First, $24
and $28 are NOT monster/fairy spawn markers: no code compares cell
values against them outside the dispatch tables, and objects come from
the 128-byte templates at $EA00+record×$80 (session 14) — $24 is the
basic-fire item and $28 a 50-point treasure; facts.md's cell-value table,
the zap_table bullet and the Room data section were corrected. Second,
walkinto_spawn_collectible $1D8B spawns the type-$0B collectible at the
DOOR's cell coordinates (it scans for the door with s_1F0A first and
reads the per-cell coordinate tables $E6BE/$E74D at the door's index),
not at the player's position as the first draft of the TODO note said.
Third, the invisible $80+v markers do nothing when walked into (the
dispatch ignores ≥ $40), so their trigger — if any — is elsewhere.

The score machinery is now exact: score_add_bcd $1F39 adds three BCD
bytes read at score_amounts $1F57+X to the score digits at $36-$38 (the
loop tail score_digit_cycle $1F75 runs exactly three iterations; X is a
byte offset — X=0,3,…,24 select 10…10000, X=9 selects 100, and X=$27
reads the scratch at $1F7E). The walk-into score items pass X from
walkinto_score_amounts $1DDA: $12-$19 → 10,20,50,100,200,500,1000,2000,
$1A-$21 the same again, $22 → 5000, $28/$29/$2E → 50, $2D → 10000. Two
routines around the timer completed the picture: time_bonus_award $117B
(called at $088B right after the room number advances) copies the
remaining timer to $1F7E, shifts it right 4 bits and adds it with X=$27
— the round's time bonus, ≈ time/10 — and low_time_warning $11B0 (every
frame at $0874) compares the timer against the per-room limits in
$1211/$11ED and toggles $4E with tune 1/0 on crossing — $4E is the
low-time flag the $0D/$0E conditional TIME items test. The spell key
$31 sets $4A=2 (its only writer in the image), and $4A is the room step
the main loop adds to $1C at a door, so the door after the spell key
skips one room; the A=4 zero-page init pass at $083C resets $4A=1 at
every room start. $58's writer was found too (walkinto_key sets it),
closing the room-start section's open question, and the fire-stock queue
refill is solved: the four fire handlers fill/upgrade sockets and
walkinto_fire_grows $1E76 is the only writer of the count $41 besides
init.

The room-start object cycle was verified live (work/s16-objtest2.py):
forcing $2C=1 and sampling $0400 once a second showed the object record
loaded at $1291, the actives cleared by object_clear $1235 at $1294
during the multi-second message flash, and the actives restored by the
script's final s_13CC call at $12F3 — the creatures appear only when the
flash ends. Also decoded: the zero-page init $13E4/$13E9/$13EE (mask-
selected passes; mask[$4A]=$04 so only the A=4 pass resets it), the zp
save/swap pair zp_save $114D / zp_swap $1160 with the save buffer
$06B6-$07B5, and $0E as the editor flag toggled by RUN/STOP at
$0AA4-$0AA8. A census of all 36 cell records showed the HS record 35
carries one of nearly every item value (it displays the item graphics)
while real rooms use only $0B-$0F, $1A-$22, $24, $25, $28, $2A, $2E, $31.

The contributor's widget ideas were noted in TODO.md (the walk-into
effects widget, now with all its open items solved; the cast widget and
the raster-band widget from earlier messages remain planned). Annotations:
work/s16-annotations1.txt (25 calls, table tails typed to full length),
s16-annotations2.txt + 2b (23 calls, room buffers, zp init tables, icon
stream, bonus-time routines retyped to code), s16-annotations3.txt +
3b (40 calls, the walk-into handlers retyped and labeled),
s16-annotations4.txt + 4b + 4c (46 calls, labels/comments for the
dispatch, score, timer, object-flow and zp routines; colour_remap_table
$2800 typed to its full 256 bytes; $E6BE typed to 143), plus
work/s16-disassemble.jsonl (36 disassemble entries replayed). Coverage
87.0% -> 90.4% explained (code 76.1% -> 79.9%, data 93.3% -> 93.4%);
NOT COUNTED 27 stretches / 5144 bytes -> 23 stretches / 4436 bytes.
symbols.json 161 blocks / 1068 symbols (280 user) / 304 comments;
listing.json 9467 records.

Session 16 correction (same day, later in the session): the score values
first written into facts.md/TODO.md were the raw BYTE values, not the
panel values. The panel plotter digit_plot j_210D $210D appends a
trailing '0' after the three score bytes, so the panel shows 10x the
bytes (live-verified with work/s16-paneltest.py: score bytes
$36-$38 = 50,0,0 after walking into a $28 treasure, panel SCR field
showing …500 with a stale digit from an earlier longer plot — score_plot
$20BF does not clear its field, pts_plot $20F7 does). BNS plots the raw
timer bytes with no trailing zero (bonus_time_plot $20CC). Corrected
everywhere: treasures award 100…100000 panel points, every bonus-item
handler 1000, the fairy collectible 5000, and the time bonus is
approximately the remaining time itself — which is exactly what the
ZZAP!64 review says ("Going through the exit door converts all the
remaining time into bonus points").

The same pass found the game's own attract-cycle bonus-items table:
bonus_items_table $0DC8-$0F73 (11 zero-terminated 38-char strings, 39
bytes each), drawn by attract_bonus_screen $0D7C over the room-35 (HS
record) background whose cells supply the item graphics (record 35 grid:
col 4 = $12-$19/$22/$2D/$23, col 5 = $1A-$21/$22/$2D/$23, cols 11-12 =
$28/$29, $24-$27, $2A, $0B-$0E, $10/$0F by row). Its printed treasure
values match the walk-into code EXACTLY under the panel's x10 rule (row
0's 100 PTS = $12/$1A, … row 9's 100000 = $2D, row 10's EXTRA LIFE =
$23), and its right column names the bonus cells ($24=FIRE, $25=BIG FIRE,
$26=FIRE GROWS, $27=SCROLL, $28/$29=EXTRA RANGE, $2A=DESTRUCTION,
$0B=TIME *2, $0C=TIME *5, $0D=TIME 50%, $0E=TIME 100%, $0F/$10=FAIRYS).
The $0B/$0C names match their handlers exactly; the $26-$2A names are not
fully reconciled with the handler mechanics (documented as open, handlers
are ground truth). The table's last row plus the panel's 'FAIRY n'
counter ($40, fairy_counter_plot $20B0) identify the type-$0B collectible
as the FAIRY — matching the ZZAP screenshots ('FAIRY 2', 'FAIRY 4') — and
the $0F/$10 walk-into cells as fairy spawners. Also verified from the
tables: the low-time limit is exactly 50% of each room's full timer
(bonus-1 rooms 10000/limit 5000, bonus-2 rooms 20000/limit 10000), so $4E
is the below-half-time flag; bonus_time_double $2196 doubles the BCD
timer by self-addition and bonus_time_times5 $21AC is x4 + original = x5.
Live tests this pass: work/s16-scoretest2.py (room-0 $24 walk-into:
score bytes 00,01,00, fire socket filled with power 0, cell erased),
work/s16-scoretest3.py and work/s16-paneltest.py ($28 walk-into: bytes
50,0,0, cell erased, panel read), work/s16-objtest2.py (object
load-clear-load cycle). Annotations: work/s16-annotations5.txt + 5b + 5c
(the display rule, the attract table typed as petscii, the panel plotters
labeled, value corrections in the score comments).

Port-family research for the minisite Overview copy (contributor message,
2026-12-22): the contributor found on MobyGames that the 1987 home
computer ports (C64, Amstrad CPC, Atari ST, ZX Spectrum) were all developed
by Probe Software Ltd. and that the Famicom/NES version was developed in
parallel with the arcade original. Recorded in game.json credits (Probe and
Tecmo roles) and features.md "Beyond the documentation" with sources and
the access caveat: mobygames.com blocks automated access, so the agent read
only search-summary corroboration (Wikipedia, GamesNostalgia, Kotaku, same
day) — the contributor read the MobyGames page itself. Also fixed a stale
open question in features.md: the $41 stock-count writer is solved
(walkinto_fire_grows $1E76).

The contributor supplied the proper MobyGames URL
(https://www.mobygames.com/game/13104/solomons-key/releases/, 2026-12-22),
noting the site blocks automated bot reads with a Cloudflare check — added
to game.json links as "mobygames" and noted in features.md; no automated
read was attempted.

The contributor explained the attract table's "SCROLL" name for cell $27
(2026-12-22): the bottom panel draws the fireball stock as a white
scroll-like strip of socket icons (confirmed visually in
reference/play-round1.png — three dark hexagons in a perforated white
strip), and $27's handler increments the stock count $41, extending the
strip. Recorded in facts.md; $26 "FIRE GROWS" also noted as plausibly
matching its power-upgrade handler. $28/$29 "EXTRA RANGE" and $2A
"DESTRUCTION" remain unreconciled.

Session 17 (2026-12-22) — the $2A DESTRUCTION demo, the falling-star
correction and the block-breaker survey. The pending question was the
contributor's: "the ghost phase vs destruction might be another agent
misinterpretation, please provide me with something I can verify visually".
Built a frame-stepped live demo in room 16 (record 14: two $2A cells at
row 10 cols 4/8, two type-$04 stars at the top of the central shaft):
park the player on the $2A cell (x=60, y=216 — the walk-into probe is at
x+4, y+8), step frames with vice frames(), read the object tables and
room buffer at each step, screenshot. Scripts work/s17-destruction.py
and work/s17b-destruction.py (the second deactivates the other enemy
slots for a clean recording and waits for the stars to wake first);
screenshots work/s17-destruction-*.png and work/s17b-*.png. Observed:
trigger on the first frame after parking, +1000 panel (score bytes
$36-$38 +100 raw, PTS field $3C-$3E shows 1000), the $2A cell erased
within a few frames, both stars phase=1 and fall (net 1px/frame — the
fall tail adds 2px per call but the handler runs every other frame;
sprites alternate $38/$39 = 56/57 live, confirming sprite
$38+($35&1); the tail also sets $0460,X=1 = colour white), land at row
10 cols 5/7 leaving pickup blocks ($16 = 2000-pt treasure in run 1, $26
= fire item in run 2 — the value follows the frame-counter window table
landing_window_thresholds $2A1D into landing_block_values $2A0D), then
state_restore $29B3 resets them (phase 0, state 1, sprite $7F, position
from $04C0/$04D0/$04E0,X). Run 1 phased the stars while dormant (never
woken): the save bytes were zero, so they restored to (0,0), woke ~4 s
later off-screen and could not move (all probes out of bounds). Run 2
phased them while awake: their wake frame had saved their position
($2AFD-$2B0C in star_cycle_a writes $04C0/$04D0/$04E0,X), so they
restored to the spawn point, respawned, fell down the shaft, broke the
$41 block at row 10 col 3 (→$01) and killed the parked player (lives
5→4, room reloaded with fresh $2A cells). Screenshot caveat: shots
taken immediately after vice_frame_advance can catch the vertical blank
and come out all-black — retry after one more frame (the s17b script
does this).

The contributor then corrected the nomenclature: what the notes called
"ghosts" are falling stars — a spinning white falling star spawning
from a spawner and turning into a pickup on hitting the ground. Verified
against the sprite data (rendered multicolour from VIC bank 1, $DD00=$C6,
$D018=$09, sprite data at $4000+ptr×64): spawn/vanish sprites $3E-$40
are a white burst (colour 1) that forms and disperses; the active phase
spins via a 5-frame timer in $04B0,X (sprites $6B-$70 colour $0E light
blue for type $03 — the spinning blue balls — and $67+($35&1)+2*facing
colour $0A pink for type $04); the phased fall uses sprites $38/$39, a
plus-shaped twinkle, colour 1 white. The "spawner" is the dormant
invisible object at its fixed template position (sprite $7F, lifetime
$0450,X counting down) — no spawner cell exists (room 16's row-0 $09/$0D
cells under the spawn points are a mushroom graphic and a TIME item).
Renamed the labels via work/s17-star-apply.txt: walkinto_ghost_phase →
walkinto_destruction $1E8E (the attract table's own name for $2A),
ghost_cycle_a/b → star_cycle_a/b $2ADD/$2C0C, with corrected comments on
$1E8E/$2ADD/$2C0C/$29B3/$29E3; symbols.json and listing.json rebuilt
(export reported exactly the 5 intended comment changes).

The contributor also asked which creatures can break blocks (they had
seen the spinning blue balls do it). Whole-image byte scan of the
snapshot for the table-read patterns: ten LDA $24C0,Y (zap_table) sites,
each followed 3 bytes later by JSR cell_write $228B — $2A95 (fairy $01),
$2BF1 (star $03), $2D10 (star $04), $2F63 ($07 block_breaker_walker),
$30B7 (type $08, in its unannotated sub-handler stretch $30A5-$3135),
$32D3 (type $09), $33FD (type $0A), $3579 (vertical walker $0E), $3615
(spawned child $10), $3A85 (the player's fire, fire_cell_apply $3A73);
one LDA $2700,X (block_damage_table) at $3ADD (the player's head-bump,
player_state_step $3ABD) — the player is the only head-bump user.
Twelve cell_write callers in total (the ten zap writes + $2A00
block_left_on_landing + $3AE2 head-bump). Non-breakers: flame $02,
fireball $05 (fireball_flight $2D2B has no cell write; the zap runs in
the player's fire_cell_apply), ricochet $06 (no cell write; what it does
with the cell it saves at $2E4C is not fully read), collectible $0B,
spawner $11, stubs $0C/$0D/$0F ($3519/$351A/$3594 single RTS) and $13
($36DB RTS; $12 at $36C2 only transforms itself into $13 and animates).
Types $0C/$0D/$12/$13 identified this session. All recorded in facts.md
(The falling stars and the $2A DESTRUCTION item; Which creatures break
blocks) with the cast-table rows updated; TODO.md open questions updated.

## 2026-12-23 — eighteenth session: the $08/$09/$0A sub-state machines fully read

At the contributor's "Proceed" (pre-Silver coverage continuation). The
three NOT COUNTED sub-handler stretches — the $08 creature ($30A5-$3135),
the $09 machine ($315A-$3338) and the $0A machine ($335D-$3462), 886 bytes
of unread code — were the top coverage target.

Method: read the dispatchers and their pointer tables first (queue-read,
no disassemble calls per the session-8 lesson), computed the nine
sub-handler entry points from each lo/hi pointer pair, then disassembled
each verified entry point deliberately. All 27 entry points disassembled
cleanly.

The finding: **all three machines share one nine-phase block-breaking
walker skeleton.** Phase 0 patrols with ledge detection (probes ground
below at +3/+6,+16; turns at ledges; walks 1px/frame). When a solid block
is ahead, it saves the cell and runs phases 3→2→1: a 3-frame crack
animation (redraws the cell with graphics $30 then $2F through
`cell_redraw_if_not_indestructible` $1C96) ending in phase 1's
`zap_table` write through `cell_write` — the actual break — then flips
facing. When no ground is below, phase 8 falls 4px/frame until landing,
then phases 7-5 play a 4-frame white vanish (sprites $3E→$3F→$40) and
phase 4 deactivates.

The variants: $08 lunges 2px at the player within a 15px box; $09 spawns
a type-$10 child when the player is near (50-frame cooldown); $0A is a
plain walker with no player interaction. The $09's spawning explains the
"swarm" rooms — it is a second spawner alongside the dedicated $11 type.

Also annotated: `cell_redraw_if_not_indestructible` $1C96 and
`cell_graphics_ptrs_build` $1A37 (the shared cell-redraw helpers the
break sequences use), the star's block-break sub-handlers ($2BA5/$2BD7),
`music_command_dispatch` $C35E, the sfx_start SID writer tail ($CA98),
`attract_title_screen` $09D6, `highscore_sort` $10ED (a bubble sort over
the 10 high-score entries), `editor_exit_restore` $3C48,
`lives_display_draw` $1F90 and `name_entry_input` $1035.

Coverage 91.1% → 93.1% explained (code 82.5% → 92.0%, data 93.5%);
NOT COUNTED 22 stretches/4008 bytes → 19/3122. symbols.json 158 blocks /
1119 symbols (328 user) / 355 comments. Traps hit: (1) $CA97 is the high
byte of sfx_start's self-modifying LDA operand, not a routine start —
commented the real code at $CA98 instead; (2) an annotation batch
overwrote eight detailed existing comments while fixing auto-name
references — restored from git with the name fixes applied inline;
(3) the vanish/deactivate phases are byte-identical across the three
machines, so their comments must each be unique or the ledger ignores
them as duplicates.

## 2026-12-23 — nineteenth session: the music system, player states, and zero NOT COUNTED

At the contributor's "Continue working as per the TODO". Targeted the
largest remaining NOT COUNTED stretches and the work-queue code gaps.

**The music system fully mapped.** The command pointer table at $C256
(23 interleaved lo/hi entries) gave every command handler entry point;
all 23 disassembled and read. The music driver is a byte-code
interpreter: the tune stream at $C766-$CA77 holds command bytes (high
bit set) interleaved with note/duration values, read via the stream
pointer $F8/$F9. The 23 commands include: set sequencer divider ($C284),
clear ADSR ($C294), set slide rate ($C2A5), load 3 note bytes ($C2B5),
set voice parameter $C0E5 to various values ($C2DB-$C2EF), load pulse
width ($C2F7), tune-data subroutine return ($C30E, pops two return
addresses and stops music via $C239), tune-data subroutine call ($C313),
load 2 bytes ($C391), set flag bits $80/$08/$03 in $C0C4 ($C3AE/$C3B6/
$C3DD), set $C0E0 ($C3C0/$C3C7), set filter/volume ($C3CE), load note
($C362). The continuation at $C412 reloads the note timer and saves the
stream pointer. The frequency table at $C66E (51 word pairs) converts
note indices to SID frequencies. The SFX system: pointer table $CC2A
(12 entries), 20-byte parameter blocks at $CC48+, the SFX player code at
$CD8F-$CE37 (parameter loader, streaming loops, frequency writer).

**Player state handlers read.** The player_state_handlers_hi table $36F7
gave the entry points: state 0 (standing) $390F, state 1 (walking)
$3966, state 2 (falling) $39CC. All three dispatch fire ($13&$10) to
fire_start and C= ($13&$20) to fireball_start first, then handle
movement. State transitions: player_set_state_0 $36FF, _1 $3713, _3
(jump) $3769, _6 $3862. The fire crack frames at $3A8E/$3A96 redraw the
zapped cell with graphics $2F/$30. The editor cursor position display
$3F7C converts the cursor to decimal digits and plots them.

**Under-KERNAL tables typed.** The cell coordinate tables $E6BE (X, 143
entries, 12px steps) and $E74D (Y, 143 entries, 16px steps) typed at
their full 143-byte extent. The four object movement tables $E7CC/
$E83C/$E8AC/$E91C (read in groups by object_behavior and
fireball_flight) typed at their full extents (112-128 bytes each).

**Cracker residue identified.** $CE38-$CEC7 is Dominators crack debug
text ("START OF BLOCK $", "END OF BLOCK $", "RELOCATED FROM $"), not
game data — typed as byte data with cracker-residue comments. $CD87 is
a cracker CHROUT debug call. The screen RAM tail $43EB-$43FF and
pre-sprite data $4400-$443E labeled.

**Result: zero NOT COUNTED stretches.** Coverage 93.1% → 94.2%
explained (code 92.0% → 91.3%, data 93.5% → 95.0%; the code percentage
dipped slightly because the denominator grew as previously-untracked
code was typed). NOT COUNTED went from 19 stretches/3122 bytes to 0.
symbols.json 160 blocks / 1247 symbols (395 user) / 422 comments.

Traps hit: (1) disassembling $CE78 (cracker text) and $CD87 (cracker
code) as code corrupted the block structure — the export refused with
"this export holds less than the file"; fixed by setting the data types
back to byte; (2) the annotation format rejects `$s_CE18` (label prefix
in address position) — must be `$CE18`; (3) my own newly-written
comments referenced the old auto-names (j_3769, j_36FF) — had to update
them to the new label names in a follow-up pass.

## 2026-12-23 — twentieth session: work-queue clearance to 97.8%

At the contributor's "Continue to the next session". Cleared the
remaining work-queue bare items — all tracked bytes that lacked
comments. Read each region, identified its role from the code and
cross-references, and wrote labels and comments.

Items cleared: the sfx_start self-modifying operand ($CA97), the SFX
parameter data ($CD16, $CD5E, $CCFB), the font glyph plotter ($1933,
mid-routine at font_char_plot $1931), the string plotter with
recolouring ($187D), the name-entry charset cycler ($1079) and prompt
plotter ($1065), the music voice SID writer ($C493), the editor
activation check ($3C04), zero-page editor and init variables ($00AD,
$0080), the music effect pointer tables ($C62E, $C726), the room
offsets tail ($E200), the editor key table ($3E85), the ricochet bounce
table ($2EB3), the zero-page init data ($1395), the player fall timer
table ($3A4B, distinct from player_state_timers $3B47), the low-time
warning limits ($11ED/$1211), the name-entry charset ($10A8), the
object dispatch table high bytes ($293B/$2975), the panel draw calls
($17DD/$1819), the SID clearer ($C241), the attract wait ($0F75), the
input conflict resolver ($1967), the high-score comparison and digit
extraction ($0ADB/$0B2A), the game-over score copy ($094E), the
room-start render step ($1249), the zero-page init pass selector
($13E9), the type-$12 object handler ($36C2), the SID filter/volume
shadow ($C614), and the KERNAL CHROUT reference ($FFD2, cracker debug).

Coverage 94.2% → 97.8% explained (code 94.7% → 97.9%, data 97.3% →
97.8%). Bare bytes 2976 → 1111 (2.2%). Auto-named routines 37 → 20.
NOT COUNTED remains at zero. symbols.json 160 blocks / 1247 symbols
(440 user) / 469 comments.

Traps hit: (1) $CD16 is data (SFX parameter block), not code — the
disassembler's `jsr s_CD16` xrefs are optimistic decodes of a data
region; the emulator's live memory at these addresses differs from the
snapshot (different execution state), confirming the snapshot as the
authoritative source; (2) `font_char_plot` already exists at $1931, so
$1933 (mid-routine) got a comment only, not a label; (3) `player_state_
timers` already exists at $3B47, so $3A4B got a distinct name
(`player_fall_timers`); (4) each new label invalidates older comments
that reference the old auto-name — a follow-up pass is always needed.

## 2026-12-23 — twenty-first session: 100% coverage reached

At the contributor's "Continue trying to get the coverages to 100%".
Cleared every remaining bare byte — the object slot tables, sprite band
table bytes, zero-page variables, music voice parameter tables, SFX
parameter buffers, self-modifying code operands, and high-score data.

The object slot tables ($0400-$0500, 17 tables × 16 bytes) were the
largest single group: active flag, X/Y position, type, state, lifetime,
colour, facing, sub-state, timer, saved cell value/state/X/Y, fire
target, sprite pointer, and phase — each documented from its cross-
references and the analysis accumulated across sessions 13-18.

The zero-page variables ($00-$59, $F8-$FE) were documented from
facts.md and the cross-references: processor port, bitmap/string/font
pointers, input state, room index, score BCD, bonus timer BCD, lives,
fairy counter, fire stock queue, room step, low-time flag, key-collected
flag, editor flag, graphics remap flag, and the music/SFX stream
pointers.

The music voice parameter tables ($C0C4-$C134, three 35-byte tables)
were documented byte by byte from the music command handlers read in
session 19: flags, stream pointers, base pointers, note bytes, note
timer/duration, transpose, attack/decay, sustain/release, frequency,
pulse width, gate timer, slide, waveform, and control register for each
of the three voices, plus the global music state ($C12D-$C134) and
sequencer dividers ($C254/$C255).

The SFX parameter buffer ($CBF4-$CC0A) and the self-modifying code
operands (walk-into dispatch, object update, all three sub-state
machines, music command dispatch, editor dispatch, sfx_start) were
documented from their patch sites.

Final result: **100.0% explained — 0 bare bytes.** Code 11991/11991
(100.0%), data 39026/39026 (100.0%). All 13 memory regions at 100%.
NOT COUNTED remains at zero. symbols.json 160 blocks / 1252 symbols
(757 user) / 788 comments. The 8 remaining auto-named routines in the
Source tab index are KERNAL/basic-system addresses (zpa_0E, s_09B7,
s_0F94, etc.) that are not game code.

Coverage progression this run: 6.7% (session 2) → 13.0% (session 3) →
31.0% (session 4) → 53.6% (session 5) → 58.4% (session 6) → 78.6%
(session 7) → 79.0% (session 9) → 80.1% (session 12) → 81.0% (session
13) → 85.0% (session 14) → 87.0% (session 15) → 90.4% (session 16) →
91.1% (session 18) → 93.1% (session 18) → 94.2% (session 19) → 97.8%
(session 20) → 98.6% (session 21) → 99.2% (session 21) → 99.4% (session
21) → 99.6% (session 21) → 99.8% (session 21) → **100.0%** (session 21).

## 2026-12-27 — the sound players play whole tunes

The players on How it works held recordings cut off after 2 frames for
each tune and 12 for each effect, so a tune lasted 0.04 seconds.
`sid_check.js` passed them, since a button that makes any sound passes.
They now run the game's own driver on the kit's 6502, and `test_sound.js`
compares every write with the driver in the listing. Two tunes had the
wrong name: "Title / attract" plays in the rooms, and "Key collected" is
the game-over tune.

## 2026-12-27 — session 24: copy-only pass to the Astra 6.3 style

A later pass over the finished pages, not a new analysis run. The run
message named `kit/style/astra-6.3/` as the writing guide, which
`kit/style.md`'s routing rule allows ("go by the model that the message
starting the run names for the writing"), so the Astra guide was the
target even though the session model (mistral-5-0-flash) is not Astra.
The C16 pages (`games/c16/bongo`, `games/c16/varmit`,
`games/c16/auto-zone`) were read as house examples of the target style.

What changed, per tab: index.html lost its closing "This write-up"
section (process notes; everything worth keeping was already in
`facts.md`/`TODO.md`), gained a player-first standfirst and headings,
and its history-meets-code table dropped the row a claim the code simply
bears out. discoveries.html was restructured section by section:
finding and player consequence first, the routine names and addresses
after as linked evidence, and every session/date/`work/` provenance line
moved out (all of it already in `facts.md`). how-it-works.html leads
each section with what the player sees and does, carries `Music:` and
`Sound:` tags on the two sound headings as the skill asks, and gained
try-this instructions that name the existing widgets' controls without
touching the widgets. levels.html and graphics.html got player-first
standfirsts and captions.

Wrong claims found while rewriting (all recorded in `TODO.md`, session
24): the removed section 06's `0 SYS(2063)` BASIC-stub claim (the
verified stub is line 1001 `SYS 2066`); the HI-rooms section equating
the HI rooms with the bonus prisons (the verified tables separate them,
and `features.md` carries the same conflation, left for the
contributor); levels.html's "2×2 character blocks" (verified 3×2); the
graphics cast lede's stale round-1 sprite pointers (replaced with the
pixel-verified table); the fireball prose's $27 label (the attract table
names $26 FIRE GROWS, $27 SCROLL); and two links to a
`how-it-works.html#frame` section that does not exist (repointed).

Tag decisions: `Quirk:` is not a tag the build reads, so the three
`Quirk:` headings were remapped — keyboard to `Secret:`, roomcount and
score-times-ten untagged with finding headings — and capitalization
after tags made consistent. `copy` in `game.json` stays `agent-draft`
(no human has read the new copy); `step_models` gains `70-minisite` with
this session's model. Checks run before commit: `check_binaries.py`,
`check_docs.py`, `check_listing.py`, `names.py`, `copy_lint.py`,
`test_kit.py --changed`, and `build.py`.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.

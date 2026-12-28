# Dropzone — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

## Memory layout

| Thing | Where |
|---|---|
| Title screen video matrix | `$F000` (VIC bank 3, `$D018`=`$CF`, `$DD00`=`$C4`), 40x25 codes |
| Title screen character set | `$F800` (same bank), 256 glyphs x 8 bytes |
| Play panel video matrix | `$B800` (VIC bank 2, `$D018`=`$ED`, `$DD00`=`$C1`) |
| Play panel character set | `$B000` — the same font as `$F800`, shifted by `-$80` in code space (panel code `c` shows the glyph of title code `c+$80`) |
| Play world (top band) tiles | character set at `$4800` (VIC bank 1, `$D018`=`$13`, `$DD00`=`$C2`) — terrain and creature tiles, not text; the world is drawn as tile glyphs in character cells, not hardware sprites |
| Hardware interrupt vectors | NMI `$FFFA`→`$12D5`, IRQ `$FFFE`→`$12D6` (RAM, live during play); `$12D6` is a trampoline `JMP ($A918)` / `JMP ($A91B)` |
| Processor port during play | `$01`=`$35` (RAM under both ROMs, I/O visible); `$37` at the hand-over, `$36` one instruction later |

## Timing

## Controls

| Control | Effect | Status |
|---|---|---|
| Joystick port 2, fire | starts the game from the title; in play, one pulse laser bolt per press (light blue) | live |
| Joystick up / down | vertical thrust; gravity pulls the hero down; no thrust lands him on the surface | live (30-frame tests from `work/play-round1.vsf`) |
| Joystick left / right | horizontal thrust with inertia; the world scrolls | live |
| SPACE | strata bomb: the whole play area flashes pink | live (flash); which aliens die not yet verified |
| Any key except SPACE and F1 | cloak on: the hero's figure changes, the CLOAK bar drains | live (activation); invulnerability not yet verified |
| F1 | pause: two screenshots 1 s apart are identical; control run without F1 differs | live; resume key not yet tested |

## Graphics

**The game font** (character sets at `$F800` title / `$B000` panel, same
data shifted by `$80` in code space) is a private alphabet, derived by
rendering every glyph and reading it (`work/font-*.png`, `work/decode2.py`):

| Codes | Glyphs |
|---|---|
| `$28`-`$4F` | a baked string sequence: the glyphs at consecutive codes spell `(C) 1984 U.S. GOLD PRODUCED BY ARENA GRAPHICS` — the title streams codes `$28`–`$4F` in order (title matrix row 8), so this line is stored in the font itself, not as letter codes |
| `$50`-`$59` | digits `0`-`9` (regular style) |
| `$5A`-`$5F` | `: ; < = > ?` |
| `$60` | space |
| `$61`-`$7A` | capitals `A`-`Z` (normal alphabet, used for dynamic text: title row 6 spells `WRITTEN BY ARCHER MACLEAN` with these) |
| `$7C` | space (second blank code; also the title screen's fill code) |
| `$80`-`$89` | digits `0`-`9` (second style) |
| `$8A` | blank |
| `$97`-`$9A` | `M E N :` |
| `$A9`-`$AD` | `C L O A K` |
| `$D6`, `$D7` | `0` (two zero styles) |
| `$D8` | `1` |
| `$DA` | `2` |
| `$DC` | `5` |
| `$DD` | `7` |
| `$DE` | `?` |
| `$8A`-`$8F`, `$B0`-`$FF` (rest) | bar-graph segments, arrows, creature icons — the panel and scanner are drawn with these |

**Title screen creature table** (decoded from the title matrix, rows
14-24, and read off the screen, `work/title-table-zoom.png`): the names
use the normal alphabet; each value row is `[icon 1-2 codes][blank][3 digit
codes]`:

| Creature | Points shown on the title screen |
|---|---|
| MAN | `?` (variable) |
| NEMESITE | 250 |
| SPORE | 750 |
| PLANTER | 150 |
| BLUNDER STORM | 250 |
| TRAILER | 250 |
| ANDROID | `?` (variable) |
| NMEYE | 100 |
| ANTI MATTER | 150 |

The manual and C64-Wiki's points list say Planter 250 and Nemesite 150 —
the title screen shows them swapped. Which value the game actually awards
is an open question for the code (see `features.md`).

## Mechanics

**Hall of Fame screen** (reached via the attract loop — title ~14 s, wipe ~4 s,
HoF ~16 s — and after game over; captured in `work/halloffame.vsf`,
`reference/halloffame.png`):

- The list shows 8 pre-filled entries, all `ADM` with score `10,000`
  (matrix codes `61 64 6D` = A,D,M; score `51 50 7E 50 50 50` with `7E` the
  thousands comma). Whether these are the game's defaults or the crack's
  doing is open.
- Entry 1 is highlighted and drawn with 5 hardware sprites (`$D015`=`$1F`,
  Y=`$52`, data near `$E140`-`$E440` in bank 3) — which is why entry 1 is
  absent from the character matrix.
- The screen is split into bands: top and bottom bands use charset `$E800`,
  the middle band charset `$F800`, all with screen matrix `$F000`, in
  multicolor character mode (`$D016` bit 4 set). The list entries 2-8 live
  in the `$F000` matrix; a second copy of the list (entries 1-8) sits at
  `$4400`-`$47FF`, which also holds leftover title-screen data (the creature
  names at row 6) — the two screens share the area at different times.
- The header reads `HALL OF 2010` on screen (green, above the list) while
  the stored message string at `$39DE` says `HALL OF FAME` — a likely crack
  modification. Which memory draws the header is an open question for
  coverage (it is not letter codes anywhere in RAM; not in the `$F000` or
  `$4400` matrices; the top band reads charset `$E800`).

## Data tables

**Stored message strings** (string sweep, `kit/cpu/strings.py` on
`work/play-round1.vsf`, 28 December 2026): a block at **`$39DE`-`$3D00`**
holds the game's messages as PETSCII/screencode-printable bytes with
`$40` as the word-separator byte and control codes (`$9C`/`$9D` pairs,
`$0C`, `$04`…) between lines. The routine that displays them — and how
`$40` maps to a space glyph — is open (coverage). Read so far:

- `COMPLETED`, `BONUS`, `NO BONUS AWARDED`
- `TRAILER INVASION`
- the creature table text: `MAN`, `NEMESITE`, `SPORE`, `PLANTER`,
  `BLUNDER STORM`, `TRAILER`, `ANDROID`, `NMEYE`, `ANTI MATTER`
- `GAME OVER`
- `WRITTEN BY ARCHER MACLEAN`
- `YOU HAVE QUALIFIED FOR ENTRY INTO THE DROPZONE HALL OF FAME`
- `YOUR RANK IS`
- the ranks, in order: `NOT LISTED  PRACTICE RECOMMENDED`,
  `DEXTRAL DODGER`, `TREKIE`, `MOON CADET`, `PLANETSMAN`, `ACE`,
  `PLANET MARSHAL`, `PLANET LORD`, `STAR WARRIOR`, `SOLAR PRODIGY`,
  `MISSION COMPLETED` / `YOU ARE A MEGASTAR`
- `DROPZONE` also stored at `$84A9`

**Boot text left in the default screen RAM** `$0400`-`$07E7` (never
cleared; the game draws elsewhere): `COMMODORE 64 BASIC V2`,
`64K RAM SYSTEM  38911 BASIC BYTES FREE`, `READY.`,
`LOAD"DROPZONE (2010)",8,1`, `SEARCHING FOR DROPZONE (2010)`, `LOADING`,
`READY.`, `RUN` — a textual record of the boot recipe.

**Register census**: deferred — `kit/cpu/census.py` needs code blocks in
`symbols.json`, which exist only once annotation starts (50-coverage);
rerun it then.

## Sound

## The listing's error rate

## Live tests

- Boot to title: hard reset, autostart `DROPZONE (2010)`, warp on ~30 s
  (28 December 2026, vice-mcp v4.0.0).
- Fire on port 2 starts play; 30-frame input tests from
  `work/play-round1.vsf` for each control (above).
- Idle 12 s with no input: the hero falls to the surface, aliens act on
  their own, MEN: OUT drops 8 → 6 (`work/idle-*.png`).
- F1 pause verified by identical screenshots 1 s apart; control run
  differs (`work/pause1.py`).

## Video memory map (verified from frame captures and snapshot comparisons, 28 Dec 2026)

- Play raster bands (from `work/frame-play.json` writes): lines 0-177 VIC bank 1, screen $4400, charset $4800 (sky); line 178 charset $6000; 186 $6800; 194 $7000; 202 $7800 (terrain screen rows 16-19, one 2 KB charset per row); line 211+ bank 2, screen $B800, charset $B000 (panel); line 248+ multicolor off.
- World screen $4400: rows 0-15 sky = code $00 plus star cells ($22/$2F/$30/$FC/$FE); rows 16-19 terrain = codes $C8-$EF (the same 40 consecutive codes in all four rows — each row band's charset renders them as different tiles); rows 20-24 covered by the panel.
- Panel screen $B800: rows 0-13 graphics/text, rows 14-19 the bar area ($AA/$A9/$6A/$FF), rows 20-23 the bottom box ($0A, $DC-$F0), row 24 a $5F border.
- Hall of fame: bank 3, screen $F000, charset $F800 above line 212 and $E800 below.
- The title charset at $F800-$FFFF is assembled at runtime (routine $844A): page copies at $8483 ($4280→$FA80, $4300→$FB00, $B000→$FC00, $B100→$FD00, $B200→$FE00) plus a column transpose at $845D (stride-$28 columns from $AA00+ into $F940+, destination stepping 8). During play $F800-$FFFF holds play-state data instead.
- The HoF charset at $E800-$EFFF is copied from $AB00+ by $8393 (20 LDA/STA pairs per pass at stride $40, X/Y += $20; skipped destination bytes keep stale values). HoF/title sprites at $E000-$E7FF are runtime copies, zeroed during play; play sprites live in bank 1 — the play snapshot's sprite pointers at $47F8-$47FF read `00 00 00 00 49 6C 00 6C`, so pointer $49 → $5240 and pointer $6C → **$5B00** (bank 1 base $4000 + $6C×$40; an earlier note said $6B00, which would need pointer $AC). Bank 2's pointers at $BBF8-$BBFF read `F0 F2 F5 F8 F4 F4 FA F9` → sprite slots $BC00, $BC80, $BD40, $BE00, $BD00, $BD00, $BE80, $BE40.
- Panel font $B000-$B7FF: panel code c draws the title font's glyph c+$80 (verified: title $FC00 page == play $B000 page). 25 bytes at $B5C9-$B7C2 differ between title and play (runtime-updated; writer not yet found).
- RAM under the I/O area ($D000-$DFFF) is the power-on fill pattern, identical in every snapshot — the game does not use it.
- $C000-$CFFF is identical in all states; only $CE00-$CFFF is nonzero (repeating FF FF 00 00 00 00 FF FF stripes) — possible flash-effect charset, unresolved.
- Per-column runtime arrays live at $F400/$F600/$F800/$F880/$F980/$FA00 (excluded regions): written by $9E6C, $32C1, $2728, $28E8, $258D, $9520 and read by the column logic.

## The 2010 crack's strings (byte-exact from play-round1.vsf)

- $84A7: `  DROPZONE  `, $84B4: `HALL OF 2010`, $84C1: ` SUPPLIED BY 2010   ` — $40 encodes a space, $00 terminates. These are the strings actually printed (referenced from $84E7/$8507/$853D in routine $84D6, via the print routine $8588).
- The original `HALL OF FAME` sits at $3B2B (in the $39DE-$3D00 string block) with no code referencing it — the crack replaced the displayed header with its own copy. This resolves the earlier open question about the header reading "HALL OF 2010".

## Routines understood so far (annotation batches 1-6)

- Main loop $0858, dispatcher $0874 on game state $B8B6, frame wait $08BF on $B909; housekeeping $0EB4 (screen off/IRQ off) and $0EE7 (silence/clear); state handlers: 0 init $08C7, 1 counters $092B, 2 timed sequence $09D6, 3 sequence $0B33, 4 hall-of-fame entry $0C0B (copies $B829-$B82C to the HoF tables $B995+ and asks $A9D2), 5 → $8FB4 via $A9CC.
- Raster IRQ: trampoline $12D6 through vector $A918, install $12DC (line 20, handler $1306), band handlers $1306/$13C4/$8BBB/$8AB0 chaining via $A918 + $D012, tails $166C/$1676; central jump table $A91E-$A9F8 (JMP every 3 bytes).
- Title/HoF building: $8393 (HoF charset copy + calls), $844A/$845D/$8483 (title charset), $84D6 (print crack banners), $8328/$836E (bar drawing/clearing via the $82F4 pointer table).
- Sprite/column machinery: $9AFC (horizontal sprite move with wrap), $9C44/$9C58 (sprite shape copies into $50C0/$5240), $A066 (tile row copies into the stratum charsets), $9E6C (counter-driven scenery byte clears), $2FAA/$9815 (random from SID oscillator 3), $16E1 (counter pair), column-state routines $2728/$28E8/$258D/$9520/$32C1.

## Startup relocation and the copied stretches (batch 57, 28 Dec 2026)

- The startup rearranges the depacked image between the hand-over ($0815) and play: listing.py found 15 stretches in play (1023 bytes) whose bytes the hand-over image holds at other addresses. All are data (none executed in the play trace; none decode as routines). They are now typed, labelled and described in the disassembler:
  - Sound data: $3D3B-$3D64 ← $3CBC, $3E6B-$3E92 ← $3DBC, $3ED7-$3EF7 ← $3E30, $3F3B-$3F88 ← $3E94, $42C1-$42FF ← $41E8 (the sound-data block $3D3B-$4091 and the block beside the SID voice routines at $4241-$4270).
  - Graphics: $9CC5-$9CFB ← $8C33 (8-byte glyph bitmaps), $A700-$A731 ← $9655, $A756-$A786 ← $9641, $A78A-$A7BA ← $96C4, $A7F0-$A890 ← $9714, $A899-$A909 ← $97BD, $AA40-$AAC6 ← $994E (bitmap runs under the BASIC ROM; $AA40+ sits in the area the title-charset transpose $845D reads).
  - Bank-2 sprite shapes: $BC50-$BC7F ← $A503, $BC8A-$BCBF ← $A539, $BCCB-$BCFF ← $A575 (sprite slots $BC40/$BC80/$BCC0; slot $BC80 is pointed to by sprite 1 in play).
- In play the old source addresses hold relocated code instead (e.g. play $9655 is the column-update code, play $A503 the SID-oscillator random routine) — the shuffle moves data out and code in.

## Zero-page variable map (batch 57, from cross-reference reads)

- $40 frame_counter — incremented at $0C83, referenced in the per-frame IRQ path at $907D; wait_frames ($0FBB) / wait_frames_b ($8181) wait on it; low bits tested for periodic actions ($1822/$23CB/$375D/$2896/$92BE).
- $41/$42 work pointer pair — LDA ($41,X) at $1681-$1688; periodic_timer_action sets $7C/$68; clear_memory_pages keeps its end page in $41; draw_decrementing_bar loads a bar pointer here.
- $43/$44 column bytes (from $F800,Y / derived) used as Y indices; $45/$46 copy-loop counter and trip count ($0A3E loop); $47 counter around the setup_hof_and_title_screens calls ($8E4C-$8E55); $48 column byte from $F880,Y.
- $49 byte from $B893, zero-tested, counted down in the startup wait loop at $8162-$816B.
- $4A/$4B, $4C/$4D, $4E/$4F — three pointer pairs: ($4A),Y the clear/destination pointer (clear_memory_pages, draw_decrementing_bar), ($4C,X) the aux pointer, ($4E),Y the column pointer (read_column_arrays_c stores through it).
- $51 column flag (BEQ-tested at $2079-$282B, set from Y at $9956); $52 column loop limit (CPY); $53 column index (read_column_state, $F980,Y); $54 value passed to clear_via_pointers and halved; $57 sum addend (ADC $57 at $1E61-$30B9); $58/$59 walking pointer pair (($58),Y at $1A15-$1A33, mirrored from $4C/$4D); $5A change latch (CMP $5A at $211C-$2814).
- Page 2/3 buffers: $02FE limit array (written with screen_copy_buffer at $1257, rewritten by advance_limit_counter at $1296-$12A6); $0300-$03FF column buffer (cleared at $0F8F, five bytes written by read_column_arrays_c at $1FE0-$1FF4, read at $11A6/$2836).

## IRQ vector words (batch 57)

- $A918/$A919 = the raster-IRQ chain vector ($1306 = irq_band_top when installed by $12DC); the trampoline at $12D6 does JMP ($A918) and each band handler rewrites it. $A91A is padding.
- $A91B/$A91C = a second chain vector, word $0C61, written by install_irq_vector ($0E1E-$0E25: #$0C→$A91C, #$61→$A91B) and jumped through by JMP ($A91B) at $12D9. $A91D is padding before the jump table at $A91E.
- Both vector words sit in what was a bogus Code block ($A910-$A926) that decoded them as ASL/ADC instructions; batch 57 retyped $A910-$A91D as data. Likewise the bogus Code block at $0000-$000D (the 6510 port registers and loader bytes) was retyped to undefined, and $0000-$003F is excluded in game.json as hardware + loader workspace (no instruction names $02-$3F; the only symbols there are misdecode artifacts at $0C and $13).

## The listing's error rate

Sample, seed 20261228 (28 Dec 2026): 60 comments drawn at random from the listing's 646 by `sample.py draw`; checked by a read-only checker subagent (Mistral 5 Flash (Preview), the same model as the run — no second provider was available) that wrote none of them, working from `work/reports/sample-20261228/sample.json`. Verdicts in `work/reports/sample-20261228/verdicts.json`: 25 right, 0 wrong, 19 wrong-detail, 10 doubtful, 6 unverifiable. Every wrong/wrong-detail/doubtful verdict was read against the code by the run: 26 of the 29 findings held, 3 were false alarms (the $0240 routine citation, the $0828 operand byte — play holds $F5 as claimed — and the $12D5 NMI design claim). **26 of 60 comments wrong (43.3 %, 95 % Wilson interval 31.6-55.9 %)** — far over the mark (2 in 60); the checker may also have missed errors. At least 26 of the listing's 646 comments were wrong (4.0 % floor). Composition: most held findings were incomplete byte-lists and stale "being identified" open questions left from the early sweep batches (e.g. 9-byte records listing 10 bytes, tables listing a prefix of their span); the real factual errors were the colour-RAM row arithmetic at $3751 (row 20 columns 0-6, not row 0 columns 32-38), six-vs-seven pattern repeats at $3D3B, off-by-one pointer-table starts at $4013/$4033, panel code $6A listed in the wrong font half at $B400, a misidentified reader at $29E3 ($2A3D is a store), the $9AFC caller claim ($A963 enters at $9B14), and the $A066 gate description. All 26 were corrected in annotation batch 59 together with same-belief comments (the other three 9-byte records, four stale "span reaches" claims, and the unresolved open questions at $0091/$36B6/$4002/$4E38/$9134/$9185); the match/mismatch attribution in the $0820 header comment was also corrected. **A full audit of every comment is recommended** — about 90 early comments still carry "being identified" open questions that this run did not resolve. Recorded in game.json's `accuracy` ledger.

## Live tests run (60-verify, 28 Dec 2026)

- Earlier steps (recorded in features.md): fire starts play from the title; 30-frame joystick tests (up/down/left/right, gravity); 6-frame fire test (laser bolt pixels); SPACE flash; cloak activation and CLOAK bar drain; F1 pause (two screenshots 1 s apart identical); MEN: OUT counter 8 → 6 over 12 s idle.
- This step, from code and snapshot reads (no new emulator runs): the score-award routine j_38E9 (jump-table entry $A91E) takes its award code in X — X<12 selects a BCD pair from the table at $3968 (entries 0-11: 0, 750, 250, 0, 0, 50, 150, 500, 10, 100, 0, 250), X>=$80 adds a caller-preset value in $B8D4/$B8D5; the code is stored in $B8D0 by the event paths (writers at $1962, $19D1, $1A55, $1C81, $1D02, $1D12, $25E0, $26EA, $26F9). Which code each creature's death writes is not yet read, so the Planter/Nemesite 250/150 question stays open.
- References searches run with `kit/cpu/opcodes.py --refs` (every opcode and index, wrapping included): $0091 is reachable only through wrapping/indexed accesses ($97D0 LDY $FF94,X with X=$FD; $0DB8 LDA $41,Y with Y=$50), never named directly; $4E38 is written at $2A56 (STA $4E38,Y, five rows from table_2a0f,X).

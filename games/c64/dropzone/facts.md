# Dropzone — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The analysed medium is the contributor-supplied `Dropzone_1984_U.S._Gold.d64`, D64 SHA-256 `55e9aa6c8df9ee47ae9b90faee56f22ddb1ddd291a3eef315d7bff804b111e1e`. Its only file is `DROPZONE (2010)` PRG, 41,126 bytes, load address `$0801`, PRG SHA-256 `e9c461f6dc8e7b9464c3382a327bd5a08de5395ed83c6e5ed0c1f952356615e2` (`media.json`). The listing snapshot is `work/play-round1.vsf`, SHA-256 `4f0f313d9425928575280a221009f32fc31ec79ec2af49ef27fb47b5e254636b`; `work/entry.vsf` supplies the hand-over layout. A clean-original comparison has not been made.

## Memory layout

| Thing | Where |
|---|---|
| Title screen video matrix | `$F000` (VIC bank 3, `$D018`=`$CF`, `$DD00`=`$C4`), 40x25 codes |
| Title screen character set | `$F800` (same bank), 256 glyphs x 8 bytes |
| Play panel video matrix | `$B800` (VIC bank 2, `$D018`=`$ED`, `$DD00`=`$C1`) |
| Play panel character set | `$B000-$B7FF`. The recorded title build copies its first three pages, `$B000-$B3FF`, to `$FC00-$FEFF`; within that copied range panel code `c` corresponds to title code `c+$80` (768/768 bytes verified) |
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
| A key (the manual says any key except SPACE and F1) | cloak on: the hero's figure changes, the CLOAK bar drains | live (A activation); other keys and invulnerability not yet verified |
| F1 | pause: two screenshots 1 s apart are identical; A, SPACE, F1 and joystick left resume, while joystick fire alone does not; `$40` keeps incrementing during pause | live (`work/resume_probe.py`); other keys not tested |

**Unmeasured shortcut cases (29 December 2026):** the probes above tested
one direction at a time; holding left+right or up+down simultaneously has not
been tested, so those outcomes are unknown. Every way into the ending, what
the code tests on each route, and any cheapest-way shortcut have not been
established; the ending reward and rank thresholds remain open. These are
unmeasured cases, not negative results.

## Graphics

**The game font** (character sets at `$F800` title / `$B000` panel, same
data shifted by `$80` in code space) is a private alphabet, derived by
rendering every glyph and reading it (`work/font-*.png`, `work/decode2.py`):

| Codes | Glyphs |
|---|---|
| `$28`-`$4F` | 40 eight-pixel column slices of one continuous title bitmap. Read as a 320-pixel strip they show `(C) 1984 U.S. GOLD PRODUCED BY ARENA GRAPHICS`; title matrix row 8 at `$F140` streams the codes in order. Each code addresses a bitmap column, not a letter: word spacing comes from the bitmap and its blank columns. The transpose writes five rows in each eight-byte cell and the clear supplies three more. The row is high-resolution white-on-black, not multicolour: its bits match the `reference/title.png` crop at `x=32, y=97, width=320, height=8` in all 2,560 pixels |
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

**Title screen table** (decoded from the title matrix, rows
14-24, and read off the screen, `work/title-table-zoom.png`): the names
use the normal alphabet; each value row is `[icon 1-2 codes][blank][3 digit
codes]`:

| Entry | Points shown on the title screen |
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
the title screen shows them swapped. The observed live Planter and Nemesite
awards in this image agree with the title screen, not the manual; see
**Score awards** below.

MAN is the rescue entry, not an enemy. The nine rows are title-table
entries, not nine established in-play species mappings.

**Recorded artwork and title construction (30 December 2026):**

- **Hero:** at raster line 40, hardware sprite 4 points to `$5240` and is
  24×21 multicolour at X=170, Y=168. Raw two-bit values map 0 to
  transparent, 1 to colour 14 (unused here), 2 to grey 15 and 3 to blue 6.
  All **128/128 nontransparent pixels** match the VICE crop at `x=178,
  y=153` in `work/graphics-band-line40.png`; transparent pixels are not
  compared with either terrain or the isolated black canvas. The published
  crops are `reference/hero-world-vic.png` and `reference/hero-world.png`.
- **Reserve-life panel, not rescue scientists:** `$BC40`, `$BC80` and
  `$BCC0` hold three, two and one little-man figures, selected through
  `$389F` and the pointer table at `$3897`. The displayed `$BC80` shape is
  high-resolution and X-expanded. Rows 1-20 match **184/184 nontransparent
  purple pixels** at `x=40, y=206` in `reference/panel-band.png`; row 0
  belongs to an earlier raster state and remains unaltered. The listing
  omits `$BC80-$BC89`: its other 53 bytes match, while all 63 bytes come
  from the recorded play frame. Missing bytes are not zeroes.
- **Bottom strip and minimap boundary:** `reference/panel-bottom.png` is an
  exact `[0,192,384,48]` crop of `reference/frame-play.png`, 384×48 pixels.
  It records where the score, MEN OUT/IN counters, CLOAK meter, reserve lives
  and base minimap appear along the bottom edge. It does not establish the
  scanner's symbol-by-symbol rules, colour key, documented 6× coverage or
  white-cross landing-pad rule; those remain open rather than inferred from
  the manual or wiki.
- **Pickup, not a shot:** `work/graphics-pickup-stopped/result.json` pauses
  before loading and asserts PC=`$1D88`. Input 0, FIRE and UP|FIRE take the
  same `$1D88-$1DAF` branch: `$B8F2` and `$B8EC` change 0→1, the
  `$F980`/`$FA00` object entries clear, and execution reaches `$1DCD`.
  The pickup is fire-independent. At pickup, zero-page `$58/$59`=`$EF5B`,
  RAM[`$EF5B`]=`$6C`, `$1D6E` reads that cell through the walk pointer,
  and decode-table entry `$A72C`=`$0A`.
- **Delivery boundary:** on the verified UP|FIRE path only, OUT/IN changes
  from [5,1] at `$9F0A` to [4,1] at `$9F0D`, with `$B8F2`=0 at both
  endpoints. Delivery is not claimed to be fire-independent; other delivery
  paths remain untested. A fresh 16-frame recording with every input
  released keeps `$B8EC`=1, `$B8F2`=1 and OUT/IN=[5,0] throughout, and does
  not test delivery. Immediate delivery screenshots have stale panel digits
  and are not visual counter proof; the memory trace is the evidence.
- **Pickup-cell family:** `$6B-$71` decode to `$0A` or `$4A`, all with low
  nibble `$0A`. Only `$6C` is traced to this pickup; the other consumers
  and general playback order are unknown. `reference/rescue-tile-*.png`
  uses exact charset bytes and representative colours.
  `reference/rescue-pickup-sheet.png` holds 16 consecutive no-input frames
  in capture order, not a claimed animation cycle.
- **Carried MAN:** the published follow-up sequence uses four selected
  recorded stills: an earlier wide view, the contact frame at `$1D88`, and
  stopped-reload frames 2 and 9 with every input released. MAN is beside
  the hero at contact and underneath him in the two later crops. The clean
  captures match sequential frames 2 and 9 with zero differing pixels;
  their target filenames `clean-01.png` and `clean-08.png` are not their
  sequential frame numbers. At raster line 40 in both clean captures, only
  hardware sprite 4 is enabled (`$D015=$10`), at X=170, Y=168, with pointer
  `$7A` (shape `$5E80`) and multicolour register `$1F`; the line-40 pointers
  are `52 52 52 00 7a 6c 6c 6c`, and lower sprite rows change after pickup.
  No exact `$6C` hardware-sprite shape match is claimed. These selected
  stills do not establish a continuous approach path, playback order or
  rate, or delivery. Full source/crop hashes, crop coordinates and capture
  mappings are in `work/graphics-followup/sequence-evidence.json`.
- **Title icons:** eighteen writes fill nine two-cell fields in three bands:
  twelve icon cells plus six blank second cells. Six entries have one icon;
  SPORE, BLUNDER STORM and NMEYE have two each. All 12 icon cells are exact
  crops of `reference/title.png` and match the runtime charset up to colour
  renaming. Android world glyph `$5D` is an exact shape match (0/64
  expanded pixels). Planter `$2C` and Nemesite `$96` are approximate shape
  matches (8/64 each), with the observed award paths recorded separately
  under **Score awards**. Pixel similarity alone does not identify species.
- **Terrain specimens:** each of `reference/terrain-row-16.png` through
  `terrain-row-19.png` contains 40 real tiles, codes `$C8-$EF`, from 320
  exact frame-play RAM bytes; snapshot and frame bytes agree. Canonical
  origins are sky `X=38+8*col, Y=35+8*row` and terrain
  `X=39+8*col, Y=163+8*(row-16)`. Colours are representative. The isolated
  sheets are not a cycle-level full-screen reconstruction.
- **Unidentified world creature:** `reference/world-creature-frame.png`
  comes from `graphics-series/frame-00`, not `play-round1.vsf`. Cells
  `$4486`=`$43`, `$4487`=`$44`, `$44AE`=`$46` and `$44AF`=`$45` canonical-
  match their charset patterns. Its species and animation consumer remain
  unknown.
- **Title build-up:** `work/title-build/frames.jsonl` contains 600 records,
  frames 0-599, with screenshots every two frames. The page plays 86
  samples, every fourth frame from 80 through 420, at 80 ms per sample.
  Frames 80, 84, 88, 92 and 96 are completely black: 0 nonblack pixels and
  one colour in each, hence 400 ms of recorded black samples. Frame 100 is
  the first visible artwork, a thin logo line with 720 nonblack pixels and
  bounding box `(34,42,348,45)`. Frame 420 has the complete nine-row table
  and all printed values. The recording starts from the verified hand-over
  snapshot; startup before frame 80 and later colour/icon animation are
  omitted, and it is not the power-on disk load.

## Mechanics

**Score awards** (`add_score_award` at `$38E9`, reached through jump-table entry `$A91E`):

- `X=$00-$0B` selects an interleaved BCD pair at `$3968`+2×X; `X>=$80`
  adds the caller-preset pair in `$B8D4`/`$B8D5`; `X=$0C-$7F` returns
  without changing the score. The routine adds to `$B829`-`$B82C` under
  SED and rewrites panel digits `$BB20`-`$BB26` with leading-zero
  suppression, preserving X and Y. The seven `JSR $A91E` sites in the play
  image are `$091F`, `$0A4A`, `$0B3D`, `$1B9A`, `$1BEC`, `$2929`, `$2935`.
- The 12 table pairs at `$3968`-`$397F` decode as 0, 750, 250, 0, 0, 50,
  150, 500, 10, 100, 0, 250. Live probes on 28 December 2026
  (`work/score_probe.py`, `work/score-events-run1.jsonl` through
  `score-events-run3.jsonl`) found these observed mappings:
  - Android: world glyph `$5D` matches title Android glyph `$B8` exactly
    (0/64 pixels different, trying every colour permutation and a horizontal
    flip) and award code 5 took the score from 220 to 270 (run 2, event 9).
  - Planter: world glyph `$2C` is 8/64 expanded pixels from title Planter
    `$C7`; the next-nearest creature, Nemesite, is 28/64 away. Award code 6
    took the score from 0 to 150 (run 3, event 1).
  - Nemesite: world glyph `$96` is 8/64 expanded pixels from title Nemesite
    `$BC`; Planter `$C7` and SPORE’s second cell `$C3` tie for next-nearest
    at 28/64. Codes 9 then 6 took the score from 160 to 260 to 410, exactly
    100+150=250 (run 3, events 3-4). The comparisons are in
    `work/match_all_world_glyphs.py` and `work/all-world-glyph-matches.json`.
    They count 64 expanded pixels, not 32 two-bit cells, and try 24 colour
    permutations plus a horizontal flip. These are observed events, not an
    identification of every animation frame in the shared type-`$06` path;
    pixel similarity alone does not identify a species.
- **Loss of life adds 10; it does not subtract 10.** State 3 at `$0B33`
  calls award code 8 at `$0B3D`. In runs 2 and 3, three calls added 10 each
  while `$B8B4` stepped 2→1→0, and the following init reset it to 2; for
  example run 3 event 2 took the score from 150 to 160. The supplied manual
  prints `Loss of Life 10` without a sign.

**Hall of Fame screen** (reached via the attract loop — title ~14 s, wipe ~4 s,
HoF ~16 s — and after game over; captured in `work/halloffame.vsf`,
`reference/halloffame.png`):

- The code sorts **nine** table entries (indices 0–8) and draws **eight**
  of them. The defaults are all `ADM` with score `10,000` (matrix codes
  `61 64 6D` = A,D,M; score `51 50 7E 50 50 50` with `7E` the thousands
  comma). `init_hall_of_fame_defaults` at `$0831`-`$0852` writes nine bytes
  in each table, for Y=8 down to 0; `sort_hof_entries` at `$8F4C` sorts the
  nine entries and the drawing loop at `$8E9F` shows eight. The
  contributor's note of 28 December 2026 identifies ADM as Archer D.
  MacLean's initials. [Wikipedia's Archer Maclean article](https://en.wikipedia.org/wiki/Archer_Maclean),
  read 29 December 2026, gives his full name as Archer Donald Maclean and
  corroborates those initials. Who entered the defaults is not established:
  neither the image nor the external biographies proves who chose them.
- Entry 1 is highlighted and drawn with 5 hardware sprites (`$D015`=`$1F`,
  Y=`$52`, data near `$E140`-`$E440` in bank 3) — which is why entry 1 is
  absent from the character matrix. The other seven drawn entries are in
  the matrix; the ninth sorted entry is not drawn by this loop.
- The screen is split into bands, all with screen matrix `$F000` in VIC
  bank 3. The recorded initial registers (`$D018=$CB`, `$D016=$D8`) select
  charset `$E800` with multicolour on. Line 78 stores `$D018=$CE` and
  `$D016=$08`, selecting `$F800` with multicolour off; line 212 stores
  `$D018=$CA` and `$D016=$18`, returning to `$E800` with multicolour on.
  The displayed list entries 2-8 live in the active `$F000` matrix. A
  second copy of list entries 1-8 sits at `$4400`-`$47FF` in VIC bank 1,
  the area used for the play world at other times; it is not the active HoF
  display matrix. That second-copy area also holds leftover title-screen
  data, including the creature names at row 6.
- The header reads `HALL OF 2010` on screen (green, above the list). The
  printed string is at `$84B4`, referenced by `print_crack_banners` at
  `$84D6`; `HALL OF FAME` remains at `$3B2B` with no direct reference found
  in the searched listing. Whether the 2010 release changed either string
  relative to a clean original is unknown (byte-exact details under **The
  2010 image's strings** below).

## Data tables

**Stored message strings** (string sweep, `kit/cpu/strings.py` on
`work/play-round1.vsf`, 28 December 2026): message and control data occupy
**`$39CC`-`$3C2E`** (611 bytes), with `message_strings` at `$39DE`. The
bytes use `$40` as the word-separator byte and control codes (`$9C`/`$9D`
pairs, `$0C`, `$04`…) between lines. `print_message` at `$3C2F` accepts an
unsigned message number below `$15`, reads its pointer from the pairs at
`$39A1`/`$39A2`, and its 21 targets lie in `$39CC`-`$3C05`; the depacker
trace reproduces all 611 bytes in the play snapshot. The stored text
includes:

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

**Listing measurement after the round-two sample corrections** (29 December
2026): `symbols.json` has 151 blocks, 2,104 symbols (641 user) and 649
comments; `listing.json` has 12,095 records and 9,088 instructions. The
post-sample annotation SHA-256 was `121df29fae78c9742cbfc67f25e9b6d97cf0ddfc9d4c1c55c9deeb973d796b78`.
After the build identifier was completed, a metadata-only canonical rebuild
produced current listing SHA-256 `8c02f901bc415f4dceead70a5a6fed359b4b31d1541477a0375ab8ea78ef9845`
and symbols SHA-256 `09b94d7ab1e954dcc6dad1c01ee6041b8f629a2ad5f141ecc1095623c841a5ca`.
All 12,095 records and the index, and every symbol, comment, block and
coverage region, compared identical; no comment changed and no new sample
was drawn. The measured coverage denominator is 43,466 bytes, all explained (code
21,147/21,147; data 22,319/22,319; bare 0).

## Sound

The traced sound data and driver tables occupy `$3D3B`-`$4091`.
`select_sound_voice` starts at `$411A`; `$4241` is fall-through on its
zero-`$B8A4` path through `$423C-$4257`, not a standalone routine entry.
Nonzero `$B8A4` branches to `$4257` and skips the `$4251/$4254` write of
`$80` to `$D406`. The voice-1 frequency-pair stream at `$3ED7` was copied
from `$3E30-$3E50`; the even-Y reads at `$425C/$4262` could reach later
bytes outside the observed selector range, so those uses remain unknown.
The shared voice-1/voice-2 stream at `$3F89/$3F8A` is read on the X=`$05`
path; the high byte goes to voice 1 unshifted and is shifted left twice
before the voice-2 write. The committed slot-05 recording's first three
`$D401`→`$D408` high-byte pairs are `$10`→`$40`, `$0F`→`$3C` and
`$0D`→`$34`; the Sound tab puts this concrete example beside its voice Mute
controls.

The sound-event busy flag `$B909` has path-dependent set/clear behaviour.
At `$0D5E`, states other than 0 and 2 set it at `$0D75-$0D77` only when it
is initially zero and `$B92D=$1C`. Already nonzero with `$B92D=$1C` takes
the clear at `$0DB2`. With `$B92D=$FF`, it can exit through `$0D98` without
clearing when `($B929&$0F)=$0F`; otherwise it clears. The main loop spins
while the flag is nonzero at `$08BF`.

A live selector-bounds probe (`work/sound-bounds-result.json`, 28 December
2026) observed slot 5 at `$B89A` taking values `$00-$08` and then `$F0`,
with Y=`$00-$10`; slot 15 at `$B8A4` took values `$00-$27` and then `$F0`,
with Y=`$00-$4E`. These are observed probe bounds, not a claim that every
static alias outside them is unreachable in every game state.

**Verified sound recordings (31 December 2026):** `sound.html` has nineteen
on-demand recordings in three coordinated players: sixteen event channels,
life loss, a bounded state-2 excerpt and idle background noise. Every
recording button replays generated SID writes; the browser does not execute
the game routine. Starting one recording stops the other two players, and
Stop all silences the tab. Filter and Mute controls remain per player. `test_sounds.js` regenerates every
recording from `listing.json` and the game's routines on the kit 6502; it does
not merely trust the embedded data. The main event driver is
`sound_driver_state_hook` at `$4092`, with slots at `$B895-$B8A4` and voice
selection in `select_sound_voice` at `$411A`. The channel map and the live
probe's writer hits are:

| Slot and public label | Writer or mechanism | Hits in the 90.048-second probe |
|---|---|---:|
| 00 Step reset | `$1C72`, `init_step_vars` | 2 |
| 01 Life/bomb increment | `$3987`, score-carry path | 0 |
| 02 Counter 6 | `$38DD`, counter equals 6 | 1 |
| 03 Column pair | `$22A4` / `$26AE` | 3 + 1 |
| 04 Column flag | `$245A` | 6 |
| 05 Column motion | `$342F`; shared `$3F89/$3F8A` frequency stream | 10, cap reached |
| 06 Type-1 removal | `$1B42` | 0 |
| 07 Counter sweep | `$1E1B` / `$1E25`, externally decremented `$1F-$00` | 10 + 10, both caps reached |
| 08 Type-9 removal | `$1C47` | 2 |
| 09 Type-11 removal | `$1C54`, type-11/other path | 0 |
| 10 Android removal | `$1B5E`, type-5 path | 4 |
| 11 MAN pickup | `$1DA4` | 2 |
| 12 MAN delivery | `$9F04` | 1 |
| 13 Random-pitch column | `$960A` / `$961A`; oscillator reads `$D41A/$D41B` | 0 |
| 14 Score-award removal | `$1B9F` | 10, cap reached |
| 15 Sprite-Y update | `$9AEA`, `update_sprite_y`; `$3E96/$3E97` table | 4, cap reached |

The probe logged 72 events with zero unexpected stops; its positive-control
checkpoint recorded 4,142 hits. Zero means not reached in that run, not absent
from the game, and a capped count is a lower bound. Forced isolated playback
makes every channel audible but does not promote a forced setup to an observed
ordinary-play event. Only Android removal and MAN pickup/delivery have the
combined event/type evidence described here; type-only labels are not species
names. Slot 13's button is one deterministic oscillator/paddle run, not a
fixed melody. Beside the controls, the Sound tab reuses the existing Android
icon, MAN contact and carried stills, and the recorded `150`→`160` life-loss
score example. It labels the Android icon as title art and the carried-MAN
still as context rather than delivery proof; the verified UP|FIRE delivery
evidence remains the OUT/IN `[5,1]`→`[4,1]` memory transition.

- **Life loss:** `play_sound_effect` at `$9DF0`, reached through `$A99F` and
  the IRQ state-3 call at `$0D43`, runs sixteen steps across all three voices
  using `sid_control_values_9dce` and `sid_sustain_release_9de0`. Counter
  `$B8A6` controls the sequence. Writer `$0B73` had six hits across three
  observed life-loss sequences.
- **State 2:** `j_9BA7` at `$9BA7` and counter `$B8A7` produce the recorded
  pulse. The published button is explicitly a 128-frame excerpt with a
  180-frame release tail. Init `$09EB` had zero hits in the live probe, and
  the complete transition through the end write at `$0ACC` remains open.
- **Idle:** normal no-input idle uses `$B929=$0F`, not zero. Four setup calls
  through `$4092`, then 256 empty calls, form the recording. At 44,100 Hz the
  site model measured RMS `0.005345` with the 6581 filter, exactly zero with
  8580, and `0.016463` with Off (filter bypass, not silence). The player labels
  that third choice and states all three results beside it. This is a
  model/register-setup result, not a universal hardware measurement or a claim that every title
  state is silent. Title/HoF setup at `$802F` and `$8E3D` is separate.
- **Release and starting state:** finite channel/life recordings have a
  180-frame release tail; state 2 has the same tail after its 128 calls. The
  25 starting SID registers come from `work/play-round1.vsf`; isolated
  playback clears control registers `$D404`, `$D40B` and `$D412`, retaining
  `$D418=$1F`. They are recorded in `reference/dropzone-sounds.js`, and the
  reader-facing control notes distinguish this isolated starting state from
  an ordinary-play mix and from live execution in the browser.

**Listing excerpts needed by the sound recordings:** `listing.json` leaves
`$3D65-$3D7F` (27 bytes), `$3DF8-$3E6A` (115 bytes) and `$B8FA` (one byte)
empty. The verified play snapshot supplies those 143 data bytes in
`reference/dropzone-sounds.js`; read tracing found data reads, not omitted
instructions. Without them, listing-only generation makes slots 2 and 4
silent and changes writes in slots 0 and 9. With exactly these excerpts, all
nineteen recordings match the snapshot-derived writes write-for-write. No
whole snapshot or program image is embedded.

**Sound verification on 31 December 2026:** direct VICE calls compared store
order, post-store PC and all 25 SID registers across every one of the sixteen
slots, plus life, state 2 and idle: all 3,384 writes, zero mismatches. The
summary is `work/sound-vice-compare-all-result.json`. Slot 13 excluded only
its oscillator-derived high frequency byte because a snapshot does not
preserve the internal noise state; store PCs/counts and non-frequency
registers still compared. `test_sounds.js` passed 121 checks covering exact
call/write counts, regenerated data, both chip models, idle filter bypass,
natural ends and Stop. `sound-browser.js` passed seven groups: nineteen directly enabled buttons,
player-first copy and no autoplay; eight selected actual AudioWorklet
output/Stop cases; direct first clicks in all three players with coordinated
root Stop and Stop all; delayed `addModule()` with latest-choice and pending
Stop-all cancellation; load/audio failures and native no-JavaScript disclosures;
and all four sections with technical disclosures open at 390 px. All nineteen
recording buttons are enabled on arrival and there is no Enable gate. The first
click initializes only its own player through a hidden silent recording, then
starts the requested public recording after the audio promise resolves. Newer
choices and Stop invalidate older requests, and ready starts use the resolved
promise. These fixed recordings hide and disable seek; the shared seek input is
detached, and the page's capture guard cancels dispatched seek events. Before
the first real recording, prompt clones preserve the captured initial canvas,
filter and volume/voice readouts, and prompt Mute buttons are disabled. A valid
real start restores and reattaches the originals and enables that root's Mute
controls; cancelled starts activate nothing. The players precede the event
cards; confirmed copy names Android removal, MAN pickup/delivery and life loss,
while other button labels name code events without inventing species. Four
native technical disclosures start collapsed and remain operable without
JavaScript. `kit/c64/sid_check.js` passed all nineteen public buttons for two
seconds each and confirmed Stop.

The independent `75-review` reader, model `unknown` with static/content access
only, returned **CLOSED** on the earlier Enable-gated design after nine initial
weaknesses and three follow-up transport findings were settled; the lead also
fixed a nested-click root Stop regression. The reviewer also returned **CLOSED**
on that design's final prompt/readout view.

**Contributor player-first follow-up on 31 December 2026:** before the
replacement above, a fresh lead Chromium run reproduced all 19 recording
buttons disabled and a direct-click timeout. The independent reader then found
no concrete older-public-recording async path in the replacement, but returned
**NOT CLOSED** when the MAN-delivery card dropped the verified UP|FIRE input
limit. The card now names the recorded delivery made while holding UP and FIRE,
gives the OUT/IN `[5,1]` → `[4,1]` transition and says other delivery inputs
remain untested. The reviewer returned **CLOSED** on that repair and found no
new regression. Its reports are `work/reports/reader-review-sound-player-first.md`
and `reader-review-sound-player-first-closure.md`. This was static/content/image
review only; the lead's browser and audio runs are not represented as
independent reviewer execution.

**Measured spectra of the site model's 44,100 Hz renderings:** the committed
`reference/dropzone-sounds.js` was rendered by `work/sound_page_render.js`
and measured by `work/sound_spectra.py`; results are in
`work/sound-spectra-result.json`. The method averages squared Hann-windowed
rFFT magnitudes over 8,192-sample windows with 4,096-sample hops, normalized
over 20-10,000 Hz. On that basis, slot 7 had 67.31% of the analysis-band
energy below 100 Hz and slot 15 had 24.40%; life loss on 6581 had 40.20%;
idle on 6581 had 15.06% below 100 Hz and 40.92% between 100 and 200 Hz. Slot
5 had 4.64% and slot 13 had 0.12% below 100 Hz. The Sound tab puts speaker
warnings beside channels 07/15, life loss and idle and states the
normalization band and window method. These figures describe the model
recordings, not every physical SID or speaker.

Whether a separate tuned piece of music exists remains open; the wiki's “no
music” wording is not a verified negative. The complete state-2 transition,
ordinary-play reachability of slots 1, 6, 9 and 13, and species names for
type-only channels also remain open.

## Live tests

- Boot to title: hard reset, autostart `DROPZONE (2010)`, warp on ~30 s
  (28 December 2026, vice-mcp v4.0.0).
- Fire on port 2 starts play; 30-frame input tests from
  `work/play-round1.vsf` for each control (above).
- Idle 12 s with no input: the hero falls to the surface, aliens act on
  their own, MEN: OUT drops 8 → 6 (`work/idle-*.png`).
- F1 pause verified by identical screenshots 1 s apart; control run
  differs (`work/pause1.py`). A second paired test (`work/resume_probe.py`,
  28 December 2026) found that A, SPACE, F1 and joystick left resume,
  while joystick fire alone leaves the display frozen like the paused
  control. `$40` advanced from 222 to 17 (modulo 256) during the paused
  control's one-second screenshot interval, so that counter is not a
  pause flag.
- Score awards: three breakpoint runs at `$38E9`/`$3963` from
  `work/play-round1.vsf` (`work/score_probe.py`, 28 December 2026) logged
  the award code, caller and BCD score before and after each call in
  `work/score-events-run1.jsonl` through `score-events-run3.jsonl`; runs 2
  and 3 added tile, column state and life counter. The observed Android,
  Planter, Nemesite and life-loss results, with exact score transitions,
  are under **Score awards** above; `work/match_all_world_glyphs.py` and
  `work/all-world-glyph-matches.json` record the expanded-pixel comparisons
  with the title icons.

## Video memory map (verified from frame captures and snapshot comparisons, 28 Dec 2026)

- Play raster bands (from `work/frame-play.json` writes): lines 0-177 VIC bank 1, screen $4400, charset $4800 (sky); line 178 charset $6000; 186 $6800; 194 $7000; 202 $7800 (terrain screen rows 16-19, one 2 KB charset per row); line 211+ bank 2, screen $B800, charset $B000 (panel); line 248+ multicolor off.
- World screen $4400: rows 0-15 sky = code $00 plus star cells ($22/$2F/$30/$FC/$FE); rows 16-19 terrain = codes $C8-$EF (the same 40 consecutive codes in all four rows — each row band's charset renders them as different tiles); rows 20-24 covered by the panel.
- Panel screen $B800: rows 0-13 graphics/text, rows 14-19 the bar area ($AA/$A9/$6A/$FF), rows 20-23 the bottom box ($0A, $DC-$F0), row 24 a $5F border.
- Hall of fame: bank 3, screen $F000; initial charset $E800 / multicolour on, line 78 charset $F800 / multicolour off, and line 212 charset $E800 / multicolour on (recorded writes in `work/frame-hof.json`).
- The title charset at $F800-$FFFF is assembled at runtime (routine $844A): page copies at $8483 ($4280→$FA80, $4300→$FB00, $B000→$FC00, $B100→$FD00, $B200→$FE00) plus a column transpose at $845D. The transpose reads stride-$28 columns from $AA00-$AAC6 as 40 eight-pixel slices of one continuous title bitmap and writes five bytes at each eight-byte destination step from $F940; the clear supplies the other three rows. These are bitmap columns, not one letter per code. During play $F800-$FFFF holds play-state data instead.
- The HoF/title runtime area at $E800-$EFFF includes a verified copy from
  $AB00-$AFFF. The 31-call loop at $828B calls `copy_hof_charset` ($8393)
  31 times, making 1,240 stores across 20 source/destination blocks whose
  destination bases run from $E808 through $ECC8 at stride $40. Each
  64-byte block receives 62 writes, at offsets $00-$1E and $20-$3E;
  offsets $1F and $3F remain stale. One call makes 40 stores in two passes.
  This bound describes the measured $8274-$8289 setup ($B904=$B905=1) and
  its $828B caller; the separate $8E50 caller remains open. A new execution
  from $8259 with initial $B904=$11/$B905=$00 on 29 December 2026 produced
  $B904=$10/$B905=$78 after the subtraction, two calls at (X,Y)=($00,$00)
  and ($10,$01), and 80 stores: source offsets $00/$10/$20/$30 and
  destination offsets $00/$01/$20/$21 in every block. This alternative is a
  bounded probe setup, not a second verified game caller. Evidence and the
  reproducible driver are `work/hof-setup-probe-result.json` and
  `work/hof_setup_probe.js`. HoF/title sprites at $E000-$E7FF are runtime copies, zeroed during
  play; play sprites live in bank 1 — the play snapshot's sprite pointers
  at $47F8-$47FF read `00 00 00 00 49 6C 00 6C`, so pointer $49 → $5240 and
  pointer $6C → **$5B00** (bank 1 base $4000 + $6C×$40). Bank 2's pointers
  at $BBF8-$BBFF read `F0 F2 F5 F8 F4 F4 FA F9` → sprite slots $BC00,
  $BC80, $BD40, $BE00, $BD00, $BD00, $BE80, $BE40.
- Panel font $B000-$B7FF: the recorded title construction copies its first
  three pages, $B000-$B3FF, to $FC00-$FEFF (768/768 bytes verified). Within
  that copied range panel code c corresponds to title code c+$80; the
  demonstrated pair is panel $00 at $B000 and title $80 at $FC00. Exactly
  25 bytes from $B5C9 through $B7C2, outside those three copied pages,
  differ at the same addresses in the title and play snapshots' $B000-$B7FF
  copies, distributed across 15 complete glyphs.
  Direct reference
  searches on all 25 returned no writer; an indirect writer remains
  possible, so the writer is unknown. The exhaustive $F47F probe wrote 84
  panel bytes per input (21,504 writes over 256 inputs, zero mismatches):
  rows 21, 22 and 23, column 6, at $BB4E/$BB76/$BB9E, use 26 codes in +3
  steps ($B2…$FD, $B3…$FE and $B4…$FF respectively), not contiguous ranges.
  A VIC-fetch trace of `work/frame-play.json` places the first rows of those
  three destinations at output y=207, y=215 and y=223 (raster lines 223, 231
  and 239). D016=$13 is active there, giving X scroll 3 and source x=83 for
  column 6. The Graphics crop is therefore `reference/frame-play.png` at
  x=83, y=207, width=224, height=24; all 5,376 source pixels are present and
  copied without drawing the HTML row/column guides into the canvas.
- RAM under the I/O area ($D000-$DFFF) held the same power-on fill pattern in the snapshots compared for this run, and the reference searches performed found no game use. That negative result is bounded to those snapshots and searches, not a proof about every possible state.
- $C000-$CFFF is identical in all states; only $CE00-$CFFF is nonzero (repeating FF FF 00 00 00 00 FF FF stripes) — possible flash-effect charset, unresolved.
- Per-column runtime arrays live at $F400/$F600/$F800/$F880/$F980/$FA00 (excluded regions): written by $9E6C, $32C1, $2728, $28E8, $258D, $9520 and read by the column logic.

**Frame-renderer checks** (29 December 2026): `frame.py trim` reduced the
play capture to 3,931 bytes of RAM in 35 runs and the HoF capture to 2,989
bytes in 19 runs, with no character ROM in either page excerpt. The trimmed
play frame matches 104,328 of 104,448 emulator pixels; 120 differ. Its
capture records 229 RAM bytes changing during the frame, so this is not a
pixel-perfect play-frame claim. The trimmed HoF frame matches all 104,448
pixels, with zero differences. The page-safe excerpts are
`work/frame-play-page.json` and `work/frame-hof-page.json`; comparisons are
in `work/frame-*-page-compare.log`.

**Minisite mechanic and browser checks** (29 December 2026; final build after
the clean rebase to kit 0.0.423):
`test_mechanics.js` takes the ports from the HTML and passed 35,641
assertions. The score port matched `add_score_award` for every X, score and
counter boundaries and 500 deterministic random cases (the test returns
from the two sprite-pointer subroutines immediately, matching the page's
disclosed omission of those side effects). All 32 sprite-copy sequence
entries matched on both paths, covering all eight chunks and every partial
prefix. All 256 title-icon frame bytes matched on both destination paths:
512 cases and 2,304 writes, with the play snapshot's eight bytes at
`$88BD-$88C4` installed over the listing gap. All 256 panel inputs matched
the original display loop: 21,504 stores, zero mismatches. The title
transpose matched all 200 original writes and all 320 title-snapshot bytes;
the five page copies matched all 1,280 original writes in order and all
1,280 title-snapshot bytes. The frame excerpt hashes, trimmed byte counts,
pointers and colour-index comparison rule also passed.

`site-browser.js` passed seven groups in Google Chrome for Testing
160.0.8195.19 through Playwright Core 1.66.0: Overview, How it works,
Discoveries, Graphics, About, load failure and phone, with no console errors
in the normal pages. It verified
the recorded score transitions, all shape-collection counts, both HoF setups,
all seven real resume-image pairs, title construction, About's build identity
and credits, and every page at 390 px. A fresh context with `listing.json` aborted sets the
shared `load-failed` state, reports the panel-font load error and shows the
panel-code `load-late` fallback; the independently embedded play-shape
excerpts still render, as their evidence permits. The panel canvas matches the traced
VICE crop in all 5,376 pixels; both the high-resolution title reconstruction
and its recorded crop match `reference/title.png` at `x=32,y=97` in all 2,560
pixels. The pause PNGs differ by 0 pixels for joystick fire and 6,351 for
joystick left. Using `frame.py compare`'s majority RGB-to-colour-index mapping
and documented grey-dot/mid-line exclusions, the rebuilt play frame matches
104,328 of 104,448 pixels with 120 different; the HoF frame matches all
104,448 with zero different. An earlier raw-RGB browser comparison was
rejected because VICE and the site use different RGB palettes; it was not
evidence of a renderer error. After the clean rebase to kit 0.0.423,
`check_listing.py` matched all 850 listings and `test_kit.py --changed`
reported 64 passed, one skipped and zero failed across 65 affected tests; the
skip was Spectrum media because SkoolKit is not installed locally.

## The 2010 image's strings (byte-exact from play-round1.vsf)

- $84A7: `  DROPZONE  `, $84B4: `HALL OF 2010`, $84C1: ` SUPPLIED BY 2010   ` — $40 encodes a space, $00 terminates. These are the strings printed in this image (referenced from $84E7/$8507/$853D in routine $84D6, via `print_char` at $8588). The supplied image does not establish who added them or whether they differ from a clean original.
- `HALL OF FAME` sits at $3B2B (in the $39CC-$3C2E message/control data) with no direct reference found in the searched listing. The screen reads "HALL OF 2010" because $84B4 is the string printed by this image; a clean-original comparison is needed to attribute the change to the 2010 release.

## Routines and data paths

- Main loop $0858, dispatcher $0874 on game state $B8B6, frame wait $08BF on $B909; `disable_screen_irq_and_clear_colours` at $0EB4 and `silence_and_clear_runtime_state` at $0EE7; `install_vectors_and_init_sound` at $0E03 installs the vectors and initializes sound. State handlers: 0 init $08C7, 1 counters $092B, 2 timed sequence $09D6, 3 sequence $0B33, 4 hall-of-fame entry $0C0B (copies $B829-$B82C to the HoF tables $B995+ and asks $A9D2), 5 → $8FB4 via $A9CC.
- Raster IRQ: trampoline $12D6 through vector $A918, install $12DC (line 20, handler $1306), band handlers $1306/$13C4/$8BBB/$8AB0 chaining via $A918 + $D012, tails $166C/$1676; the central jump table has 72 three-byte JMP entries from $A91E through $A9F6, with padding at $A9E1-$A9E3 and a seven-byte zero tail at $A9F9-$A9FF.
- Title/HoF building: `copy_hof_charset` at $8393, $844A/$845D/$8483 (title charset), $84D6 (print crack banners), $8328/$836E (bar drawing/clearing via the $82F4 pointer table).
- Sprite/column machinery: $9AFC (horizontal sprite move with wrap), $9C44/$9C58 (sprite shape copies into $50C0/$5240), $A066 (tile row copies into the stratum charsets), $9E6C (counter-driven scenery byte clears), $2FAA/$9815 (random from SID oscillator 3), $16E1 (counter pair), column-state routines $2728/$28E8/$258D/$9520/$32C1.

## Sprite and panel probes (29 December 2026)

- The sprite-copy loops write **seven single bytes at stride 3**, not 7×3
  blocks. On the `$B822`-nonzero path, `$9C42` reads seven bytes through
  `($4A),Y` and stores them at `$50C6`-`$50D8` in `$50C0+X`, X=`$06`,
  `$09`,…,`$18`. On the zero path, `$9C56` stores at `$5248`-`$525A` in
  `$5240+X`, X=`$08`, `$0B`,…,`$1A` (approved range-05 comments in
  `work/reports/audit-20261228/range05/approved-fixes.json`).
- `sprite_x_two_pixel_units` at `$B807` holds eight software X positions
  in two-pixel units. Initial values are `00 18 30 48 60 78 90 A8`; both
  IRQ sequences produced hardware lows `00 30 60 90 C0 F0 20 50` and final
  `$B914=$C0`. `$9B14`-`$9B19` also writes `$FF` as an out-of-range
  sentinel, not a coordinate. `shared_b914` has time-separated roles:
  sprite-X MSB accumulation at `$1391`-`$13B2` and `$86EE`-`$870E` (both
  written to `$D010`), title raster/delay/temporary values at
  `$8BC0`-`$8CA5`, a bar temporary at `$8D12`-`$8D20`, and a sprite-bitmap
  OR mask at `$92AF`-`$92F4`.
- In VIC bank 2, sprite pointer `$F0` at `$BBF8` selects slot `$BC00`
  (`$8000 + $F0×$40`). Probes observed `$BC04=00`, `$BC10=00`,
  `$BC07=40`, `$BC0D=40` and `$BC0A=60`; the clear loop made 18 zero writes
  from `$BC37` down to `$BC04` in steps of 3. A direct-operand scan found
  six writes and no direct CPU reads in `$BC00`-`$BC3F`; indirect reads are
  not excluded, and the VIC fetches the shape.
- The bar-stream probe (`work/range06-probe-result.json`) observed streams
  stepping by 4. Its HoF call made 40 stores in two passes and propagated
  carry: with X=Y=`$F0`, pass two began at X=`$10`, Y=`$11`, carry=1 and
  the call ended at X=Y=`$31`. The whole `$828B` caller's 31-call/1,240-store
  result is recorded under **Video memory map** above.
- The 120-second varied-input decode trace (`work/range09-probe-result.json`)
  recorded 65 reader calls and no unexpected stops: `$1A4B` 17 hits, `$1D76`
  48, and `$1AFB` 0 in that session (its static reader instruction still
  exists). Observed indices were `$1C`-`$E7`, effective addresses
  `$A6DC`-`$A7A7`; this is a lower bound on use, not proof that all 256
  entries are read. Score and sequence control breakpoints fired 20 and 4
  times respectively; score changed `[0,0,0,0]` → `[0,0,2,96]`, lives
  `[2,3]` → `[1,3]`, and men `15` → `1`.

## Startup relocation and copied stretches (verified 28–29 December 2026)

- A CPU trace from the hand-over at `$0815` to `$039A` recorded 4,096
  writes covering every byte of `$5000`-`$5FFF`, from writers `$036B` and
  `$038A`. At the trace's exit that page matches the title and HoF
  snapshots exactly and the play snapshot except `$54B9`/`$54FB`, which
  are written later at `$9A9D`/`$9AA0` (`work/reloc-trace-result.json`).
- The same final-state comparisons reproduce the title source
  `$4280`-`$437F` (256/256 bytes), title-font copy `$42C1`-`$42FF`
  (63/63), alphabet `$4300`-`$43FF` (256/256), sound copies
  `$3E6B`-`$3E92` (40/40) and `$3ED7`-`$3EF7` (33/33), and all 611 message
  bytes `$39CC`-`$3C2E` in the play snapshot. The title and HoF comparisons
  also match the listed title, alphabet and sound ranges exactly. These
  are comparisons of the resulting memory, not additional writes to each
  range.
- The copied data typed in the play listing includes:
  - Sound-data copies `$3D3B`-`$3D64` ← `$3CBC`-`$3CE5`,
    `$3E6B`-`$3E92` ← `$3DC4`-`$3DEB`, `$3ED7`-`$3EF7` ← `$3E30`-`$3E50`
    and `$3F3B`-`$3F88` ← `$3E94`-`$3EE1`. `$42C1`-`$42FF` ←
    `$41E8`-`$4226` is **title-font data**, not sound data.
  - A 56-byte sprite-graphic stream `$9CC4`-`$9CFB` ← `$8C32`-`$8C69`:
    eight seven-byte chunks, addressed by the pointer table at
    `$9C84`/`$9C85` and read seven bytes per chunk by the copy loops.
  - Decode-table areas `$A700`-`$A731` ← `$9655`-`$9686`,
    `$A756`-`$A786` ← `$9641`-`$9671` and `$A78A`-`$A7BA` ←
    `$96C4`-`$96F4`. In the 120-second varied-input VICE trace, reads were
    observed at `$A72B`/`$A72C`/`$A72F`/`$A730`/`$A731`, at `$A77B`, and
    at `$A7A7` respectively; the other per-byte uses are unknown. The
    separate `$A732`-`$A755` area had 45 observed reads at `$A734`,
    `$A736`, `$A738`, `$A739`, `$A73B` and `$A74B`. `$A787`-`$A789` had no
    observed read and remains unknown.
  - Copied data `$A7F0`-`$A890` ← `$9714`-`$97B4` (161 bytes) and
    `$A899`-`$A909` ← `$97BD`-`$982D` (113 bytes); no reader or graphics
    consumer has been established, so their use is unknown. `$AA40`-`$AAC6`
    ← `$994E`-`$99D4` is data in the area read by the title-charset
    transpose at `$845D`.
  - Bank-2 sprite shapes `$BC50`-`$BC7F` ← `$A503`, `$BC8A`-`$BCBF` ←
    `$A539` and `$BCCB`-`$BCFF` ← `$A575` (sprite slots
    `$BC40`/`$BC80`/`$BCC0`; slot `$BC80` is pointed to by sprite 1 in
    play).
- In play the old source addresses hold relocated code instead (for
  example, play `$9655` is column-update code and play `$A503` is the
  SID-oscillator random routine).
- A separate hand-over-loop copy uses `LDA $A6A2,X` / `STA $0333,X` with
  X=`$9C` down to `$01`, therefore copying **`$A6A3`-`$A73E` to
  `$0334`-`$03CF`** (156 bytes). VICE reached `$A6A0`, fired the loop 156
  times and matched all 156 destination bytes. The destination was not
  executed in the traced play; which state runs it remains open.

## Zero-page variable map

- `$40` is the frame counter, incremented at `$0C83`, `$8667`, `$869A`,
  `$8AB5` and `$907D`. `wait_frames` and `wait_frames_b` wait for it to
  change; periodic low-bit tests include `$1824`, `$23CD`, `$375D`, `$2896`
  and `$92BE`.
- `$41/$42` are shared work bytes, often a pointer pair but also end-page,
  destination, sound-index and scalar values. `$43/$44` are shared
  column/sound indexes, with `$44` also used as a derived 0/1 flag.
  `$45-$47` are shared counters and arithmetic selectors rather than
  single-purpose copy-loop variables.
- `$48` is loaded from `$F880,Y` at `$1F29` and stored at `$1F2C`. Its local
  read-backs use SEC/SBC, direct STA and CLC/ADC paths. The zero-page
  save/restore loop also reads it at `$0DBE` and restores it at `$0DE4`
  with Y=`$06`, indexed from `$42`.
- `$49` is moved from `$B893`, zero-tested in column and startup paths and
  counted down in the startup wait loop. `$4A/$4B`, `$4C/$4D` and `$4E/$4F`
  are shared pointer pairs used for indirect reads as well as writes by
  the clear, bar, column, sound and sprite routines.
- `$51` is a column flag; `$52` is a loop limit shared by column and HoF
  loops; `$53` is an index shared by column, title-string and HoF-sorting
  paths. `$54` is a clear/value byte saved at `$0DCA` and restored at
  `$0DF4`. `$57-$5A` hold arithmetic, walking-pointer and change-latch
  state.
- The save routine at `$0DB6` copies 20 bytes from `$41-$54` to
  `$B97C-$B98F` in ten two-byte iterations; the restore routine at `$0DDF`
  reverses that copy. It also saves/restores related state, but the restore
  routine does not restore `$53` from `$B8DA`.
- Page 2/3 buffers: `$02FE` limit array (written with `buffer_0329` at
  `$1257`, rewritten by `advance_limit_counter` at `$1296-$12A6`);
  `$0300-$03FF` column buffer (cleared at `$0F8F`, five bytes written by
  `read_column_arrays_c` at `$1FE0-$1FF4`, read at `$11A6/$2836`).

## IRQ vector words (batch 57)

- $A918/$A919 = the raster-IRQ chain vector ($1306 = irq_band_top when installed by $12DC); the trampoline at $12D6 does JMP ($A918) and each band handler rewrites it. $A91A is padding.
- $A91B/$A91C = a second chain vector, word $0C61, written by install_vectors_and_init_sound ($0E1E-$0E25: #$0C→$A91C, #$61→$A91B) and jumped through by JMP ($A91B) at $12D9. $A91D is padding before the jump table at $A91E.
- Both vector words sit in what was a bogus Code block ($A910-$A926) that decoded them as ASL/ADC instructions; batch 57 retyped $A910-$A91D as data. Likewise the bogus Code block at $0000-$000D (the 6510 port registers and loader bytes) was retyped to undefined, and $0000-$003F is excluded in game.json as hardware + loader workspace (no instruction names $02-$3F; the only symbols there are misdecode artifacts at $0C and $13).

## The listing's error rate

Sample, seed 20261228 (28 Dec 2026): 60 comments drawn at random from the listing's 646 by `sample.py draw`; checked by a read-only checker subagent (Mistral 5 Flash (Preview), the same model as the run — no second provider was available) that wrote none of them, working from `work/reports/sample-20261228/sample.json`. Verdicts in `work/reports/sample-20261228/verdicts.json`: 25 right, 0 wrong, 19 wrong-detail, 10 doubtful, 6 unverifiable. Every wrong/wrong-detail/doubtful verdict was read against the code by the run: 26 of the 29 findings held, 3 were false alarms (the $0240 routine citation, the $0828 operand byte — play holds $F5 as claimed — and the $12D5 NMI design claim). **26 of 60 comments wrong (43.3 %, 95 % Wilson interval 31.6-55.9 %)** — far over the mark (2 in 60); the checker may also have missed errors. At least 26 of the listing's 646 comments were wrong (4.0 % floor). Composition: most held findings were incomplete byte-lists and stale "being identified" open questions left from the early sweep batches (e.g. 9-byte records listing 10 bytes, tables listing a prefix of their span); the real factual errors were the colour-RAM row arithmetic at $3751 (row 20 columns 0-6, not row 0 columns 32-38), six-vs-seven pattern repeats at $3D3B, off-by-one pointer-table starts at $4013/$4033, panel code $6A listed in the wrong font half at $B400, a misidentified reader at $29E3 ($2A3D is a store), the $9AFC caller claim ($A963 enters at $9B14), and the $A066 gate description. All 26 were corrected in annotation batch 59 together with same-belief comments (the other three 9-byte records, four stale "span reaches" claims, and the unresolved open questions at $0091/$36B6/$4002/$4E38/$9134/$9185); the match/mismatch attribution in the $0820 header comment was also corrected. **A full audit of every comment is recommended** — about 90 early comments still carry "being identified" open questions that this run did not resolve. Recorded in game.json's `accuracy` ledger.

Audit, 29 December 2026: fresh read-only checkers checked all **647
original comments** in ranges 01–10, and the lead adjudicated every
finding against the code and the saved probes. The audit approved **394
comment fixes**, renamed **201 labels**, and added labels at `$9CC4` and
`$A732`. The apply pass made 602 base calls, eight dependent comment
updates and three structural calls. Four dependent updates replaced
approved text and four were new, so **398 unique comment addresses**
changed; the exported listing now has **649 comments**, 2,104 symbols and
12,095 records. Coverage was remeasured at **43,466/43,466 bytes (100.0%;
code 21,147/21,147, data 22,319/22,319, bare 0)**. This audit is not a new
random sample. The first post-audit sample used seed `20261229`; later
measurements are recorded below.

Sample, seed `20261229` (29 December 2026): 60 comments drawn from the
current **649-comment** population by `sample.py draw`, before any of those
comments was changed. A fresh read-only checker wrote none of the material
and returned 50 `right`, 8 `wrong-detail`, 1 `wrong` and 1 `unverifiable`
verdicts. Its session did not name a model ID, so the checker model is
recorded as **unknown**, not inferred. The lead read every negative finding
against the instructions and reference searches; all nine wrong/wrong-detail
findings held. **9 of 60 comments were wrong (15.0%, 95% Wilson interval
8.1–26.1%)**, over the mark of 2 in 60; the checker may also have missed
errors. The wrong addresses were `$1685`, `$1810`, `$2B06`, `$30E0`,
`$3709`, `$4002`, `$56A7`, `$82F9` and `$94A2`. All nine were corrected,
together with same-belief comments: 35 comment updates and 12 label renames
were applied in 47 calls, including the sliding bar-pointer window,
caller-derived scratch accesses, sprite-structure sources and column-write
data. The separate unverifiable claim about who added the banner was
qualified in `$84A7`/`$84B4`/`$84C1` and dependent prose, but is not counted
as wrong. Coverage remained 43,466/43,466 bytes after export. That
over-mark result led to the round-two audit and the seed-`20261230` sample
below.

Round-two audit, 29 December 2026: fresh read-only checkers checked all
**649 comments** in ranges 01–10, and the lead adjudicated every finding.
The audit approved 120 findings. Cross-range preflight resolved ten stale
label references before one apply of **193/193 calls**: 63 label calls and
130 comment calls, including ten dependent comments. The result was 63
label changes and 109 unique comment-text changes; nine automatic symbols
became user symbols when named. Live comparison found every expected label
and comment and no block changes. Export/rebuild produced listing SHA-256
`2f0cc8d405d1ac16331bd03161e10ab96f4d948c73606bdbac4ee2474e0b654c`, with
coverage still 43,466/43,466 and bare 0.

Sample, seed `20261230` (29 December 2026): `sample.py draw` selected 60 of
the 649 comments from that exported listing before any drawn text changed,
and the draw went to a fresh independent checker, `sample20261230a`. It
returned 57 `right`, 2 `wrong-detail`, 0 `wrong`, 0 `doubtful` and 1
`unverifiable`; its session model was **unknown**. The lead validated all
60 exact texts and held both negative findings. **2 of 60 comments were
wrong (3.3%, 95% Wilson interval
0.9–11.4%)**, within the mark of 2 in 60; this is an estimate, and the
checker may have missed errors. The wrong addresses were `$0048` and
`$817F`. The checker’s `$0048` evidence cited the wrong restore instruction;
lead review established `$0DE4`, not `$0DEA`. Right verdicts at `$9CC4` and
`$AB80` were independently spot-checked against the snapshots and HoF probe.

Both wrong comments were corrected, and the unverifiable ADM attribution at
`$0831` was reworded without counting it as wrong. Wikipedia’s Archer
Maclean article corroborates Archer Donald Maclean and the ADM initials;
who entered the defaults remains unknown. The post-sample apply made 3/3
comment calls. Export/rebuild produced final listing SHA-256
`121df29fae78c9742cbfc67f25e9b6d97cf0ddfc9d4c1c55c9deeb973d796b78`, with
coverage still 43,466/43,466 and bare 0. This sample followed a full audit
and is within the mark; no over-mark redraw was required.

## Live tests run (60-verify, 28 Dec 2026)

- Earlier steps (recorded in features.md): fire starts play from the title; 30-frame joystick tests (up/down/left/right, gravity); 6-frame fire test (laser bolt pixels); SPACE flash; cloak activation and CLOAK bar drain; F1 pause (two screenshots 1 s apart identical); MEN: OUT counter 8 → 6 over 12 s idle.
- References searches run with `kit/cpu/opcodes.py --refs` (every opcode and index, wrapping included): $0091 is reachable only through wrapping/indexed accesses ($97D0 LDY $FF94,X with X=$FD; $0DB8 LDA $41,Y with Y=$50), never named directly; $4E38 is written at $2A56 (STA $4E38,Y, five rows from table_2a0f,X).

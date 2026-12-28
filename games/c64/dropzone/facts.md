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

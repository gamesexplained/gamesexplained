# Wizball — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 24 September 2026: the run to Silver

**Tools.** The container had no emulator. The kit's `get-vice` stopped at
a 403 from `api.github.com`, and `kit/c64/INSTALL.md` said the last Linux
run "could not reach GitHub's release downloads", so the first plan was a
source build. Probing each host showed otherwise: the session's proxy
refuses the GitHub API, web pages and `codeload` for any repository not
attached to the session, but the release asset URL itself
(`github.com/<owner>/<repo>/releases/download/<tag>/<file>`) redirects to
`release-assets.githubusercontent.com` and downloads. So the v3.13.1 Linux
GUI zip was fetched directly. It is built for `/usr/local` and did not
find its ROMs from `tools/vice-mcp`; a link from `tools/vice-home/data/vice`
(inside the XDG data path the launcher already sets) to the unpacked
`share/vice` fixed that, with 14 runtime libraries from apt. It passed 56
of 56 checks once, 55 and 53 the other two times; the source build of the
same tag then did no better (53, 54, 54, 56), the failures being the two
determinism checks from a running-saved snapshot and once
`step-instruction`, and more of them while a compile loaded the host. The
source build was kept, as the contributor had asked for a fallback if the
release failed checks.

**Which crack.** The c64.com disk carries three one-file cracks. Remember's
turned out to be from the tape and differs across `$6000`-`$BFFF`, with
three bug fixes it announces; Yeti's and Impact's, compared in memory at
the same title screen, differ only in bytes the game itself changes and in
memory it has not written yet. That comparison was cheap (two snapshots and
a byte diff) and is the best evidence available that the analysed code is
the original. Remember's version still paid for itself: its intro text
names the bugs it fixed, and its document reader holds the manual, typed
in, which matched c64.com's transcription.

**The analysed image.** The first snapshot was taken in play, as the
orient skill says. Tracing the entry showed that the initialisation runs
from `$EC00`, which in play is screen memory, so the play snapshot does
not contain it. A snapshot stopped at `$6389`, the depacker's jump into the
game, became the image for the disassembler: code is identical there and
in play, and it holds the initialisation and the loaded title character
set that play overwrites.

**Finding code.** A flow trace from the entry, the initialisation and the
two interrupt handlers found 17.9 KB of code. The raster interrupt calls
its band routines through a `JSR` whose operand it rewrites from a display
list, so none of them were reached: parsing the five lists installed
through `$7CB4`, and three more chosen from a table at `$B86E`, added
4.5 KB. The music driver dispatches its command bytes through
`JMP ($46xx)` with a rewritten operand; its three tables gave another
1 KB. Six self-modified `JSR`/`JMP` instructions carry `$0000` as a
placeholder operand, and the tracer followed them into zero page, which
had to be set back to undefined.

**Text.** The first sweep decoded the image as screen codes, because the
title screen's text is screen codes, and found only text already on the
screen. Searching for the letter differences of known words ("wiztips",
"chemical"), which finds a word under any constant offset, showed at once
that the stored text is plain PETSCII, converted with `AND #$3F` when
printed; a second sweep in PETSCII then found every string.

**Coverage.** Nine agents annotated the image in parallel, one address
range each, with a written brief of the facts checked so far; the lead
took low RAM. The brief had one wrong guess in it (that a routine copied
the cauldrons; it builds the landscape's spare screens), and the agent
that met it said so rather than following it: a brief should mark its
guesses as guesses. The agents disagreed about `$85`. One searched every
documented instruction for a read of it and reported that nothing reads
it; three others found the reads in undocumented opcodes (`LAX`, `DCP`,
and an `INC` whose indexed address wraps past `$FFFF`) that the
disassembler shows as data bytes. The absence was a fact about the
decoder, not the game. One agent's key-code formula had row and column
swapped, which the next agent's check against the platform reference's
matrix caught. The music driver's zero page and the few runs nothing
refers to (a depacker's tail in the bullet table, a frame list, a sound
record the table skips) were described last; 100 % came at about 56,000
bytes, with the run-time screens and glyphs excluded in `game.json`.

**Verification.** The emulator settled most claims in minutes each. Two
went wrong first. Poking the level number on the get-ready screen changed
the glyphs but not the map, because the view had already been built:
the level 5 test then went through the game's own continue keys, with only
their limit poked, and the start position is random per turn, so a second
start was needed to land near the stray tile. And the Wiz-lab hang looked
reachable until the lab screen showed that blazers, like the other
weapons, turn to the used-up icon once taken; the hang is real code, run
live from a poked list, but no player can fill the list without two
sprays. Remember's third "bug" turned out to be the game's own rule for
icons (show what the next take gives), which Remember's crack changed.

**The RAM under the I/O area.** Building the page's alien gallery showed
that the police ship's and the pearl's frames live at `$D000`-`$DFFF`,
the RAM under the I/O area, which the video chip reads in bank 3. The
coverage ledger excludes that range by default as I/O, so the first
100 % had left out 4 KB of the game's own sprite shapes. The range went
back into the count through `coverage.include`, typed as data, with the
auto symbols of the code's I/O accesses removed from it and each group of
blocks described: 100 % of 60,134 bytes.

## 29 September 2026: Martin Galway's music source

The contributor pointed at github.com/MartinGalway/C64_music and asked
whether it held an unreleased tune. `wizball.asm` lists ten tunes where
the game has nine. The check that settled it was assembling the source,
not reading it: a small assembler for the Ocean syntax, then the output
compared with the music data the page already carried. The first pass
put the tune table 12 bytes late; part of that was the assembler
(`LDA ^label` is an immediate high byte, not a zero-page load), and the
rest is the driver code, which is not the game's revision byte for byte.
Placing the tune table at `$5525` and dropping tune K left no difference
in 3,846 bytes. The game image was not in this container, so the driver
code itself could not be compared. Tune K was added to the page's player
from the assembled bytes, with the port unchanged.

## Follow-up: the Graphics tab (4 November 2026)

A Graphics tab now shows every sprite: the Wizball, the catelite, every
alien of the landscapes and the bonus stage, a shot alien, the icon bar,
the panel, the tubes and the Wiz-lab, the title and game over, and the
few shapes in the bank that nothing shows. Each picture is chosen, coloured
and placed by the game's own routines run on the kit's 6502 over the
listing's memory a frame at a time: `read_spin_control` and
`update_wizball` for the ball, `start_alien` (or `create_alien` for the
bonus stage) and `animate_alien` for the aliens, `update_alien` with the
hit flag set for a shot one, `flash_lit_icon`, `update_cauldrons`,
`arrive_from_tube`'s two tube routines, `run_lab_wiz`, `run_lab_cat`,
and the title's and game over's drawing code. The tube routines wait for
raster line 266, so the page's model of the video chip gives the raster
line from the processor's cycle count.

The old alien cards on How it works drew a type with an eased picture
list (mode 1) as one fixed frame. Run through `animate_alien`, those
types squash and wobble back to the middle of their list after each
bounce. The cards are gone; How it works keeps a table of each type's
points, movement and shots, and links to the tab.

Four comments were wrong and are corrected in `symbols.json`:
`tbl_alien_fade` (`$B875`) was called a dying alien's colours, and is
the fade-in of bonus aliens 12-15; `sprites_60_63` (`$CF00`) said no
code shows those shapes, and they are the arrow craft and the eyed
diamond; `sprite_pipe_left` (`$CE80`) named the pipe blue, white and red,
and it is cyan with the landscape's dark grey and light green; and the
lab timer at `$B17A` said the cat walks in phase 2, which is Wiz.
Shapes `$4A`, `$4B`, `$63`, `$64` and `$7F` are in no record, list or
routine found, and bonus type 10, which shares type 9's record, is never
asked for by the bonus stage's script.

## 19 December 2026: the Overview

The first page moved to `how-it-works.html`, and a new Overview took
`index.html`: the game, the code against what the manual, the makers and
the reviews said, Sensible Software and Martin Galway, the making, the
reception and other people's work. The old page had no "The game"
section, so that section was written new from the manual and the
reference screenshots. Sources are listed in `facts.md`, "Overview
sources". The archive.org items for these Zzap!64 scans have no
`_page_numbers.json`; the leaf of a page was found from the `_djvu.xml`
(one `<OBJECT>` per leaf), and in every issue used here leaf n is page
n + 1. web.archive.org refused connections, so the archived Martin
Galway interview that Wikipedia cites was not read, and Retro Gamer 31's
making-of was not found online.

## 28 December 2026: the Sound tab

The music section moved from `how-it-works.html` to a `sound.html` of its
own, with its text, player and tune data unchanged. Links to `#sound` on
the default page and on How it works both go straight to it.

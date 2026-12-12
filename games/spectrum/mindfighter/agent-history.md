# Mindfighter — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026: the run to Platinum (claude-opus-5-5)

**The tape.** The TOSEC original, one tape for the 48K and the 128K
(`orientation.md`). ZEsarUX booted both machines to the first prompt, and
snapshots at `$89F0`, the engine's first instruction, became the start of
every later test. The tape is the engine (11,292 bytes at `$607C`) and
four story databases loaded at `$9600`, plus a `.B` file of extra
pictures per part for the 128K's RAM bank 1. So the game was split into
five parts (`parts/engine`, `parts/part-1` to `part-4`): the engine's
listing from its own block, each story part's from its `.A` file over
the engine.

**The engine.** The players' guide names Tim Gilberts, Graeme Yeandle and
Hugh Hamer-Powell as the authors of SWAN, and the save header's
`TGSWANV1.0` matched. The story is data: twelve tables named in the
header at `$9609`, processes of entries matched by verb and noun, and
about 125 condacts. Python in `work/py` (`db.py`, `dbitems.py`,
`engine_ann.py`, `mkctl.py`) decodes the databases into SkoolKit control
files; every byte of the parts is a table, a text, an entry list or a
picture, so the parts' coverage came from the decoder, not from tracing.

**Wrong turns.**
- The first draft of How it works had the counts of objects, places and
  messages shifted by one header byte, and the prompt wrong. Each number
  on the pages was then checked against the header bytes and the
  listings, and `test_pages.js` runs the engine's own routines over the
  listings for the text, the wrap, the pictures, the exits, the words, the
  parser and the processes.
- `START_TAPE` (`$7E37`) looked unreferenced. Its first byte, `$AC`, is
  also the save header's last byte, so nothing was unused; the finding
  became the shared byte on Discoveries.
- How it works first had a section on the book question's protection.
  The kit says a protection's workings are not a discovery; the section
  went, and what it lets through (WHY ME, the three unreadable lines)
  went to Discoveries.
- Full-page screenshots came out blank below the first screen: the site
  uses `content-visibility`, so a shot must scroll each section into view.

**The port.** The engine was written again in JavaScript
(`port/src/g-*.js`, about 140 routines, every condact), with the 70 ROM
routines it calls (`rom.js`) and 212 ROM bytes (`rom-excerpt.json`). The
lockstep (`port/test/lockstep.js`, over `kit/spectrum/lockstep.js`)
compares all memory at each main-loop checkpoint against the game's own
code on the kit's Spectrum, through scripts of typed lines: random
sentences from each part's words, the tape (loading every part, saving
and loading positions), the printer, the icons, on both machines. The
typist (`port/test/machine.js`) answers "More..." and "press a key" with
SPACE and presses BREAK where the ROM waits for a tape file or a
printer. The pace comes from a profile of the game's code
(`port/cost.json`, `port/scripts/profile.js`).

**The pages and the reader review.** The reader found that the leads
list had missed what the game does with nobody typing: the prompt is
timed (flag 48, 64 frames a unit), "Time passed." is a turn, and in that
turn Robin can walk off by himself. Idle runs on the game's own code
(`port/test/idle.js`) measured the waits (200 units, then 20 fewer each
time, to 20) and showed Robin climbing down the mound and back. The
typist cannot see the timed wait's loop at `$8144-$815C`, so a typed line
at a timed prompt can arrive only after the time has run out once; the
idle tests type nothing for that reason. The reader also asked whether a
ten-letter save could crash the game, as the port's own comments said:
from the icons, a save as FRED, then SAVE TAPE as ABCDEFGHIJ, brought the
icons back with no line under them, and the exit icon ran the flags at
`$8C93` as code and reset the Spectrum to its copyright screen, on the
48K and the 128K (game's code, after the port's crash stop). Reading the
processes for the timer turned up PLUGH in part 1, which adds 20 to
Robin's health (flag 175); three PLUGHs took it from 50 to 110 on the
game's own code.

**Comments found wrong outside the sample's draw.** The colours at
`$8BD2` and `PIC_COLOURS` `$85D7` (which table is the frame's, the
icons' and the picture's), `A_PART` `$7487` (it goes on with the turn,
it does not start a new game), `ICON_PICTURES` `$6694` (three bytes to a
line, the top line first, not character by character) and `A_END`
`$7A4F` (system message 13 is "Another game?" in every part) were
corrected with the five the sample found.

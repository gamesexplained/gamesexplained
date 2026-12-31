# Auto Zone analysis

The input was one packed program. I used the PAL 16 KB configuration
and stopped after the jump on the stack page. A second hard boot matched
the first at entry, so I used that snapshot for the listing and a
separate driving snapshot to identify the changing bytes. The register
census found 99 instructions naming 16 chip registers. The string
search found the BASIC call but missed the byline. Drawing the
characters in code order made it possible to read the messages.

The two outside descriptions that mentioned two speeds made the
intermediate speed worth isolating. Letting go after the first change
held it indefinitely on the test stretch. Counting the same columns
at all three speeds exposed the difference between distance and score.
I measured the last jump twice, once with the stick neutral and once
with left, from the same saved state. Then I stepped the driving code
one pass at a time to check the page's shorter demonstration.

The emulator and the disassembler used separate ports from the other
local sessions. A long batch of annotations timed out. I read the live
labels and comments back, left the applied changes alone and sent the
remaining edits in groups of 24. Reading the result against the intended
list found every edit. The first coverage report left gaps at the
immediate operands that change and the addresses one byte before
tables. Labelling those brought coverage to 100%.

A separate gpt-6.3-astra checker reviewed the first random draw. All
four findings held against the bytes. I searched for related statements,
corrected the four comments in the disassembler and exported again.
The independent course checks included all 29 section designs.

The first reconstruction of the frame at the gap mixed the scroll
positions from a paused state with the picture that the screenshot
command drew after that stop. Reading the four sets of registers as
the beam passed each band, including the changed water patterns and
score, gave a match across the full display.

The added source check found a discrepancy within the Hungarian
guide. The prose counts fifteen courses. The selector takes sixteen
values and changes two displays in this build. I added that to the
feature list and the comparison on Discoveries.

## Reader review

A separate gpt-6.3-astra reader used the five authored pages at 1340
and 390 pixels. I checked its report against the instructions for
the jump, zone digits, sound and map reads.

- Each selection left its border in the gaps between character cells.
  Graphics clears the sheet before drawing the new outline.
- The buggy stays at the top through two 56-pass intervals. The
  demonstration distinguishes the turn on pass 224 from the first
  downward step on pass 280.
- The prize picker opens at 0010, the amount that holding fire takes.
- Discoveries gives the stop before $1BB5 and a clean start for the
  second example. It names $034E as the value read at $1B41.
- Levels gives each zone its own base address. The second is $2B80.
- I checked the neighbours of the two blank sections the reader found.
  A third immediately follows. The map now jumps between the single
  blank at 8 and three together at 61–63.
- Discoveries explains the wiring behind the keyboard columns and
  states when the keys share the joystick bits.

I added the three speeds, separate clocks, direction of travel, roof
exception and two sources of noise to the leads. How it works connects
Title to the road preview. The addresses erased in the title sequence
remain in facts.md because they fall outside the picture. Escape closed
the shared contents menu on the phone. I left the shared menu as it was.
The tier on the review build was temporary.

## Reproducing the page checks

Run `node games/c16/auto-zone/test_zone.js` from the repository root.
After building the site, run
`node games/c16/auto-zone/zone-browser.js _site --chromium <path>`
with the browser client described in kit/INSTALL.md.

## 29 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.

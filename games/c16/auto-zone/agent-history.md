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

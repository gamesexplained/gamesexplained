# Dino Eggs — kit feedback

## Skill text that changed what I did

- `50-coverage`: "Resolve every pointer table before excluding a region.": three high bytes that looked like the end of a routine turned out to be `leg_pages`, whose entries point into the program, and so Dino Mom's skin was found to be machine code.
- `60-verify`: "When you measure with breakpoints, put one on a routine you know runs": a first test of the crushed snake scored nothing because the staged snake was in a state that boulders pass by; the control, a snake in its crawling state, scored its point.
- `70-minisite`: "Sweep the whole input space, not a few plausible values.": every distance from 0 to 24 was tried for the jump over a hatchling, which gave the window the page states.

## What was changed in the kit

Nothing.

## Candidates

**A table of ten rows read one row out.** Two mask tables of ten bytes, one
for each level, stand side by side (`flower_chance`, `flower_hidden`). The
comment on the second was written from the hex dump and gave every value
to the level before it; the first table's odd last value was taken for the
start of the second. Both comments read as right, and coverage counted
them. The sample's checker caught it by indexing the bytes. The skill
could say: when a comment gives a table's values by row, print the rows
with their index from the address the code indexes, and write from that
print.

**A pointer whose value is in the middle of an instruction stream.** The
disassembler walked past an unconditional `BNE` and decoded the table after
it as seven `ASL $0C0D`. A run of one instruction repeated is a table.

## Maintainer asks

None.

## What cost the most time

The steps were not timed. Staging the live tests took the most attempts:
the first snapshots of each level were saved while Tim was still arriving
by warp, when the game ignores the controls, and three tests gave false
negatives until they started from a settled state.

## Host and tools

Ubuntu 24.04.5 on x86_64, in a cloud container with no display. The v4.0.0
Linux GUI release of vice-mcp passed 57 of 57 emulator checks, with its
missing libraries unpacked into `tools/vice-libs`. regenerator2000 was
0.9.20. A stopping checkpoint armed before `vice_autostart` was not hit;
armed two seconds after it, it was.

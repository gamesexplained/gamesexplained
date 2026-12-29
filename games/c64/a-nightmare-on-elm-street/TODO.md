# A Nightmare on Elm Street — TODO

Tier: Silver, copy `agent-draft`. Coverage is 100 % in all three parts.

## For Gold

- A human pass over every tab, section by section (`kit/START.md`).

## Recommended

- Audit every comment of the three listings. The sample (seed 1611) found
  8 of 60 wrong, 13.3 % (95 % interval 6.9 % to 24.2 %); all 8 were
  fixed, but the rate says more remain.
- Play to level 10 and see whether its clock reaches 12 before the player
  reaches Freddy, and record the final fight live.
- Find which of the people the instruction guide credits worked on the
  Commodore 64 version: the guide is one booklet for the C64 and the PC.
- Try CTRL and S live: the guide gives it for sound, and the page says it
  types the same code as HOME (`$13`), which the house reads; not run in
  the emulator.
- Find a contemporary review of the Commodore 64 version.
- A Play tab: the street walk with Freddy chasing is small enough to port
  first.
- Draw level 10's death pictures (`DEAT1`) on the Graphics tab: the file
  is loaded only on level 10, and no snapshot holds it; it needs the image.
- Read the frame lists at `$AFAA` of the art files other than `ART1.ICN`
  (the end of each `ARTn.ICN`, past the bytes the Maps tab carries): the
  Maps and Graphics tabs draw the rewritten floor cells of groups 0, 1 and
  3 with level 2's lists on every level.
- Measure how many passes of the house's main loop run in a second, live:
  the Graphics tab steps its walking, monsters and floors at 25 a second.
- Name sound effects 15 to 19, 25 to 27, 30 and 31 from the level scripts
  (`SCn.DAT`, operation `$FF`), which the Source tab does not hold.

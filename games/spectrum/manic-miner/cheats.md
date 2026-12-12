# Manic Miner — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Infinite lives | `POKE 35136,0`: the `DEC (HL)` at `$8940` in `MANDEAD` that takes a life becomes `NOP` | live: three deaths in Central Cavern left `NOMEN` at 2 |
| Start in any cavern | `POKE 33799,n` (`SHEET`, `$8407`, 0-19) after `START` has cleared it, for example with a breakpoint at `$8684` | live (used to take every cavern's screenshot) |
| Lives in reserve | `POKE 33879,n` (`NOMEN`, `$8457`) after `START` | live (read and written during the live tests) |
| The game's own cheat | type 6031769 in play; then hold 6 with 1 to 5 (1, 2, 4, 8, 16 added) to jump to that cavern | live |

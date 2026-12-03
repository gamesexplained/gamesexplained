# Pitfall II — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Pitfall II", https://www.c64-wiki.com/wiki/Pitfall_II, read
  3 December 2026: credits (Tim Shotter and David Crane; music Tim
  Shotter), keys, scoring, the map of the caverns, screenshots (saved as
  `reference/web-c64wiki-*`).
- The English manual of the Spectrum release, which shares its game text
  with the C64's ("Pitfall II - Lost Caverns", Activision),
  https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0003741/PitfallII-LostCaverns(EN).pdf,
  read 3 December 2026: the task, the scoring, the penalties, the
  balloon, David Crane's tips.
- The Spanish manual of the Spectrum and Commodore release (MCM Software),
  https://www.worldofspectrum.org//pub/sinclair/games-info/p/PitfallII-LostCaverns(MCMSoftwareS.A.).pdf,
  read 3 December 2026: the C64's joystick controls.
- Wikipedia, "Pitfall II: Lost Caverns", read through search summaries on
  3 December 2026: the C64 version was written from scratch by Tim
  Shotter (second-hand).
- The game itself in the emulator: the attract screen's credits, the
  start key.

## Features

| Feature | Status | Where |
|---|---|---|
| F1 starts a new game, at any time | live | the keyboard is read backwards (port B driven, port A read) at `$858A`: `$DC00` = `$FE` with `$DC01` = `$EF` is F1 |
| RUN/STOP pauses and resumes | open | a read of row 7 (`$DC01` = `$7F`) at `$85DC`, compared with `$7F` and `$7D` |
| RESTORE abandons the game | open | the NMI vector `$0318` is the KERNAL's reset `$FCE2`; the KERNAL's reset finds `CBM80` at `$8004` and starts the game again |
| Joystick in control port 1: left and right walk, up and down climb ladders, fire jumps | open | `$852D` reads `$DC01`. C64-Wiki's icon says port 2; the code reads port 1 |
| Balloon: left and right steer, up speeds it, down slows it; a bat bursts it and drops Harry | open | |
| Swimming in the rivers | open | |
| Falling: an unintended fall costs 100 points; left or right while falling down a ladder shaft drifts Harry sideways | open | |
| Touching a creature sends Harry back to the last red cross touched, with points draining while he floats there; Harry never dies | open | |
| Red crosses are checkpoints ("healing sites") | open | |
| Creatures: bats, condors (vultures), frogs, scorpions, electric eels, the cave rat | open | |
| The rat only pushes Harry aside, and can only be caught from behind | open | |
| Score starts at 4,000 | live | the play snapshot shows 4000 after F1 |
| 28 gold bars, 5,000 each | open | |
| Cave rat 15,000; Raj Diamond 20,000; Rhonda 10,000; Quickclaw 10,000 | open | |
| Perfect score 199,000 | open | 4,000 + 28 x 5,000 + 15,000 + 20,000 + 10,000 + 10,000 = 199,000: the figures agree |
| The game ends when Rhonda, Quickclaw and the diamond are found | open | |
| The game ends if the score reaches zero (one second-hand source) | open | |
| No time limit | open | |
| The caverns are eight screens wide and about 27 screens deep; columns change screen by screen, rows scroll | open | C64-Wiki's map |
| Music: a repeating tune that stops only while Harry flies the balloon; the balloon plays its own tune ("Sobre las olas" on the 2600) | open | |
| Sound effects for jumping and for a gold bar | open | |
| Attract screen cycling credits ("Pitfall II", "Lost Caverns", "Designed by ...") over the first screen | live | |

## Beyond the documentation

Found in the code, not in the manual.

- The disk carries the game as a 16 KB cartridge image at `$8000` with
  its own `CBM80` header, encrypted, behind a disk protection
  (`orientation.md`).

## Open questions

- Is the map one table with a byte per screen, or built from pieces?
- How are four rows of creatures drawn with eight sprites (the frame
  shows the sprites re-used in bands)?
- What does the ending look like?
- Is there a game over at a score of zero on the C64?

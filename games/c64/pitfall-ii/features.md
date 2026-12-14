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
| F1 starts a new game, at any time | live | `read_stick`: the keyboard read backwards, `$DC00` = `$FE` with `$DC01` = `$EF` |
| RUN/STOP pauses and resumes | live | `read_stick` sets `pause`; the creature clock stopped while it was set, and a push of the stick unpaused the game (`work/live_keys.py`) |
| RESTORE abandons the game | live | the NMI vector is the KERNAL's reset `$FCE2`, which finds `CBM80` at `$8004` and starts `$8009` again (`work/live_keys.py`) |
| Joystick in control port 1: left and right walk, up and down climb ladders, fire jumps | confirmed | `read_stick` reads `$DC01`, port 1; C64-Wiki's icon says port 2. The states: `st_stand_r`, `st_walk_r`, `st_jump_r`, `st_ladder` |
| Balloon: left and right steer, up speeds it, down slows it; a bat bursts it and drops Harry | confirmed | `st_balloon_r`: up a pixel a frame with up, every second frame with nothing, every fourth with down; `check_hits` bursts it on any creature's touch; it also bursts at the top of the shaft |
| Swimming in the rivers | confirmed | `st_swim_r`, `st_swim_l`: Harry floats up to the surface and bobs, down sinks him |
| Falling: an unintended fall costs 100 points; left or right while falling down a ladder shaft drifts Harry sideways | differs | a fall that lands on a floor (flag bit 7) costs 100 (`st_fall_r`, `lose_100`) and shakes the view; a fall after a running jump drifts forward (`st_drop_r`), but a straight fall moves sideways only once every 128 frames |
| Touching a creature sends Harry back to the last red cross touched, with points draining while he floats there; Harry never dies | live | `st_hit`: 128 frames still, then 7 points a frame while he floats back (`work/live_hit.py`) |
| Red crosses are checkpoints ("healing sites") | confirmed | item 6; `check_hits` stores its column and row (`check_col`, `check_row`) |
| Creatures: bats, condors (vultures), frogs, scorpions, electric eels, the cave rat | confirmed | creature types 2, 5, 6, 1, 7, 4 in `map_things`; type 3 is a balloon |
| The rat only pushes Harry aside, and can only be caught from behind | confirmed | `move_creatures` pushes; `check_hits` catches it only when the last change of screen was to the right (`change_dir`), that is when Harry came onto its screen from the left, behind it |
| Score starts at 4,000 | live | `start_values` |
| 28 gold bars, 5,000 each | confirmed | item types 3 (17) and 4 (11) in `map_things`; `item_points` |
| Cave rat 15,000; Raj Diamond 20,000; Rhonda 10,000; Quickclaw 10,000 | confirmed | `item_points`, `check_hits` |
| Perfect score 199,000 | confirmed | 4,000 + 28 x 5,000 + 15,000 + 20,000 + 10,000 + 10,000 |
| The game ends when Rhonda, Quickclaw and the diamond are found | live | `check_won`; Harry jumps through the opening tune, then the game stops (`work/live_win.py`) |
| The game ends if the score reaches zero (one second-hand source) | differs | `lose_7` and `lose_100` stop at 0 and nothing tests the score; at 0 the game went on (live) |
| No time limit | confirmed | no timer in the code; the score drains only while Harry floats back |
| The caverns are eight screens wide and about 27 screens deep; columns change screen by screen, rows scroll | confirmed | 8 columns by 29 rows of bands, four or five bands on screen (`map_things`, `draw_row`) |
| Music: a repeating tune that stops only while Harry flies the balloon; the balloon plays its own tune ("Sobre las olas" on the 2600) | confirmed | tune 1 loops; tune 3 for the balloon (`check_hits`); whether tune 3 is "Sobre las olas" was not checked |
| Sound effects for jumping and for a gold bar | confirmed | `play_sfx`: five effects, also a burst balloon, a hard landing and a checkpoint |
| Attract screen cycling credits ("Pitfall II", "Lost Caverns", "Designed by ...") over the first screen | live | `roll_credits` |

## Beyond the documentation

Found in the code, not in the manual.

- The disk carries the game as a 16 KB cartridge image at `$8000` with
  its own `CBM80` header, encrypted, behind a disk protection
  (`orientation.md`).

- After 128 periods of 256 frames without input the music stops, and
  `idle_hi` reaching 4 blanks the screen (`read_stick`, `irq_band`).
- Bats in the balloon shaft turn into balloons (`move_creatures`).

## Open questions

- Is tune 3 "Sobre las olas", as on the 2600?

# Ancipital — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The manual, "Llamasoft Ancipital (C64) 1200dpi manual scan", three pages
  scanned from the booklet of the compilation Yak's Progress,
  https://archive.org/details/llamasoft-ancipital-c64-manual-scan, read 15 December 2026
- MobyGames, https://www.mobygames.com/game/12632/ancipital/ (the site
  refused this session's fetch; its search summary was read on 15 December
  2026: 100 rooms, the character first appeared in Sheep in Space)
- "The Making of Ancipital", Retro Gamer, issue of 23 November 2023, read as
  a search summary only (paywalled) on 15 December 2026: the name and the
  creature come from Brian Aldiss's Helliconia novels; the cover is by
  Steinar Lund
- The game's own screens in VICE, from 15 December 2026

There is no C64-Wiki page for the game (www.c64-wiki.com/wiki/Ancipital
answered 404 on 15 December 2026).

## Features

| Feature | Status | Where |
|---|---|---|
| Options screen: F1 turns stroboscopic effects on and off, F3 sets difficulty Easy or Hard, fire starts | open | |
| Any other key on the options screen gives a random strobe effect (if enabled) and a sound | open | |
| Attract mode after the options screen is left alone: a look at a few randomly chosen waves; a key returns to the options screen | open | |
| The first Ancipital falls to the base of the screen at the start | open | |
| Walk by moving the stick parallel to the surface you stand on; stand on any of the four walls (multiple gravity) | open | |
| Jump: push the stick toward the opposite wall; fire held at the start of the jump stops the take-off | open | |
| Jump-Turn: lift off, then fire and lean the stick toward the wall you aim for; inertia, too late and you embed in a wall and die | open | |
| Touching a wall other than by standing on it is fatal | open | |
| Fire: demand-fire, "as many bullets as are available", aimed in three directions by leaning the stick | open | |
| Some waves fire from a remote object, or have no firing at all | open | |
| 100 rooms in a 10 by 10 grid; map co-ordinates NORTH and WEST on the panel; start in square 0,0 | open | |
| Wall Strength Indicator: impervious walls show no arrow, locked walls a coloured camel, normal walls a coloured arrow whose colour gives the strength (white strongest, then blue, red and so on) | open | |
| Damaging walls weakens them (screen shakes); each room has its own way: shoot targets that fall on the wall, touch glowing objects, fire at the walls | open | |
| Late in the game, with all five goats, jumping on a wall damages it | open | |
| Timer T counts down from 16 on entering a new room; at zero opened walls become active portals (shimmering yellow) | open | |
| Leave through an active portal by a jump from the opposite surface or by a Jump-Turn; walking over it or dropping onto it does not | open | |
| A room left is done: return and it is empty, no keys | open | |
| Body Bomb: B blows you up, losing a life, and opens every normal wall of the room | open | |
| Camel keys: six, each opens the walls locked with its colour; each key gives 3 extra lives | open | |
| Five magic goats; each adds a letter to GOATS beside the score | open | |
| Score of seven digits, clocks at 9999999 | open | |
| Strength shown as purple camels; three camels for every wall opened, ten at most; lost when hit, and drains with time | open | |
| Percentage of the adventure completed; bonus on completion, multiplied by the lives left | open | |
| Lives left (V on the panel) | open | |
| Local map generator: the wall status of the room and its neighbours | open | |
| Quota meter: how far you are from the end of the wave | open | |
| Help: H pauses and shows a text of advice for the room; any key resumes | open | |
| D toggles the drum rhythm generator; firing sounds stay | open | |
| Left arrow abandons the game and returns to the options screen | open | |
| Scoring: arachnid on its web 100, falling arachnid 400, grounded Weeviloid 600, breaking an arachnid's web 200 to 700 (earlier, more) | open | |
| Wave titles on the panel ("FRUITFUL" seen in the first room) | live | |
| Best score and percentage shown on the options screen | live | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- The manual's scoring table names arachnids, webs, Weeviloids and llamas
  ("three llamas on OP/37Σ"): it reads as Sheep in Space's or another game's
  table printed beside Ancipital's pages in the compilation booklet. Which
  of these the game has is for the code to say.
- The master map in the manual shows black (impervious) and shaded
  (camel-locked) walls: compare it with the game's own wall table.

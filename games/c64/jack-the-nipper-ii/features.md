# Jack the Nipper II: In Coconut Capers — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The cassette's instruction sheet, archive.org item
  `uta_Jack_the_Nipper_II_in_Coconut_Capers_1987_Gremlin_Graphics_1308`,
  `Extras/Instructions.pdf`, read 15 December 2026. It covers every
  version; the C64 has its own paragraph of controls.
- C64-Wiki, "Jack the Nipper II – Coconut Capers",
  https://www.c64-wiki.com/wiki/Jack_the_Nipper_II_%E2%80%93_Coconut_Capers
  (last edited 22 May 2022), read 15 December 2026: controls, a solution
  of the ten tricks, cheats, a map of the whole world in two halves.
- Finnish Retro Game Comparison Blog, "Jack the Nipper II ...in Coconut
  Capers", https://frgcb.blogspot.com/2022/08/jack-nipper-ii-in-coconut-capers.html,
  read 15 December 2026: how the C64 version differs from the others.
- Wikipedia, "Jack the Nipper II: In Coconut Capers",
  https://en.wikipedia.org/wiki/Jack_the_Nipper_II:_In_Coconut_Capers,
  read 15 December 2026: release, platforms, review scores (mostly of the
  Spectrum version).
- The game's own credits screen (`reference/live-title.png`).

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick in port 2 moves Jack left and right | live | |
| Up, up-left, up-right jump | open | |
| Up and down climb lianas and ladders | open | |
| Up and fire while falling opens the nappy as a parachute | open | |
| Down and fire uses (throws) the object in the naughty pocket | open | |
| Fire shoots the weapon in the right-hand pocket; weapons run out after a number of shots | open | |
| Two pockets in the panel: left for naughty objects, right for weapons; picked up into the right one automatically; a naughty object can be swapped for another | open | |
| Naughty objects named by the manual: grease, honey, onion, woodworm, shield, log; the wiki's list adds rope, pineapple, mouse, dynamite, toffee, termites, coconut, blowpipe | open | |
| Ten tricks, each with one object on one character or thing (the wiki's solution: grease on Tarzan's liana, the native into the crocodile pond with the blowpipe, the rope to fish for a native, the dynamite and the Tasmanian devil, the mouse and the elephant, the termites on the rope bridge, the toffee for the crocodiles, the onion for the bear, the blowpipe on the bee hive and the honey in the hut) | open | |
| The Naughtyometer in the panel shows the tricks done | open | |
| Score in the panel | open | |
| Lives counter in the panel (9 at the start) | live | |
| Jack's dad chases him; caught, the game ends ("the dreaded nappy rash") | open | |
| Natives throw spears or blow darts; coconuts bounce on their heads; animals and hunters | open | |
| Swinging on ropes | open | |
| A mine-cart ride through the mine | open | |
| Bees follow Jack | open | |
| Finish: with the Naughtyometer full, through the Temple of the Gods to the Hall of Triumph, made King of the Jungle | open | |
| Commodore key pauses, fire ends the pause, RUN/STOP quits while paused | open | |
| CTRL turns the music on and off | open | |
| A full-screen world that scrolls in every direction (the other versions flip screens) | live | |
| Darkness passages, passages only an invincible Jack gets through, slippery ground (the blog's list) | open | |
| Jack's idle animations when the joystick is left alone (a wiki reviewer) | open | |
| The play always starts from the same place (the wiki and the blog; the other versions start at random) | live | |
| Game Over message "Sorry wimp but its Game Over" (the blog) | open | |
| Credits screen with "Baby Elephant Walk" as the title tune (the blog) | open | |
| No high-score table (a wiki reviewer) | open | |
| Cheat: unlimited lives, POKE 51114-51116 with 234 (`$C7AA`-`$C7AC`, so an instruction there takes a life) | open | |
| Cheat: invulnerable, POKE 49231-49233 with `JMP $C057` (`$C04F`) | open | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- Is the world one map, and how big? The wiki's map is about 6,550 by
  1,140 pixels, about 20 screens across and 7 down.
- What does the Naughtyometer count, and what does the score add for?
- What decides where Jack's dad appears?
- Left alone for some minutes in play, what happens? (To watch.)

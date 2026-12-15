# Attack of the Mutant Camels — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The Llamasoft cassette's instruction sheet, two pages, scanned in the
  Ultimate Tape Archive's item
  https://archive.org/details/uta_Attack_of_the_Mutant_Camels_1983_Llamasoft_8843
  (`Extras/Instructions.pdf` and `Extras/Instructions_jp2.zip`), read 15 December 2026.
- C64-Wiki (German), "Attack of the Mutant Camels – C64-Wiki",
  https://www.c64-wiki.de/wiki/Attack_of_the_Mutant_Camels, read 15 December 2026.
  The English C64-Wiki had no page for the game that day.
- Wikipedia, "Attack of the Mutant Camels",
  https://en.wikipedia.org/wiki/Attack_of_the_Mutant_Camels, read 15 December 2026.
- The game's own title screen and play, in VICE (`reference/`).

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick in control port 1 (the manual's "'A' joystick slot") | live | fire on port 1 starts the game; port 2 does nothing |
| F1 picks one or two players | live | |
| F3 picks the skill level, 1 to 31 (the title calls it "Start at sector") | live | |
| F5 turns collisions with camels on or off; with them on, flying into a camel destroys the ship | open | |
| Fire starts the game | live | |
| 31 skill levels; any of camel walking speed, camel firing accuracy, the share of normal and nasty bombs, camel firing speed and the speed of the rockets in hyperwarp may change | open | |
| Two players share one joystick and take turns, with time between turns to pass it over | open | |
| Up and down move the ship up and down | open | |
| Pushing the stick the way the ship faces accelerates it; the other way turns it round | open | |
| Fire shoots the Antimat cannon; holding fire repeats | open | |
| Long-range scanner | live | the row of camel marks under the scores, with a box that moves along it |
| Camels are destroyed by repeated hits; their colour changes as their shield weakens, and they flash at the moment they are destroyed | open | |
| Camels fire two kinds of bolt: standard bolts home on the ship and it survives four of them; nasty bolts home more accurately, make a distinctive noise and destroy it at once | open | |
| Range matters: from too far the shots glance off, from too close they are deflected; the closer the ship, the faster it fires | open | |
| When every camel in a sector is destroyed, trans-sector hyperwarp begins: dodge the rockets up and down until the warp field engages | open | |
| A camel reaching the right-hand end of the scanner destroys the ship (the C-64 Wiki says the game ends then, however many lives are left) | open | |
| One point for each hit on a camel; a bonus for destroying one, starting at 100 and doubling with each camel destroyed; it goes back to 100 after a hyperwarp or when the ship is destroyed | open | |
| High score shown at the top ("HI: LLAMA" and its score) | live | |
| Each player has five jets ("JETS 5") | live | |
| Sector number shown under the play area | live | |
| Title screen: "JEFF MINTER PRESENTS", AMC in sprites, "ADVANCE OF THE MEGACAMELS", "FROM THE CREATOR OF GRIDRUNNER" | live | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- The cassette and its sheet say Attack of the Mutant Camels; the title
  screen says Advance of the Megacamels. Which name came first?
- How does the game pace itself? Its main loop is a list of calls with no
  wait for the frame.

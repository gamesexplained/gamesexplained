# R-Type — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- World of Spectrum, R-Type (Electric Dreams Software), https://worldofspectrum.org/archive/software/games/r-type-electric-dreams-software, read 15 December 2026: release list, in-game screenshot (`reference/wos-in-game.gif`), loading screen, Crash's level maps (https://www.worldofspectrum.org//pub/sinclair/games-maps/r/R-Type.jpg and `_2`, `_3`, `_5`, read, not saved).
- The Hit Squad re-release instructions, https://www.worldofspectrum.org//pub/sinclair/games-info/r/R-Type.txt, read 15 December 2026.
- Bob Pape, *It's Behind You: The Making of a Computer Game* (2008, free PDF), https://spectrumcomputing.co.uk/zxdb/sinclair/entries/2001502/ItsBehindYou-TheMakingOfAComputerGame.pdf, read 15 December 2026. The programmer's own account of writing this conversion.
- The game's own screens and stored text (the string sweep, `40-sweep`).

## Features

| Feature | Status | Where |
|---|---|---|
| Eight levels, each a separate load from side 2 of the tape ("multi-load"); the tape must stay in the player | live | loader $FE03, header at $6000, data at $C4AE; all eight loaded (`scripts/route.js`) |
| "REWIND SIDE 2 THEN PRESS ANY KEY" before level 1; "STOP TAPE THEN PRESS ANY KEY" after each load; "SEARCHING FOR", "R TYPE LEVEL n LOADED OK", "ERROR IN LOADING" | live | strings $7080-$7600 |
| Up, down, left, right by keys or joystick | open | input handlers through ($74FC), result at $74FA |
| Keyboard, Kempston and Sinclair joystick; 'ENTER' SELECTS KEYS lets the player define keys ("PRESS A KEY FOR LEFT" ...) | live (key select screen) | handlers $8B0A, $8B14 (table $7780), $8B19 (IN $1F), $8B2D (Sinclair 1) |
| Fire; holding fire builds the beam, released when fire is let go; BEAM meter on the panel | open | |
| Jewels from shot enemy craft give weapons: reflection laser, anti-aircraft laser, ground laser, homing missiles, extra speed, shield orbs | open | |
| The Force: released by the first jewel; attaches to the front or the rear; sent ahead or kept behind; has its own lasers | open | |
| A key detaches the Force; SPACE when a joystick is selected | open | bit 5 of $74FA |
| Pause with CAPS SHIFT and 1; resume with CAPS SHIFT and 2 | traced | $8B77, "GAME PAUSED" at $C49A |
| Lives shown as ship symbols on the panel; score and HI SCORE | live (panel) | |
| "CONTINUE" and "CREDIT 5 PRESS FIRE BUTTON" after the last life | open | strings at $7080-$7600 |
| "TODAY'S BEST PILOTS": nine names alternate with the title; "ENTER YOUR NAME PILOT" for a new entry | live (table) | table at $7CD8 |
| A technical-specification screen with credits scrolling under it, about 40 seconds, which a key cannot skip (Pape) | live | $8150, picture at $DD18, text at $8129 |
| Level 1: Dobkeratops at the end; Level 2: segmented snakes and an anemone-like end; Level 3: the giant battleship is the level; Level 4: green "eggs" laid by aliens, end ship that splits in three; Level 5: snakes that burst, end ship with grey cells; Level 6: a maze with piston aliens; Level 7: streams of aliens and a garbage dump at the end; Level 8: aliens that cannot be destroyed, final monster behind tentacles (Pape) | live (each level's opening) | level code and data at $C4AE |
| Losing a life takes away the power-ups collected (Pape) | open | |

## Beyond the documentation

Found in the code or by Bob Pape after release, not in the instructions.

- The high-score table holds the team's names: BOB PAPE 100000, MAK, D JOLLIFF, K JEFFREY, R HYLANDS, J SMART, SUSAN H, H CLARK, P HURN.
- Pape: an attract mode was written and dropped for lack of space. Open: whether any of it is left in the code.
- Pape: the code that removed the Level 4 eggs was lost from his backups late in development and rewritten in a hurry; the rewrite "does pretty much what it's supposed to but ... the detection is just a little bit off". Open: find it in level 4's code and see what is off.
- Pape: the first tapes had a level 8 that was level 7 with an 8 in its header, which he blamed on the protection house. The tape read here has a level 8 that differs from level 7.
- Pape: the colours fight less because a black gap of one character is left between differently coloured characters; the background scrolls a pixel at a time while sprites move a character at a time; collisions are kept in two 32 x 20 maps.
- Pape: the game frame takes 4 or 5 fiftieths of a second, up to 7 or 8 on level 7.

## Open questions

- Where the main loop is, and what paces a frame.
- How the attack waves are triggered (Pape: a table keyed on the scroll position).
- Which bytes outside the level area each level changes when it loads ($7A8A, $BE68-$BE72, $F9E8, $F9F2, $F9FE, $FA84 differ between levels).
- Whether the loader at $8F1F is a copy of the ROM's (`romcopy.py`).
- What the continue credits do, and whether they run out.
- What happens after level 8: the ending, and whether the game goes round again.

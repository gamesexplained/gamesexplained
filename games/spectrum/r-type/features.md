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
- Bob Pape, *It's Behind You: The Making of a Computer Game* (free PDF, © 2013), https://spectrumcomputing.co.uk/zxdb/sinclair/entries/2001502/ItsBehindYou-TheMakingOfAComputerGame.pdf, read 15 December 2026. The programmer's own account of writing this conversion.
- The game's own screens and stored text (the string sweep, `40-sweep`).

## Features

| Feature | Status | Where |
|---|---|---|
| Eight levels, each a separate load from side 2 of the tape ("multi-load"); the tape must stay in the player | live | loader $FE03, header at $6000, data at $C4AE; all eight loaded (`scripts/route.js`) |
| "REWIND SIDE 2 THEN PRESS ANY KEY" before level 1; "STOP TAPE THEN PRESS ANY KEY" after each load; "SEARCHING FOR", "R TYPE LEVEL n LOADED OK", "ERROR IN LOADING" | live | strings $7080-$7600 |
| Up, down, left, right by keys or joystick | confirmed | read_controls ($8B06) through ($74FC), result at $74FA, bits 0-3; *port* |
| Keyboard, Kempston and Sinclair joystick; 'ENTER' SELECTS KEYS lets the player define keys ("PRESS A KEY FOR LEFT" ...) | live (key select screen, each control set in the port's lockstep) | handlers $8B0A, $8B14 (table $7780), $8B19 (IN $1F), $8B2D (Sinclair 1) |
| Fire; holding fire builds the beam, released when fire is let go; BEAM meter on the panel | confirmed | fire ($9A2C): two a pass up to $3E, below $0C on release a shot, from $0C a beam; the meter a block every fourth step; *port* |
| Jewels from shot enemy craft give weapons: reflection laser, anti-aircraft laser, ground laser, homing missiles, extra speed, shield orbs | confirmed, except extra speed: **differs** | collect ($98BD): 3 reflecting, 4 ring, 5 counter-air laser, 7 homing missiles, 8 and 9 the bits; 6 only flashes the ship and scores 600 (nothing reads a speed); every pickup scores 400; *port* |
| The Force: released by the first jewel; attaches to the front or the rear; sent ahead or kept behind; has its own lasers | confirmed | force ($95F6): states 1-2 held front or back, 4-5 sent out; level 2 and 3 Forces add shots (force_two_shots $9D6F, force_four_shots $9D6C); *port* |
| A key detaches the Force; SPACE when a joystick is selected | confirmed | bit 5 of $74FA, SPACE from $7794 on every control set but the defined keys; *port* |
| Pause with CAPS SHIFT and 1; resume with CAPS SHIFT and 2 | confirmed | pause ($8B77), interrupts off while paused; "GAME PAUSED" at $C49A; in the port's lockstep |
| Lives shown as ship symbols on the panel; score and HI SCORE | live (panel) | |
| "CONTINUE" and "CREDIT 5 PRESS FIRE BUTTON" after the last life | live | life_lost ($9269), continue_game ($8BE8): five continues ($72CB), each from the level's restart point with a new score; then the title, with the five back |
| "TODAY'S BEST PILOTS": nine names alternate with the title; "ENTER YOUR NAME PILOT" for a new entry | live (table) | table at $7CD8 |
| A technical-specification screen with credits scrolling under it, about 40 seconds, which a key cannot skip (Pape) | live | $8150, picture at $DD18, text at $8129 |
| Level 1: Dobkeratops at the end; Level 2: segmented snakes and an anemone-like end; Level 3: the giant battleship is the level; Level 4: green "eggs" laid by aliens, end ship that splits in three; Level 5: snakes that burst, end ship with grey cells; Level 6: a maze with piston aliens; Level 7: streams of aliens and a garbage dump at the end; Level 8: aliens that cannot be destroyed, final monster behind tentacles (Pape) | live (each level's opening) | level code and data at $C4AE |
| Losing a life takes away the power-ups collected (Pape) | confirmed | kill_ship ($91F2) calls clear_actors ($9218), which zeroes the ship's and weapons' variables $7AA1-$7AF5; *port* |

## Beyond the documentation

Found in the code or by Bob Pape after release, not in the instructions.

- The lives counter ($7AA0) is never named where a life is set, taken or tested: those three routines load $79A0 and add 256 (`INC H`); the panel and the extra life name it. Pape sent Activision a list of POKEs for an invulnerable ship; the game's own switch for one is a RET at $91F5, which it writes when a boss dies.
- The high-score table holds the team's names: BOB PAPE 100000, MAK, D JOLLIFF, K JEFFREY, R HYLANDS, J SMART, SUSAN H, H CLARK, P HURN.
- Pape: an attract mode was written and dropped for lack of space. No leftover found: the string sweep finds no demo text and coverage left no unexplained code. Open, since a demo could be data only.
- Pape: the code that removed the Level 4 eggs was lost from his backups late in development and rewritten in a hurry; the rewrite "does pretty much what it's supposed to but ... the detection is just a little bit off". Open: find it in level 4's code and see what is off.
- Pape: the first tapes had a level 8 that was level 7 with an 8 in its header, which he blamed on the protection house. The tape read here has a level 8 that differs from level 7, though level 8's file still carries bytes of level 7 from $F12E on, and level 3's file carries level 1's code ($F6ED, $F716).
- Pape: the colours fight less because a black gap of one character is left between differently coloured characters; the background scrolls a pixel at a time while sprites move a character at a time; collisions are kept in two 32 x 20 maps.
- Pape: the game frame takes 4 or 5 fiftieths of a second, up to 7 or 8 on level 7. Measured: a pass waits for 3 frames at least ($868C); level 1 took 3.78 frames a pass on average from its start to the boss (2,937 passes, 11,105 frames, seed 1).

## Open questions, answered

- The main loop is main_loop ($8649); a pass waits until the frame counter $7A8A reaches 3 ($868C).
- The attack waves come from the level's attack table (header +$01, and one for each checkpoint), five bytes an entry keyed on the map column, tile column and pixel: attack_table ($8FDD).
- What each level changes outside its own area when it loads: nothing. The loader writes only the header ($6000) and the level's block ($C4AE on). The bytes that differed between the snapshots are the frame counter ($7A8A), the interrupt slots' counters ($BE68-$BE72) and jumps and operands the sound writes into its own code (quarter at $F9E7, $F9FE, sound_noise's loop at $FA83): the state of the moment each snapshot was taken.
- The loader at $8F1F is the game's own: its pulses are a third shorter than the ROM's (566 and 1,131 T-states for a 0 and a 1).
- The continues run out after five; then the title, with five again.
- After level 8 the level digit turns '9', the end message flies in as an alien (level 8's type 40), and level 1 loads again.

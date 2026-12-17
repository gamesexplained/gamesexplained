# Rescue on Fractalus! — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Activision's instruction booklet (Europe, 1985, product 548, in six
  languages), scanned on archive.org,
  https://archive.org/details/Rescue_on_Fractalus_1985_Activision_548_Instructions,
  read 17 December 2026 through its OCR text. Its control panel picture is
  of the Atari version.
- Wikipedia, https://en.wikipedia.org/wiki/Rescue_on_Fractalus!, read
  17 December 2026: makers, history and reception only.
- Loren Carpenter's description of the landscape method, from a newsgroup
  post quoted at
  https://manillismo.blogspot.com/2015/04/rescue-on-fractalus-carpenters-comment.html,
  read 17 December 2026 (second-hand: the post's own date is not given).
  He says the terrain is a 16 by 16 mesh of edges that repeats across the
  plane, each edge split at its midpoint and moved by a quarter of its
  length, decided by two bits of the sum of its end points' tags.
- C64-Wiki has no page for the game (404 on 17 December 2026).
- The game's own messages (24 of them, text from `$3C46`), and the emulator.

## Features

| Feature | Status | Where |
|---|---|---|
| F3 raises and F5 lowers the starting level, 1 to 16, shown on the title cockpit | live | |
| F1 starts a game: an automatic drop from the mother ship, then MANUAL | live | |
| F7 starts "Demo Droid", the game flying itself | live | |
| A score screen on the title: starting level, ranking level, last score, high score | live | |
| The joystick flies the ship; fire launches a torpedo | live | input at `$38F9` |
| `.` raises thrust and `,` lowers it | live | key table `$90A2` |
| L lands; the ship hovers on its shields just above the ground | live | |
| S turns systems (engines and shields) off and on | live | |
| A opens the airlock; it closes by itself once the pilot is in | traced | `act_on_key` `$397F`, `landed_systems_off` `$C39C` |
| B fires the boosters to leave the planet when the mother ship is near | traced | `boosters_key` `$3C00`; without it NO MOTHER SHIP |
| SPACE pauses | live | `$3993` |
| A pilot's beacon is a blip on the long-range scanner; within two units it flashes and beeps | traced | `panel_numbers` `$4CE0` (range light and beep `$14` at ranges 1 and 2) |
| Landing in range shows PILOT IN RANGE, too far shows PILOT TOO FAR, past the wreck SHIP OFF SCOPE | traced | `landed_systems_off` `$C39C`: range 8 or more is too far |
| A pilot runs to the ship and knocks on the airlock | traced | `figure_runs_to_ship` `$E892`, `pilot_knocks` `$C565` |
| Turning systems on before the pilot is inside kills him | traced | `landed_systems_off` `$C39C`, flash `$C703` |
| Ace pilots (purple helmet, "IT'S THE ACE!") score 2000 against 200, and bring more energy | traced | `pilot_aboard` `$C663`: 60 energy against 28; only as the last replacement pilot, level 8 and up (`place_next_pilot` `$C6AB`) |
| Some running figures are Jaggi aliens, not pilots ("ALIEN IN SHIP!") | traced | map value `$80`; `alien_aboard` `$C623`, `jaggi_attack` `$EA9E` |
| Gun emplacements on peaks from level 2; lock-on lights fill left to right, then they fire | traced | `place_pilots_and_guns` `$1FD0`, `lock_on_lights` `$4B98`, `gun_fire` `$26EC` |
| Suicide saucers from level 4, high up; a hit drains more energy than a gun's | traced | `set_level_rules` `$207C`; `saucer_hits_ship` `$44C6` shakes 32 against a gun's 16 |
| Hits drain energy and knock the ship off course; the energy bar changes colour and beeps when low | traced | `use_energy` `$4A0F`: energy falls while the ship shakes |
| Wrecked ships can be destroyed | traced | `move_torpedo` `$42DE`: a wreck with a pilot shows PILOT KILLED! |
| The mother ship returns, sooner when the player is in trouble; its light flashes and MOTHER SHIP! shows | traced | sooner only on one descent in eight (`setup_cockpit` `$1F28`, `frame_second_half` `$1CCD`) |
| Pilot quota per level; the count flashes when the quota is reached and then counts extra pilots | traced | `set_level_rules` `$207C` (level/2 + 2, at most 20), `pilot_aboard` `$C663` |
| Scoring: 1 a second of flight, gun 100, saucer 250, pilot 200, ace 2000, 500 a pilot returned, 1000 a pilot over quota, level × 200 for finishing | traced | level × 200 × the levels climbed (`return_to_mother_ship` `$BD25`) |
| Returning short of the quota repeats the level without its bonus | traced | `return_to_mother_ship` `$BD25` |
| After a mission the next level is higher, up to three levels skipped, with a bigger bonus | traced | `next_level_range` `$BF00` |
| Levels 1 to 3 are training: level 1 has no enemies, 2 and 3 a few guns | traced | `set_level_rules` `$207C` |
| Level 16 and above: night, the main window goes dark and only the instruments work | traced | time of day `$18B9` from level 16 |
| Instruments: compass, wing clearance bars, thrust, dangerous altitude, artificial horizon, altimeter, targeting scope, cross hairs, lock-on lights, energy, long-range scanner, shields, mother ship light, airlock light, range to pilot, enemies destroyed, quota | traced | panel routines `$4B98`-`$4F88`, `$8DE1`-`$8FBA` |
| The fractal landscape: mountains and canyons drawn as the ship flies | live | |
| RESTORE restarts the game | live | NMI `$38CD` |

## Beyond the documentation

Found in the code, not in the manual (details in `facts.md`).

- Typing AUTHOR on the score screen shows `JACK L. THORNTON` (*live*).
- An older score screen, "HIGHEST SCORING ACES", with eight names and a
  routine that draws it, left in the game and never called (*live*, by
  calling it).
- The landscape is a new random maze of canyons for every mission
  (`build_landscape`, `$E6BF`), with an open plain in one quarter on
  level 1 and on one mission in eight.
- Aces appear only from level 8, one a level, as the last replacement
  pilot.
- A Jaggi at a closed airlock breaks the window after a few blows, and
  the game ends.
- A pilot left knocking at a closed airlock dies of waiting.
- The guns lock on only while the ship flies steadily; weaving keeps the
  lock-on lights from filling.
- From level 6 an empty wreck can turn into a Jaggi's ship.
- Pausing changes the random numbers that follow, and SPACE does not
  pause while a Jaggi is at the window (`pause_game`, `$3993`, tests
  `$0FD9`).
- A with a Jaggi aboard shows `AIRLOCK JAMMED` (`act_on_key`, `$3A23`):
  the airlock cannot be opened to let it out.
- Messages the manual never names: `** TOO HIGH **`, `NO MOTHER SHIP`,
  `AIRLOCK JAMMED`, `STAND BY...`, `BONUS POINTS`, `LEVEL COMPLETE`.

## Open questions

- The demo droid reads `$A0A0`, in a row of the bank at `$8000`'s bitmap
  above its view, which `fill_bank0_view` also writes: whether that is
  the place the droid was meant to look is not settled.
- Who are the names in the old score table? (`Overview` research.)

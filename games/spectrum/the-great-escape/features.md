# The Great Escape — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The game's instructions, from Ocean's compilation *Live Ammo*, typed up
  for World of Spectrum by R. Stuart on 29 December 1999, with a
  solution typed by Vaxalon in 1994 after it:
  https://worldofspectrum.org/pub/sinclair/games-info/g/GreatEscapeThe.txt,
  read 12 December 2026.
- CRASH issue 35's review (a Smash, 96 % overall):
  https://crashonline.org.uk/35/greatescape.htm, read 12 December 2026
  (paraphrased by the fetch tool).
- Wikipedia, "The Great Escape (1986 video game)", read 12 December 2026.
- Spectrum Computing's entry refused the fetch (a bot check); its credits
  (John Heap of Denton Designs as author, Bob Wakelin's inlay art) are
  second-hand, from a web search's summary of the page, 12 December 2026.
- World of Spectrum's in-game screenshot, saved as
  `reference/wos-in-game.png`.
- David Thomas's annotated disassembly of the same tape,
  https://dpt.github.io/The-Great-Escape/ (2012-2024, SkoolKit 9.0), and
  its Bugs, Trivia and Graphic glitches pages, read 12 December 2026 as a
  reference while reading the code. Its labels and comments are not
  copied into this game's listing, which is written from the bytes; where
  a finding on the pages was his first, the page says so.

## Features

| Feature | Status | Where |
|---|---|---|
| Controls menu: keyboard, Kempston, Sinclair, Protek; `0` selects | live | menu at the hand-over; the table of routines at `$F43D` |
| Redefinable keys, "CHOOSE KEYS", confirmed with Y or N | live | `choose_keys`; the keys at `$F06B` |
| BREAK, or CAPS and SPACE, starts a new game | live | `check_break` (`$9DE5`) asks first, Y starts again (`reset_game`, `$B75A`); lockstep scenarios `break-yes` and `break-no-*` |
| Morale flag on the left: its height is the hero's morale | live | `wave_flag` (`$A035`) moves `$A140` a line at a time towards `$A13C` |
| Flag green while the hero follows the routine, red once he breaks it and can be arrested | confirmed | `check_bounds` (`$9F21`) checks his place against the route's allowed places (`$9EE4`) and colours the flag; `notice_hero` (`$CC37`) raises the alarm only when it is red |
| Morale rises on finding or using escape equipment and with Red Cross parcels; falls when items are found by the guards, with searches and arrests, and slowly with time | differs | rises and falls as documented (`reward_small` `$7B73`, `reward_big`, `item_discovered` `$CD3D`, the searchlight `$AEB3`, solitary `$CBEE`), but time takes 25 at once at each new day (`$A1D3`); live in idle play, 112 to 0 over five days |
| Morale at zero: the hero loses control and follows the routine for good | live | `check_morale` (`$9DCF`): below 2, MORALE IS ZERO and `$A13B` set; idle play, pass 44,344 |
| Left alone, the hero follows the daily routine himself (bed, roll call, breakfast, exercise) | live | idle session from `play-wake.sna`; the timetable at `$A173` |
| Bell: a short ring for each routine event with a message; a continuous ring when an escape is noticed | confirmed | each event sets the bell (`$A130`) to 40 calls; a missed roll call or the alarm sets it to 0, ringing until solitary silences it (`ring_bell`, `$A09E`) |
| Messages at the bottom of the screen ("TIME TO WAKE UP") | live | `message_tick` (`$7D48`), the table at `$7DCD` |
| Guards on patrols that take about the same time each round; towers; sentries; the commandant goes anywhere | confirmed | routes (`$7738`); a character on route 0 stands still; the commandant is character 0, whose sight the uniform does not fool |
| Guards see the hero only in their line of sight; they arrest on touch | confirmed | `notice_hero` (`$CC37`), held to the page by 17,500 cases (`test_index.js`); a guard chasing the hero who reaches him sends him to solitary (`$CA81`, `$CB98`) |
| Security tightens with each capture | open | `solitary` (`$CB98`) and the routines it calls keep no count of captures, and none of the guards' routines (`run_suspicion` `$C892`, `notice_hero`, `alarm`) reads one; no variable that changes with a capture was found |
| Dogs patrol the perimeter | live | the dogs wander places 0 to 7 and 24 to 31 (`route_target`, `$C651`); lockstep scenarios `food-dogs` and `poison-dogs` |
| Searchlights at night | live | `night_lights` (`$ADBD`), three lights; lockstep `night-yard` |
| Tunnels under the camp; without a torch they are dark and the hero gets lost | live | `$AB6B`: without the torch the tunnel's tiles are wiped and the window is blue; lockstep `tunnel-dark`, `tunnel-torch` |
| Two items carried at once; fire and up picks up, fire and down drops, fire and left or right uses | live | `$7AC9`: left uses the first item held, right the second; the hands at `$8215` |
| Items can be cached; items the guards find are confiscated, and items carried when caught are lost | confirmed | `item_discovered` sends a found item home (`$CD6A`); `solitary` takes both items held and every item lying in the camp's three areas |
| Caught: the cells for a moment, then escorted back | live | `solitary` (`$CB98`): room 24, YOU ARE IN SOLITARY, WAIT FOR RELEASE, then route 37 back; lockstep `escape-empty` |
| Fellow prisoners can be bribed to make a diversion | live | `take_bribe` (`$B107`): HE TAKES THE BRIBE AND ACTS AS DECOY, every guard and dog on screen follows him; lockstep `bribe` |
| Red Cross parcels arrive during the game | differs | at tick 12 of a day, only when the last is out of play, holding the purse, the wire cutters, the bribe and the compass in that order (`$A228`, `$A25F`); live in idle play |
| Score: points for finding objects, using them and escaping | differs | finding 5 (`reward_small`), using 50 (`reward_big`), and 1 for every room entered (`$6917`); escaping gives none: `escaped` (`$A51C`) ends in `reset_game`, which clears the score |
| Escape routes: tunnel, cutting the wire, bluffing the gate with papers (and a uniform) | live | `use_shovel`, `use_snips`, `use_papers` (`$EFE8`); lockstep `shovel`, `snips-*`, `papers-*`; the way home needs the compass with the papers or the purse (`$A51C`) |
| Items named in the solution: key, tool kit, spade, torch, papers, wire cutters, compass, chocolate | confirmed | the 16 items at `$76C8`: wire cutters, shovel, lockpick, papers, torch, bribe, uniform, food, poison, three keys, Red Cross parcel, radio, purse, compass; the solution's tool kit is the lockpick and its chocolate the food |

## Beyond the documentation

Found in the code, not in the manual.

- Only two pairs of items get the hero home: the compass with the papers,
  or the compass with the purse (`$A51C`). The uniform with anything
  else gets him shot as a spy.
- The game's font has no O (`$A69E`).
- The random numbers are the bytes of tile pictures at `$9000`, so one
  place in eight of every wander group is almost never chosen (`$CB85`).
- `wake_up` writes to the ROM at `$1A42` every morning (`$A2C1`).
- A routine for the Fuller joystick that the menu never offers (`$FEA3`).
- The two gates to the exercise yard are locked and unlocked by the
  timetable (`$A206`, `$A219`).
- The theme tune plays two voices on the beeper at once (`$F4B7`).

## Open questions

- Whether the hero can be walked to map row 0 (`$BCB8`), where the
  window would show bytes of the tile bank: not tested.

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
| Joystick in control port 1 (the manual's "'A' joystick slot") | live | fire on port 1 starts the game; port 2 does nothing (read_stick_move_ship, $DC11) |
| F1 picks one or two players | live | title_keys |
| F3 picks the skill level, 1 to 31 (the title calls it "Start at sector") | live | title_keys, wrap_start_sector |
| F5 turns collisions with camels on or off; with them on, flying into a camel destroys the ship | confirmed | collide_with_camel; test_play.js turns it on with F5 and loses a life to it in lockstep |
| Fire starts the game | live | title_fire_check |
| 31 skill levels; any of camel walking speed, camel firing accuracy, the share of normal and nasty bombs, camel firing speed and the speed of the rockets in hyperwarp may change | confirmed | set_sector_speeds reads one table for each of the five, 31 entries each; they do not only get harder (facts.md, Sector speeds) |
| Two players share one joystick and take turns, with time between turns to pass it over | live | switch_players, show_whose_turn |
| Up and down move the ship up and down | live | read_stick_move_ship |
| Pushing the stick the way the ship faces accelerates it; the other way turns it round | live | read_stick_move_ship |
| Fire shoots the Antimat cannon; holding fire repeats | live | fire_if_ready: one bullet at a time, the next as soon as it ends |
| Long-range scanner | live | the row of camel marks under the scores, with a box that moves along it |
| Camels are destroyed by repeated hits; their colour changes as their shield weakens, and they flash at the moment they are destroyed | live | hit_camel, shield_colours, camel_destroyed_step |
| Camels fire two kinds of bolt: standard bolts home on the ship, and it withstands four hits before its shields collapse and it blows up; nasty bolts home more accurately, make a distinctive noise and destroy it at once | live | four shields ($61): the fourth standard bolt destroys the ship (bolt_hits_ship); nasty_counts, nasty_bolt_sound |
| Range matters: from too far the shots glance off, from too close they are deflected; the closer the ship, the faster it fires | differs | the code has no test of distance; a camel whose camel_x is 128 or more (the right of the screen) takes no hits, because its halves overlap (colour_and_place_camel). The rate of fire follows from one bullet at a time |
| When every camel in a sector is destroyed, trans-sector hyperwarp begins: dodge the rockets up and down until the warp field engages | live | sector_cleared, start_hyperwarp |
| A camel reaching the right-hand end of the scanner destroys the ship (the C-64 Wiki says the game ends then, however many lives are left) | live | camels_got_through: the player in play is left one life, and loses it |
| One point for each hit on a camel; a bonus for destroying one, starting at 100 and doubling with each camel destroyed; it goes back to 100 after a hyperwarp or when the ship is destroyed | live | score_hit, award_bonus; start_life_part_2 sets it to 100 |
| High score shown at the top ("HI: LLAMA" and its score) | live | check_high_score |
| Each player has five jets ("JETS 5") | live | set_player_count |
| Sector number shown under the play area | live | |
| Title screen: "JEFF MINTER PRESENTS", AMC in sprites, "ADVANCE OF THE MEGACAMELS", "FROM THE CREATOR OF GRIDRUNNER" | live | show_title, title_logo |

## Beyond the documentation

Found in the code, not in the manual.

| Feature | Status | Where |
|---|---|---|
| The keys 1, ←, CTRL, 2 and SPACE fly the ship and fire, because the stick's port shares the keyboard's lines | live | row 7 of the keyboard, left selected by the KERNAL's scan |
| A camel on the right of the screen can't be hurt | live | colour_and_place_camel's SBC without SEC; move_bullet's mask |
| The camels fire in two-second spells, timed by the KERNAL's clock | live | bolt_chance's signed comparison of $A2 |
| The first game over replaces LLAMA as the high score, even with no points | live | check_high_score |
| The bullet's hit check is called in the middle of a JMP | live | read_collision_sample, $24E6 |
| Three bolt shapes, $CD-$CF, and the code that flew them are left in the game, never shown; probably the nasty bolt's own (facts.md, Graphics) | traced | old_bolt_mover, old_bolt_restart, count_to_nasty: no instruction reaches the first two |
| An earlier hit test that read the sprite-to-background register | traced | leftover_camel_hit ($D01F); no instruction reaches it |
| Every game starts by taking a life from player 2 | live | set_player_count, count_down_lives, switch_players |
| Pause: the Commodore key with F1 | live | commodore_key_check, pause_check |
| The bonus reaches 6400 and is never scored | confirmed | award_bonus scores, then doubles |

## Open questions

- The cassette and its sheet say Attack of the Mutant Camels; the title
  screen says Advance of the Megacamels. Which name came first?
- Why the inlay of item 16261 promises "alien UFOs": no shape in the game
  draws one.

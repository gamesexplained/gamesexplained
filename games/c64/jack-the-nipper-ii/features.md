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
| Joystick in port 2 moves Jack left and right | live | `jack_standing` (`$8FBA`), `jack_walking` (`$91EA`) |
| Up, up-left, up-right jump | confirmed | `start_jump` (`$908B`): the jump's kind from the stick's left and right bits; tables `$F99A`, `$F9DA`, `$FADA` |
| Up and down climb lianas and ladders | confirmed | `stick_up` (`$904B`), `jack_climbing` (`$92C4`); the game has lianas only, no ladders |
| Up and fire while falling opens the nappy as a parachute | differs | `jack_falling` (`$971C`) reads fire alone: a fresh press between the fall's frames 30 and 49, not in the dark |
| Down and fire uses (throws) the object in the naughty pocket | confirmed | `use_item` (`$C7CE`): fire while ducking (state 5) uses pocket 0 |
| Fire shoots the weapon in the right-hand pocket; weapons run out after a number of shots | confirmed | `use_item`, `shoot` (`$CAB2`), `land` (`$C963`): the blowpipe, the coconuts and the shield have 16 uses each; the dynamite goes in one |
| Two pockets in the panel: left for naughty objects, right for weapons; picked up into the right one automatically; a naughty object can be swapped for another | confirmed | `pick_up` (`$CD4C`): Jack picks up while ducking, in the frame he reaches down; the record's pocket byte picks the pocket, and what the pocket held takes the new object's place in its record. A naughty object is left on the ground there; for a weapon the record's picture becomes the empty `$70` (`$CE05`), so the old weapon is lost |
| Naughty objects named by the manual: grease, honey, onion, woodworm, shield, log; the wiki's list adds rope, pineapple, mouse, dynamite, toffee, termites, coconut, blowpipe | confirmed | `object_records_start` (`$F880`): 12 kinds, numbers 4-15: grease, termites (the manual's woodworm), honey, blowpipe, shield, toffee, coconuts, mouse, dynamite, pineapple, rope, onion. The pictures name them; no log object exists |
| Ten tricks, each with one object on one character or thing | confirmed | every call of `trick` in the creature handlers and `thrown_flight` (`$C8DB`): the ten of the wiki's solution |
| The Naughtyometer in the panel shows the tricks done | confirmed | `draw_naughtyometer` (`$CF9D`) |
| Score in the panel | confirmed | `add_score` (`$CF58`): 10,000 for a trick, a creature's points in tens |
| Lives counter in the panel (9 at the start) | live | `draw_lives` (`$CFBB`); `$0499` set to 9 as a game starts (`$8071`) |
| Jack's dad chases him; caught, the game ends ("the dreaded nappy rash") | differs | none of the 26 creature types follows Jack across the map, and the game ends only through `game_over_check` (`$C344`) with no lives left |
| Natives throw spears or blow darts; coconuts bounce on their heads; animals and hunters | confirmed | types 4, 5 (spears, `spear_flight` `$AE26`), 7 (coconuts that fall and burst), 8-11 (hunters, lion, rhino) |
| Swinging on ropes | confirmed | `swinging_rope` (`$A215`), `ropes_and_lianas` (`$B4D1`), `swing_on_rope` (`$B5A2`) |
| A mine-cart ride through the mine | confirmed | `ride_path` (`$C0F7`): two carts, 42 steps each |
| Bees follow Jack | confirmed | type 19 hit with the blowpipe becomes a swarm that flies at Jack (`$AC44`) |
| Finish: with the Naughtyometer full, through the Temple of the Gods to the Hall of Triumph, made King of the Jungle | traced | `game_won_check` (`$C2CB`): type 24, touched with ten tricks, warps the view 200 steps right and plays tune 4 three times; not played to the end |
| Commodore key pauses, fire ends the pause, RUN/STOP quits while paused | confirmed | `main_loop` (`$8B9F`), column 7 of `$DC01` |
| CTRL turns the music on and off | differs | `main_loop` reads only the Commodore key and RUN/STOP; no routine turns the music off |
| A full-screen world that scrolls in every direction (the other versions flip screens) | live | `scroll_view` (`$83B6`), `decode_map_to_buffer` (`$896C`) |
| Darkness passages, passages only an invincible Jack gets through, slippery ground (the blog's list) | confirmed | `dark_passage` (`$B78A`), `check_slippery` (`$BEA4`); the shield keeps creatures away in passages too (`creature_touch`, `$C039`) |
| Jack's idle animations when the joystick is left alone (a wiki reviewer) | confirmed | `idle_animation` (`$9198`): two sequences, picked at random |
| The play always starts from the same place (the wiki and the blog; the other versions start at random) | live | `start_position` (`$8B50`) |
| Game Over message "Sorry wimp but its Game Over" (the blog) | confirmed | `print_game_over` (`$C36D`), text at `$C37D` |
| Credits screen with "Baby Elephant Walk" as the title tune (the blog) | confirmed | `credits_screen` (`$8DA4`) plays tune 1; the tune's name is the blog's |
| No high-score table (a wiki reviewer) | confirmed | no routine keeps or shows a score after `game_over_check` |
| Cheat: unlimited lives, POKE 51114-51116 with 234 (`$C7AA`-`$C7AC`, so an instruction there takes a life) | confirmed | `$C7AA` is `DEC $0499` in `lose_life` (`$C79C`) |
| Cheat: invulnerable, POKE 49231-49233 with `JMP $C057` (`$C04F`) | differs | in this release `$C04F` is the last byte of `DEC $04B7` at `$C04D` in `creature_touch`, so the POKE breaks that instruction (`RTS` at `$C05D`, `POKE 49245,96`, would skip the creature test; not tried) |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- Answered: the world is one map of 40 rows of 208 tiles (`world_map`,
  `$1F00`), 832 by 160 characters; the view reaches 33 rows of tiles.
- Answered: the Naughtyometer counts tricks; the score adds 10,000 a
  trick and a creature's points when one is killed.
- Answered: no dad appears in the C64 version's code.
- Left alone in play, Jack plays his idle sequences; the creatures
  near him go on moving (`idle_animation`, `move_creatures`).

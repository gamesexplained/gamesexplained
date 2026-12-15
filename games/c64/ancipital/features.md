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

**traced** below means read in the code and not driven in the emulator.

| Feature | Status | Where |
|---|---|---|
| Options screen: F1 turns stroboscopic effects on and off, F3 sets difficulty Easy or Hard, fire starts | live | `title_loop`; the options screen reads STROBO FX ENABLED and DIFFICULTY ON EASY, and fire started every game played |
| Any other key on the options screen gives a random strobe effect (if enabled) and a sound | confirmed | `title_loop`: a random flash colour, burst count and length, the zap, and a new drum rhythm made from the key's code (`make_room_rhythm`) |
| Attract mode after the options screen is left alone: a look at a few randomly chosen waves; a key returns to the options screen | live | `attract_demo`: 13 rooms picked from 0-98 (`demo_rooms` starts at 14 and is counted down before each), back at a key or fire; seen running after the title was left |
| The first Ancipital falls to the base of the screen at the start | live | `start_life` gives gravity 4 (the bottom wall) at `$80`,`$78` |
| Walk by moving the stick parallel to the surface you stand on; stand on any of the four walls (multiple gravity) | traced | `player_tick` with `stick_walk_up` to `stick_walk_right`, one table entry per gravity direction |
| Jump: push the stick toward the opposite wall; fire held at the start of the jump stops the take-off | traced | `player_tick` (`$45F8`-`$461E`): on the ground, with fire up and the stick away from the floor (`stick_away`), the gravity turns round |
| Jump-Turn: lift off, then fire and lean the stick toward the wall you aim for; inertia, too late and you embed in a wall and die | traced | `jump_turn`: once a jump (`ground_state`), the speed becomes drift (`drift_x`, `drift_y`) and the gravity follows the stick (`gravity_by_stick`) |
| Touching a wall other than by standing on it is fatal | traced | `player_tick` goes to `lose_life` when the player's sprite has hit the background (`sprite_bg_hits`) |
| Fire: demand-fire, "as many bullets as are available", aimed in three directions by leaning the stick | traced | `read_fire` and the shot type (spawn period `$FF`) in up to eight slots; `aim_shot` takes left, right or none from the stick |
| Some waves fire from a remote object, or have no firing at all | confirmed | Rooms 6, 18, 62, 81 and 83 start their shots on another creature (`start_on_type`); rooms 28, 34, 44, 76, 79, 92 and 99 have no shot type |
| 100 rooms in a 10 by 10 grid; map co-ordinates NORTH and WEST on the panel; start in square 0,0 | live | `enter_room` writes `north_count` and `west_count`; `start_room_byte` is 0 |
| Wall Strength Indicator: impervious walls show no arrow, locked walls a coloured camel, normal walls a coloured arrow whose colour gives the strength (white strongest, then blue, red and so on) | live | `draw_wall_lights` and `strength_colours`: 7 white, 6 blue, 5 red, 4 purple, 3 green, 2 cyan, 1 yellow, 0 (open) white; an impervious wall's arrow is black on black; a lock is camel `$56` |
| Damaging walls weakens them (screen shakes); each room has its own way: shoot targets that fall on the wall, touch glowing objects, fire at the walls | confirmed | `check_landing` with bit 7 of `type_after_landing`, `request_wall_damage`, `damage_wall`, `shake_screen`; which creatures do it is in each room's tables |
| Late in the game, with all five goats, jumping on a wall damages it | traced | `landed_on_wall` calls `request_wall_damage` while `goats_done` is set |
| Timer T counts down from 16 on entering a new room; at zero opened walls become active portals (shimmering yellow) | live | `room_clock`, `tick_room_clock`, `animate_portals`; T was seen counting down in every room played |
| Leave through an active portal by a jump from the opposite surface or by a Jump-Turn; walking over it or dropping onto it does not | traced | `landed_on_wall`: a landing counts only when `ground_state` is not 1 (a jump or turn) and two or more of the cells under the player are openings |
| A room left is done: return and it is empty, no keys | traced | Leaving sets the room's clock to `$FF`, and `spawn_creature` makes nothing while it is |
| Body Bomb: B blows you up, losing a life, and opens every normal wall of the room | live | `set_off_bomb`; facts.md, live tests |
| Camel keys: six, each opens the walls locked with its colour; each key gives 3 extra lives | differs | There are seven locks, 9 to F (`place_locks`), and seven keys: 9 in room 32, A in room 7, B in 67, C in 94, D in 61, E in 93, F in 99. Each opens its lock's walls and adds three lives (`open_locks`). From the start, each key is behind the lock of the one before it, 9 first and F last |
| Five magic goats; each adds a letter to GOATS beside the score | live | `take_goat`, items 8-12 in rooms 25, 56, 58, 81 and 85; the G goat can be lost for good (facts.md) |
| Score of seven digits, clocks at 9999999 | traced | `add_points` carries up to the first digit and stops, so 9999999 rolls over |
| Strength shown as purple camels; three camels for every wall opened, ten at most; lost when hit, and drains with time | traced | `refill_strength` (three camels), `hurt_player`, `drain_strength`; the camels are characters `$56`-`$5D` |
| Percentage of the adventure completed; bonus on completion, multiplied by the lives left | traced | The panel's `%` counts rooms done (`count_room_done`); `game_won` adds 256 points (5 + lives) x 2 times |
| Lives left (V on the panel) | live | `draw_lives`, after the lives symbol, character `$28` |
| Local map generator: the wall status of the room and its neighbours | live | `draw_minimap` |
| Quota meter: how far you are from the end of the wave | differs | Not in this game: the sentence is in the strategies of the game printed before Ancipital in the booklet, with its scoring table |
| Help: H pauses and shows a text of advice for the room; any key resumes | live | `show_help`, `help_00` to `help_99` |
| D toggles the drum rhythm generator; firing sounds stay | traced | `read_keys` flips `drums_off`; `hit_snare` and `hit_bass_drum` check it, and `sound_effects` does not |
| Left arrow abandons the game and returns to the options screen | traced | `read_keys` resets the stack and jumps to `restart_program` |
| Scoring: arachnid on its web 100, falling arachnid 400, grounded Weeviloid 600, breaking an arachnid's web 200 to 700 (earlier, more) | differs | Not this game's: each room's creatures score what `type_score` gives, 10 to 1000 points |
| Wave titles on the panel ("FRUITFUL" seen in the first room) | live | `load_room` writes the title at row 2 |
| Best score and percentage shown on the options screen | live | `check_best_score`, `best_game_text`; a best game with no rooms shows 100 % (facts.md) |

## Beyond the documentation

Found in the code, not in the manual.

| Finding | Status | Where |
|---|---|---|
| Entering room 68 crashes this copy back to BASIC: one byte of its record is missing | live | facts.md, Build |
| A G goat left behind, or lost by dying, never comes back | live | `enter_room`, `check_item_flag` |
| A best game with no rooms done reads 100 % | live | `check_best_score` |
| A slot freed with life left comes back as type 0's after-life | live, set up by hand | `run_creatures`, `count_down_life` |
| A wall's two sides start with separate strengths, 3 or 7, until it is first hit | traced | `build_map_walls`, `damage_wall` |
| Each room's drum rhythm is five bytes of the KERNAL ROM | traced | `make_room_rhythm` |
| Every room has a help text, 100 in all | live | `help_00` to `help_99` |
| A packer for the sprite sets is left in the program, and an earlier copy of room 45's record | traced | `old_packer`, `old_which_beast` |

## Open questions

- The manual's scoring table and its Quota meter belong to the game
  printed before Ancipital in the compilation booklet: its arachnids,
  Weeviloids and llamas are in none of Ancipital's rooms.
- The master map in the manual draws every impervious wall the code has,
  in the same places. Of the seven locked walls `place_locks` sets, it
  shades three (locks 9, E and B) and draws the walls of locks A, C, D
  and F as ordinary ones; the text says there are six keys. Which
  version of the map the booklet was drawn from is unknown.

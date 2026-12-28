# Atic Atac — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Atic Atac 1983 Cassette Inlay Instructions (transcript), https://idpixel.ru/games/a/aticatac/files/AticAtac___Instructions.txt, read 2026-12-27
- Atic Atac — Wikipedia, https://en.wikipedia.org/wiki/Atic_Atac, read 2026-12-27
- Spectrum Computing ZXDB #9305, https://spectrumcomputing.co.uk/entry/9305/ZX-Spectrum/Atic_Atac, read 2026-12-27

## Features

| Feature | Status | Where |
|---|---|---|
| Three playable characters: Knight, Serf (spelt "Surf" on inlay, `SERF` in-game), Wizard | live | `menu_strings` (`$7CF8`), `knight_handler` (`$8E26`), `serf_handler` (`$8DC4`), `wizard_handler` (`$80D2`) |
| Character-specific weapons: Knight's spinning axe, Serf's 8-way sword, Wizard's bouncing fireball | live | `fire_knight_axe` (`$8134`), `fire_serf_sword` (`$8283`), `fire_wizard_ball` (`$814B`) |
| Character-specific secret passages: Knight uses Grandfather Clocks, Serf uses Barrels, Wizard uses Bookcases | confirmed | `secret_passage_handlers` (`$9421`) |
| Keyboard movement (`Q/W/E/R/T` — Left/Right/Down/Up/Fire), Kempston, and Cursor joystick | confirmed | `read_controls` (`$93BE`), `read_cursor_joystick` (`$9398`) |
| Pick up / Drop with `Z` or `SYMBOL SHIFT` (inlay claim) | **differs** | `poll_pickup_key` (`$938B`) only reads `SYMBOL SHIFT` (`$7E` bit 1); keyboard half-row `$FE` (`CAPS SHIFT, Z, X, C, V`) is never read anywhere in the game |
| Pause with `CAPS SHIFT` or `SPACE` (inlay claim) | **differs** | `poll_pause_key` (`$9489`) only reads `SPACE` (`$7E` bit 0); `CAPS SHIFT` is never read |
| Collect the 3 pieces of the Golden Key of A.C.G. and escape through the Main Doors in the Entrance Hall | **differs** (live) | `acg_exit_door_handler` (`$961B`) checks the 3-slot FIFO inventory (`$5E30`–`$5E3B`) in exact order Top (`$8C`), Middle (`$8D`), Bottom (`$8E`); carrying all 3 pieces in any other order leaves the exit door locked |
| Carry up to 3 items at a time (FIFO drop when picking up a 4th) | confirmed | `pickup_item_slot1` (`$9326`), `shift_inventory_fifo` (`$934C`), `drop_inventory_slot3` (`$9358`) |
| Coloured keys (Green, Red, Cyan) unlock matching coloured doors; positions randomised each game | confirmed | `check_door_key` (`$9222`), `randomise_coloured_keys` (`$98D2`), `coloured_key_presets` (`$990C`) |
| Timed doors that open and close automatically; trapdoors that drop the player down a floor | confirmed | `timed_door_open` (`$915F`), `timed_door_closed` (`$917D`), `trapdoor_open` (`$91C5`), `trapdoor_fall_seq` (`$9731`) |
| Roast chicken health meter on the right-hand scroll that strips to a skeleton as health drains | live | `update_chicken_health` (`$8B8A`), `roast_chicken_sprites` (`$C48C`) |
| Food items restore health and respawn periodically | confirmed | `food_pickup_handler` (`$8C63`), `respawn_food` (`$9924`) |
| Three lives; gravestones remain where the player died | live | `player_die` (`$8EA0`), `spawn_gravestone` (`$95A9`), `game_over_screen` (`$8C35`) |
| Boss monsters: Mummy, Dracula, Frankenstein, Hunchback, Devil — cannot be killed by normal weapons | confirmed | `mummy_handler` (`$8862`), `dracula_handler` (`$8906`), `frankenstein_handler` (`$8988`), `hunchback_handler` (`$89ED`), `devil_handler` (`$8AFF`) |
| Special boss counters: Crucifix repels Dracula; Spanner kills Frankenstein; Leaf distracts Mummy | confirmed | `dracula_handler` (`$8906`), `frankenstein_handler` (`$8988`), `mummy_handler` (`$8862`) |
| Multi-floor castle (Attic, upper floors, Ground floor, Cellars/Caverns) | confirmed | `room_list_ptrs` (`$757D`), `room_colour_shape_tbl` (`$A854`), 150 rooms (`$00`–`$95`) plus trapdoor tunnel (`$96`) |
| End-of-game stats: Time, Score, and Percentage Explored | live | `print_end_stats` (`$9641`), `calc_percent_explored` (`$96C9`), `victory_screen` (`$96EC`) |

## Beyond the documentation

Found in the code, not in the manual:

- **Victory screen typo (`CONGRATULATIONT`):** `victory_strings` (`$9710`) ends with `$D4` (`'T' | $80`) instead of `$D3` (`'S' | $80`), printing `CONGRATULATIONT` on escape (confirmed live in `reference/victory.png`).
- **Percentage explored is always odd and capped at 99%:** `calc_percent_explored` (`$96C9`) computes `1 + 2 * floor(visited / 3)` in BCD. Of 150 castle rooms (`$00`–`$95`), Room `$95` (149) is unreachable and Room `$8E` (142) immediately triggers `victory_screen` before `mark_room_visited`, so at most 148 rooms can be marked visited (`1 + 2 * 49 = 99%`).
- **Distinct character inertia/friction:** Wizard stops instantly (`DE=$2020`, `HL=$2020`), Knight has medium friction (`DE=$0303`, `HL=$0707`), and Serf is slippery (`DE=$0101`, `HL=$0707`).
- **Devil destroys treasure:** `devil_handler` (`$8AFF`) deals double damage (`-16` health vs `-8`) and actively hunts and destroys any of the 8 treasure items (`$EB18`–`$EB57`) in its room.
- **Frankenstein Spanner bonus:** Killing Frankenstein with the cyan Spanner awards 1,000 BCD points (`frankenstein_handler`, `$8988`).
- **Mummy guards the Red Key and teleports the Leaf:** The Mummy spawns in the same randomised room as the Red Key (`randomise_coloured_keys`, `$98D2`), patrols until the Red Key is picked up, and teleports the Leaf (`$EAE0`) to Room `$6B` if it reaches it.
- **A.C.G. Key piece 3 is always in Room `$7C` or `$2B`:** `acg_key_presets` (`$94DD`) contains 8 fixed triples; Piece 3 (`$8E`) only ever appears in those two rooms.
- **ROM-driven randomness and sound:** `randomise_timed_doors` (`$94F5`) reads ZX Spectrum ROM `$1000`–`$1FFF` (`< $70`, 43.75% chance) to convert normal doors into timed doors; `sfx_door_rumble` (`$A46E`) streams 48 bytes from ROM `$0000`–`$002F` directly to beeper port `$FE` bit 4.
- **Cut / unused content:** Two complete room shapes (shapes `6` and `7` in `room_shape_descs`, `$A9A6`/`$A9AC`), one unreachable room (Room `$95`), one unreferenced 31-byte moving sprite (`$BB9E`–`$BBBC`), and five small dead-code fragments (`$7CA1`, `$7CA8`, `$9BC1`, `$9F40`, `$9F74`).
- **Hardware quirks:** Every keyboard read writes `OUT ($FD),A` immediately before `IN A,($FE)`, and `dispatch_object` (`$7E7E`) jumps to `$5CB0` (which holds `$E9` = `JP (HL)`).

## Open questions

None remaining for the 48K binary; all 29,957 bytes of code and data are accounted for.

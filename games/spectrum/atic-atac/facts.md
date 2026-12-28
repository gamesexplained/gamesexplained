# Atic Atac — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- **Platform:** Sinclair ZX Spectrum 48K.
- **Release:** 1983, Ultimate Play the Game (Ashby Computers and Graphics Ltd., Ashby-de-la-Zouch).
- **Working image:** `work/Atic Atac (1983)(Ultimate Play The Game).z80` (original 48K release, unmodified).
- **Entry stub:** `entry_point` (`$6000`–`$600C`) executes `DI; LD SP,$5E00; LD A,($5C79); CP $25; NOP; JP $7C19`. Byte `$6009` is `NOP` (`$00`), a patched-out branch after comparing the middle byte of `FRAMES` (`$5C79`) against `$25`.

## Memory layout

| Thing | Where |
|---|---|
| Screen bitmap (24×24 playfield + 8-column Scroll HUD) | `$4000`–`$57FF` |
| Screen colour attributes | `$5800`–`$5AFF` |
| Printer buffer & ROM system variables (`FRAMES` at `$5C78`–`$5C7A`) | `$5B00`–`$5CAF` |
| Indirect jump gadget (`$E9` = `JP (HL)`), target of `dispatch_object` (`$7E7E`) | `$5CB0` |
| Machine stack (grows downward from `$5E00`) | `$5CB1`–`$5DFF` |
| Runtime game variables (room, health, lives, inventory, visited bitmap, score, clock) | `$5E00`–`$5EFF` |
| Entry stub (`entry_point`) | `$6000`–`$600C` |
| Initial object, item, monster, boss, and door template tables (`init_player_slots`..`init_doors_part5`) | `$600D`–`$757C` |
| Room object/door list pointer table (`room_list_ptrs`, 151 × 2 bytes) and packed room lists | `$757D`–`$7C18` |
| Main Z80 program code (9,271 bytes in 24 code runs, plus inline dispatch/lookup tables) | `$7C19`–`$A4BD` |
| Moving sprite pointer table (`moving_sprite_ptrs`), static sprite pointer tables (`static_pixel_ptrs`, `static_attr_ptrs`) | `$A4BE`–`$A69B` |
| Room metadata (`room_colour_shape_tbl` `$A854`, `room_shape_descs` `$A982`), polygon vectors, Scroll HUD tiles/map, custom font (`$BF4C`–`$C123`), roast chicken sprites (`$C48C`), static & moving sprite data | `$A69C`–`$D504` |
| Runtime object, item, monster, boss, and door arrays (copied from `$600D`–`$757C` by `copy_init_tables` `$8D61`) | `$EA90`–`$FFFF` |

### Key runtime variables (`$5E00`–`$5EFF`)

- `$EA91`: Player's current room ID (`$00` = Entrance Hall, `$8E` = Victory Room).
- `$5E1A`: Current room wall colour attribute (low 3 bits = ink colour).
- `$5E28`: Player health (`$F0` = full, `$00` = dead).
- `$5E29`: Displayed chicken health level (smoothly tracks `$5E28` in `update_chicken_health`, `$8B8A`).
- `$5E21`: Remaining lives (starts at 3).
- `$5E30`–`$5E3B`: 3-slot FIFO inventory (4 bytes per slot; item type IDs sit at `$5E32`, `$5E36`, `$5E3A`).
- `$5E40`–`$5E52`: 19-byte visited-room bitfield (1 bit per room, set via self-modifying `SET n,(HL)` in `mark_room_visited`, `$96AF`).
- `$5E54`: Percentage explored (BCD byte computed by `calc_percent_explored`, `$96C9`).
- `$EA90`: Player object record (8 bytes; sprite/state byte at `$EA90`, `>= $31` during death/respawn).

## Timing

- **Frame pacing:** `main_loop` (`$7DC3`) calls `tick_50hz` (`$7EB2`), which monitors the ROM 50 Hz `FRAMES` counter (`$5C78`) and drives the game clock (`update_game_clock`, `$95DA`), animation counters, and frame-rate pacing (`noop_and_pacer`, `$807A`).
- **Main loop order:** Updates player (`dispatch_object`), weapons, active monsters/bosses, room doors (`dispatch_door`), pickups/hazards, chicken health meter (`update_chicken_health`), and active multi-frame sound effects (`sfx_hurt_handler`, `sfx_room_handler`, `sfx_eat_handler`).
- **Indirect object dispatch:** `dispatch_object` (`$7E7E`) looks up the handler in `object_dispatch_table` (`$7EE6`) and executes `JP $5CB0` (which holds `$E9` = `JP (HL)`) rather than `JP (HL)` directly.

## Controls

- **Options menu (`title_menu_loop`, `$7C2F`):** `1` Keyboard, `2` Kempston Joystick (port `$1F`), `3` Cursor Joystick (`read_cursor_joystick`, `$9398`), `4` Knight, `5` Serf, `6` Wizard, `0` Start Game.
- **Keyboard movement (`read_controls`, `$93BE`):** `Q` Left, `W` Right, `E` Down, `R` Up, `T` Fire (plus compatible multi-key row mappings on the top row).
- **Pick up / Drop (`poll_pickup_key`, `$938B`):** Reads port `$7FFE` (`SYMBOL SHIFT`, bit 1) only. Contrary to the 1983 cassette inlay, `Z` is never read; keyboard half-row `$FE` (`CAPS SHIFT, Z, X, C, V`) is never polled anywhere in the binary.
- **Pause (`poll_pause_key`, `$9489`):** Reads port `$7FFE` (`SPACE`, bit 0) only. Contrary to the inlay, `CAPS SHIFT` is never read.
- **Port `$FD` write quirk:** Every keyboard read in the game executes `OUT ($FD),A` immediately before `IN A,($FE)` (11 call sites: `$7C34`, `$7C64`, `$938D`, `$939A`, `$93B3`, `$93CF`, `$948C`, `$9499`, `$94A3`, `$94AD`).

## Graphics

- **Vector room renderer (`draw_vector_room`, `$9BEA`):** Rooms are stored as polygon vertex lists (13 shapes in `room_shape_descs`, `$A982`, referencing `room_vectors_part1` `$A9D0` and `room_vectors_part2` `$BD7E`) drawn by a fixed-point line drawer (`draw_line`, `$9C79`, using `div_slope_16`, `$A379`).
- **8-orientation dihedral static sprite blitters (`draw_static_pixels` `$9962`, `draw_static_attrs` `$9980`):** Doors, secret passages, and room ornaments are stored once and blitted in any of 8 rotations/reflections via jump tables `static_pixel_blitters_tbl` (`$9970`) and `static_attr_blitters_tbl` (`$9985`), with `select_combine_opcode` (`$9D19`) self-modifying a `NOP`/`OR`/`XOR` opcode in the blitter loop.
- **Interleaved XOR moving-sprite engine (`interleaved_xor_loop`, `$9E9B`):** Erases the old sprite and draws the new sprite scanline-by-scanline to minimise flicker, using a self-modifying `JR` into an unrolled 7-step preshift chain (`preshift_xor_blitters`, `$9ECE`).
- **Roast Chicken health meter (`update_chicken_health`, `$8B8A`):** Slices the roast chicken sprite (`$C48C`/`$C48D`) against the underlying skeleton (`$C543`) by `health >> 3` (`$00`..`$F0`), stripping meat from top to bottom as health falls.
- **Scroll HUD (`draw_scroll_hud` `$A219`, `colour_scroll_hud` `$A240`):** Built from 8×8 tiles (`scroll_hud_tiles` `$B03A`, `scroll_hud_tilemap` `$B32A`). Its ink colour is set to the bitwise complement of the current room wall colour (`$5E1A ^ 7`), falling back to bright green (`$44`) if the complement would be black or blue.
- **Custom 8×8 font (`custom_font_punct_digits` `$BF4C`, `custom_font_letters` `$C000`):** Covers ASCII `$20`–`$5A`, remapping `#` to `:`, `$` to `%`, and `%` to `©`.

## Mechanics

### Playable characters

| Character | Handler | Inertia (`BC`, `DE`, `HL`) | Weapon | Secret passage |
|---|---|---|---|---|
| **Wizard** | `wizard_handler` (`$80D2`) | `BC=$2020`, `DE=$2020`, `HL=$2020` (instant stop, zero inertia) | Bouncing cyan/white fireball (`$34`–`$37`, `fire_wizard_ball`) | Bookcases (`$B9`, `secret_passage_handlers` `$9428`) |
| **Knight** | `knight_handler` (`$8E26`) | `BC=$2020`, `DE=$0303`, `HL=$0707` (medium friction 3/16) | Spinning red axe (`$40`–`$47`, `fire_knight_axe`) | Grandfather Clocks (`$B2`, `$942F`) |
| **Serf** | `serf_handler` (`$8DC4`) | `BC=$2020`, `DE=$0101`, `HL=$0707` (low friction 1/16, slippery) | 8-way yellow sword (`$38`–`$3F`, `fire_serf_sword`) | Barrels (`$BC`, `$9421`) |

### Inventory and A.C.G. Key exit rule

- Inventory (`$5E30`–`$5E3B`) is a 3-slot FIFO queue (`pickup_item_slot1` `$9326`, `shift_inventory_fifo` `$934C`, `drop_inventory_slot3` `$9358`). Picking up an item pushes it into slot 1 (`$5E32`), shifts slots 1→2 and 2→3, and drops the old slot 3 item on the floor.
- `acg_exit_door_handler` (`$961B`) unlocks the Main Doors in Room `$00` **only** when `$5E32 == $8C` (Top), `$5E36 == $8D` (Middle), and `$5E3A == $8E` (Bottom) in that exact order (*live verified*). Players must therefore pick up Bottom (`$8E`), then Middle (`$8D`), then Top (`$8C`)—or drop and re-pick pieces to reorder them.

### Boss monsters

All bosses retreat when the player is dying or respawning (`boss_move_or_retreat`, `$89BB`, when `$EA90 >= $31`), while regular monsters explode (`monster_bounce_and_draw`, `$853F`).

- **Mummy (`mummy_handler`, `$8862`, sprites `$70`–`$73`):** Spawns in the same randomised room as the Red Key (`$EAC8`, set in `randomise_coloured_keys`, `$98D2`). Patrols until the Red Key is picked up, then chases the player. If the Leaf (`$EAE0`) is in the room, the Mummy walks to it and teleports the Leaf to Room `$6B`.
- **Dracula (`dracula_handler`, `$8906`, sprites `$7C`–`$7F`):** Flees if the player carries the yellow Crucifix (`$468A`). When off-screen, teleports to a random rectangular room (`get_room_shape` `< 3`).
- **Frankenstein (`frankenstein_handler`, `$8988`, sprites `$74`–`$77`):** Explodes and awards **1,000 BCD points** if touched while the player carries the cyan Spanner (`$458B`).
- **Hunchback (`hunchback_handler`, `$89ED`, sprites `$78`–`$7B`):** Invulnerable chaser dealing standard `-8` health damage.
- **Devil (`devil_handler`, `$8AFF`, sprites `$9C`–`$9F`):** Deals double damage (`-16` health via `boss_drain_health`, `$8A15`), and actively hunts and destroys any of the 8 treasure items (`$EB18`–`$EB57`) in its room.

### Castle topology, percentage explored, and victory screen

- `room_list_ptrs` (`$757D`) indexes 151 rooms: 150 castle rooms (`$00`–`$95`) plus the trapdoor fall tunnel (`$96`, `tunnel_vector_data` `$97A9`).
- Static graph traversal from Room `$00` (following all doors, secret passages, and trapdoors) reaches **149 of 150 rooms (`$00`–`$94`)**. **Room `$95` (149, list ptr `$7C17`) is completely unreachable.**
- Entering Room `$8E` (142, beyond the A.C.G. exit doors) immediately invokes `victory_screen` (`$96EC`) before `mark_room_visited` (`$96AF`) runs.
- `calc_percent_explored` (`$96C9`) counts set bits in `$5E40`–`$5E52` and computes `1 + 2 * floor(visited / 3)` in BCD. The displayed percentage is therefore **always odd** and capped at **99%** (`1 + 2 * 49 = 99%` for 148 visited rooms).
- `victory_strings` (`$9710`) ends with `$D4` (`'T' | $80`) instead of `$D3` (`'S' | $80`), printing `CONGRATULATIONT` / `YOU HAVE ESCAPED` (*live verified* in `reference/victory.png`).

### Randomisation

- **A.C.G. Key (`randomise_acg_key`, `$94B6`):** Picks 1 of 8 fixed room triples from `acg_key_presets` (`$94DD`). Piece 3 (`$8E`, Bottom) is always placed in either Room `$7C` or Room `$2B`.
- **Coloured Keys (`randomise_coloured_keys`, `$98D2`):** Picks 1 of 8 candidate rooms for each key from `coloured_key_presets` (`$990C` Green, `$9914` Red + Mummy, `$991C` Cyan).
- **Timed Doors (`randomise_timed_doors`, `$94F5`):** Reads bytes from ZX Spectrum ROM `$1000`–`$1FFF`; values `< $70` (112/256 = 43.75%) convert normal doors into timed doors.

### Cut content and dead code

- **Unused room shapes:** Shapes `6` and `7` in `room_shape_descs` (`$A9A6`, `$A9AC`) have complete vertex tables (`$AB9D`, `$AC96`) but are never referenced by any entry in `room_colour_shape_tbl` (`$A854`).
- **Unreachable room:** Room `$95` (149).
- **Unreferenced moving sprite:** A 31-byte moving sprite at `$BB9E`–`$BBBC` (height 15) is never indexed by `moving_sprite_ptrs` (`$A4BE`).
- **Dead-code fragments:** `unused_flash_set` (`$7CA1`–`$7CA3`), `unused_flash_res` (`$7CA8`–`$7CAA`), `unused_down_hl` (`$9BC1`–`$9BD1`, a complete 17-byte `DOWN_HL` screen-address stepper), `unused_sprite_stub1` (`$9F40`–`$9F49`), and `unused_sprite_stub2` (`$9F74`–`$9F7F`).

## Data tables

- `init_player_slots`..`init_doors_part5` (`$600D`–`$757C`): Initial object, item, food, fire, monster, boss, and door tables copied to `$EA90`–`$FFFF` on new game.
- `room_list_ptrs` (`$757D`–`$76A8`) & `room_lists_part1`/`room_lists_part2` (`$76A9`–`$7C18`): Per-room lists of static ornaments and doors.
- `room_colour_shape_tbl` (`$A854`–`$A981`): 2 bytes per room (wall attribute, shape index 0–12).
- `room_shape_descs` (`$A982`–`$A9CF`): 13 × 6-byte descriptors (bounding box + vector list pointer).
- `acg_key_presets` (`$94DD`) and `coloured_key_presets` (`$990C`): Fixed randomisation tables for the A.C.G. key pieces and coloured keys.
- `moving_sprite_ptrs` (`$A4BE`–`$A5FF`), `static_pixel_ptrs` (`$A600`–`$A64D`), `static_attr_ptrs` (`$A64E`–`$A69B`): Sprite pointer tables.

## Sound

All sound is 1-bit ZX Spectrum beeper audio on port `$FE` bit 4 (with no title music):

- `play_beeper_tone` (`$A3A8`): Core tone generator.
- `sfx_pickup_drop` (`$A3BD`), `sfx_footsteps` (`$A3C7`), `sfx_spawn_pulse` (`$A3E0`), `sfx_hurt_handler` (`$A3EF`), `sfx_room_handler` (`$A408`), `sfx_axe_throw` (`$A41B`), `sfx_sword_throw` (`$A427`), `sfx_fireball_cast` (`$A438`), `sfx_explosion` (`$A445`), `sfx_materialise` (`$A45F`), `sfx_eat_handler` (`$A48B`, pitches at `sfx_eat_pitches` `$A4A0`), `sfx_wall_bounce` (`$A4B0`).
- `sfx_door_rumble` (`$A46E`): Streams 48 bytes directly from ZX Spectrum ROM `$0000`–`$002F` to port `$FE` bit 4 to synthesize the creaking/rumbling door noise.

## The listing's error rate

Checked with an independent cold-briefed checker (`kit/skills/core/60-verify/checker.md`) on a 60-comment random sample (`sample-1983`, seed `1983`, out of 251 comments):

- **Findings:** 2 of 60 marked `wrong-detail` (`$7400` `init_doors_part5` stated runtime start `$FE80` instead of `$FE83`; `$76A9` `room_lists_part1` stated rooms `$00`–`$67` instead of `$00`–`$6A` plus the start of `$6B`). Both held against the code.
- **Estimated error rate:** 3.3% (95% Wilson interval: 0.9%–11.4%; sure minimum across all 251 comments: 2/251 = 0.8%).
- **Fixes applied:** Corrected `$7400` and `$76A9`, plus the three neighbouring boundary comments (`$6C5D`, `$7000`, `$7AA9`), and rebuilt `symbols.json` and `listing.json`.

## Live tests

Run via `work/verify_live.py` against ZEsarUX 13.0 (`work/reports/live_verify.txt`):

1. **Victory screen & odd percentage (`$8E`):** Poked `$EA91 = $8E` from `work/play-knight.sna`; `victory_screen` (`$96EC`) fired immediately, `$5E54` computed `$01` (BCD `01%`), and screen capture (`reference/victory.png`) confirmed the literal white text `CONGRATULATIONT` / `YOU HAVE ESCAPED` with `TIME 000:01`, `SCORE 000000`, `% 01` in bright cyan.
2. **Play state & health meter (`$5E28`/`$5E29`):** Confirmed initial room `$00`, health `$F0`, lives `3`; poking `$5E28 = $30` persisted while `$5E29` began stepping down toward `$30`.
3. **Game over (`$5E21`/`$5E28`):** Poking lives = `0` and health = `1` triggered `game_over_screen` (`$8C35`) within 40 frames (`work/gameover.png`).
4. **A.C.G. Exit Door exact inventory order (`$961B`):** On Room `$00` exit door (runtime address `$FFD0`), loading inventory in reverse order (`$8E, $8D, $8C`) left door flag `$48` (bit 3 blocked = True); loading exact order (`$8C, $8D, $8E`) cleared bit 3 to `$40` (blocked = False).

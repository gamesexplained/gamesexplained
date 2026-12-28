# Atic Atac — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. The second half,
from "Evidence" on, says how the claims were tested.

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
| Initial object, item, monster, boss, and door template tables (`init_player_slots`..`special_passages`) | `$600D`–`$757C` |
| Room object/door list pointer table (`room_list_ptrs`, 151 × 2 bytes) and packed room lists | `$757D`–`$7C18` |
| Main Z80 program code (9,271 bytes in 24 code runs, plus inline dispatch/lookup tables) | `$7C19`–`$A4BD` |
| Moving sprite pointer table (`moving_sprite_ptrs`), static sprite pointer tables (`static_pixel_ptrs`, `static_attr_ptrs`) | `$A4BE`–`$A69B` |
| Room metadata (`room_colour_shape_tbl` `$A854`, `room_shape_descs` `$A982`), polygon vectors, Scroll HUD tiles/map, custom font (`$BF4C`–`$C123`), health meter sprites (`$C48C`), static & moving sprite data | `$A69C`–`$D504` |
| Runtime object, item, monster, boss, and door arrays (copied from `$600D`–`$757C` by `copy_init_tables` `$8D61`) | `$EA90`–`$FFFF` |

### Key runtime variables (`$5E00`–`$5EFF`)

- `$EA91`: Player's current room ID (`$00` = Entrance Hall, `$8E` = Victory Room).
- `$5E1A`: Current room wall colour attribute (low 3 bits = ink colour).
- `$5E28`: Player health (`$F0` = full, `$00` = dead).
- `$5E29`: The health level last drawn. `update_chicken_health` (`$8B8A`) redraws every row between it and `$5E28` in one call.
- `$5E21`: Spare lives. Starts at 3, so there are four goes.
- `$5E30`–`$5E3B`: 3-slot FIFO inventory (4 bytes per slot; item type IDs sit at `$5E32`, `$5E36`, `$5E3A`).
- `$5E40`–`$5E52`: 19-byte visited-room bitfield (1 bit per room, set via self-modifying `SET n,(HL)` in `mark_room_visited`, `$96AF`).
- `$5E54`: Percentage explored (BCD byte computed by `calc_percent_explored`, `$96C9`).
- `$EA90`: Player object record (8 bytes; sprite/state byte at `$EA90`, `>= $31` during death/respawn).

## Timing

- **Frame pacing:** `main_loop` (`$7DC3`) calls `tick_50hz` (`$7EB2`), which monitors the ROM 50 Hz `FRAMES` counter (`$5C78`) and drives the game clock (`update_game_clock`, `$95DA`), animation counters, and frame-rate pacing (`noop_and_pacer`, `$807A`).
- **Main loop order:** Updates player (`dispatch_object`), weapons, active monsters/bosses, room doors (`dispatch_door`), pickups/hazards, chicken health meter (`update_chicken_health`), and active multi-frame sound effects (`sfx_hurt_handler`, `sfx_room_handler`, `sfx_eat_handler`).
- **Indirect object dispatch:** `dispatch_object` (`$7E7E`) looks up the handler in `object_dispatch_table` (`$7EE6`) and executes `JP $5CB0` (which holds `$E9` = `JP (HL)`) rather than `JP (HL)` directly.

## Controls

- **Options menu (`title_menu_loop`, `$7C2F`):** `1` Keyboard, `2` Kempston Joystick (port `$1F`), `3` Cursor Joystick (`read_cursor_joystick`, `$9398`), `4` Knight, `5` Wizard, `6` Serf, `0` Start Game.
- **Keyboard movement (`read_controls`, `$93BE`):** `Q` Left, `W` Right, `E` Down, `R` Up, `T` Fire (plus compatible multi-key row mappings on the top row).
- **Pick up / Drop (`poll_pickup_keys`, `$938B`):** Loads A with `$7E` and reads port `$7EFE`. Bits 0 and 7 of `$7E` are both clear, so one read covers two half-rows at once: bit 1 is `SYMBOL SHIFT` on one and `Z` on the other. Both work, as the inlay says.
- **Pause (`poll_pause_keys`, `$9489`):** The same two half-rows. Bit 0 is `SPACE` on one and `CAPS SHIFT` on the other. Both work.
- **Port `$FD` write quirk:** Every keyboard read in the game executes `OUT ($FD),A` immediately before `IN A,($FE)` (10 call sites: `$7C34`, `$7C64`, `$938D`, `$939A`, `$93B3`, `$93CF`, `$948C`, `$9499`, `$94A3`, `$94AD`).

## Graphics

- **Vector room renderer (`draw_vector_room`, `$9BEA`):** Rooms are stored as polygon vertex lists (13 shapes in `room_shape_descs`, `$A982`, referencing the vertex and line lists from `$A9D0` and `$BD7E`) drawn by a fixed-point line drawer (`draw_line`, `$9C79`, using `div_slope_16`, `$A379`).
- **8-orientation dihedral static sprite blitters (`draw_static_pixels` `$9962`, `draw_static_attrs` `$9980`):** Doors, secret passages, and room ornaments are stored once and blitted in any of 8 rotations/reflections via jump tables `static_pixel_blitters_tbl` (`$9970`) and `static_attr_blitters_tbl` (`$9985`), with `select_combine_opcode` (`$9D19`) self-modifying a `NOP`/`OR`/`XOR` opcode in the blitter loop.
- **Interleaved XOR moving-sprite engine (`interleaved_xor_loop`, `$9E9B`):** Erases the old sprite and draws the new sprite scanline-by-scanline to minimise flicker, using a self-modifying `JR` into an unrolled 7-step preshift chain (from `erase_aligned`, `$9ECE`).
- **Roast Chicken health meter (`update_chicken_health`, `$8B8A`):** Slices the roast chicken sprite (`roast_chicken`, `$C542`) against the underlying skeleton (`chicken_bones`, `$C48C`) by `health >> 3` (`$00`..`$F0`), stripping meat from top to bottom as health falls.
- **Scroll HUD (`draw_scroll_hud` `$A219`, `colour_scroll_hud` `$A240`):** Built from 8×8 tiles (`scroll_hud_tiles` `$B03A`, `scroll_hud_tilemap` `$B32A`). Its ink colour is set to the bitwise complement of the current room wall colour (`$5E1A ^ 7`), falling back to bright green (`$44`) if the complement would be black or blue.
- **Custom 8×8 font (`custom_font`, `$BF4C`):** Covers ASCII `$20`–`$5A`, remapping `#` to `:`, `$` to `%`, and `%` to `©`.

## Mechanics

### Playable characters

| Character | Handler | Inertia (`BC`, `DE`, `HL`) | Weapon | Secret passage |
|---|---|---|---|---|
| **Wizard** | `wizard_handler` (`$80D2`) | `BC=$2020`, `DE=$2020`, `HL=$2020` (instant stop, zero inertia) | Bouncing cyan/white fireball (`$34`–`$37`, `fire_wizard_ball`) | Bookcases (`wizard_bookcase_handler`, `$9428`) |
| **Knight** | `knight_handler` (`$8E26`) | `BC=$2020`, `DE=$0303`, `HL=$0707` (medium friction 3/16) | Spinning red axe (`$40`–`$47`, `fire_knight_axe`) | Grandfather Clocks (`knight_clock_handler`, `$942F`) |
| **Serf** | `serf_handler` (`$8DC4`) | `BC=$2020`, `DE=$0101`, `HL=$0707` (low friction 1/16, slippery) | 8-way yellow sword (`$38`–`$3F`, `fire_serf_sword`) | Barrels (`serf_barrel_handler`, `$9421`) |

`BC` is the acceleration, 32 for all three: each reaches top speed in one update. `DE` is the drag after
the key is let go. The knight and the serf also load `HL` with `$0707`, push it, pop it and never use it.
The values were measured with the game's own code running (`test_play.js` compares every update).

### Inventory and A.C.G. Key exit rule

- Inventory (`$5E30`–`$5E3B`) is a 3-slot FIFO queue (`pickup_item_slot1` `$9326`, `shift_inventory_fifo` `$934C`, `drop_inventory_slot3` `$9358`). Picking up an item pushes it into slot 1 (`$5E32`), shifts slots 1→2 and 2→3, and drops the old slot 3 item on the floor.
- `acg_exit_door_handler` (`$961B`) unlocks the Main Doors in Room `$00` **only** when `$5E32 == $8C` (Top), `$5E36 == $8D` (Middle), and `$5E3A == $8E` (Bottom) in that exact order (*live verified*). Players must therefore pick up Bottom (`$8E`), then Middle (`$8D`), then Top (`$8C`)—or drop and re-pick pieces to reorder them.

### Boss monsters

All bosses retreat when the player is dying or respawning (`boss_move_or_retreat`, `$89BB`, when `$EA90 >= $31`), while regular monsters explode (`monster_bounce_and_draw`, `$853F`).

- **Mummy (`mummy_handler`, `$8862`, sprites `$70`–`$73`):** Spawns in the same randomised room as the Red Key (`$EAC8`, set in `randomise_coloured_keys`, `$98D2`). Patrols until the Red Key is picked up, then chases the player. If the Leaf (`$EAE0`) is in the room, the Mummy walks to it and teleports the Leaf to Room `$6B`.
- **Dracula (`dracula_handler`, `$8906`, sprites `$7C`–`$7F`):** Flees if the player carries the yellow Crucifix (`$468A`). When off-screen, teleports to a random rectangular room (`get_room_shape` `< 3`).
- **Frankenstein (`frankenstein_handler`, `$8988`, sprites `$74`–`$77`):** Explodes and awards **1,000 points**, then the 155 of any monster burst, if touched while the player carries the cyan Spanner (`$458B`).
- **Hunchback (`hunchback_handler`, `$89ED`, sprites `$78`–`$7B`):** Invulnerable chaser dealing standard `-8` health damage.
- **Devil (`devil_handler`, `$8AFF`, sprites `$9C`–`$9F`):** Deals double damage (`-16` health via `boss_drain_16`, `$8A15`), and actively hunts and destroys any of the 8 treasure items (`$EB18`–`$EB57`) in its room.

### Castle topology, percentage explored, and victory screen

- `room_list_ptrs` (`$757D`) indexes 151 rooms: 150 castle rooms (`$00`–`$95`) plus the trapdoor fall tunnel (`$96`, `shaft_points` `$97A9`).
- Static graph traversal from Room `$00` (following all doors, secret passages, and trapdoors) reaches **149 of 150 rooms (`$00`–`$94`)**. **Room `$95` (149, list ptr `$7C17`) is completely unreachable.**
- Entering Room `$8E` (142, beyond the A.C.G. exit doors) immediately invokes `victory_screen` (`$96EC`) after `mark_room_visited` (`$96AF`) has marked it, so Room 142 counts.
- `calc_percent_explored` (`$96C9`) counts set bits in `$5E40`–`$5E52` and computes `1 + 2 * floor(visited / 3)` in BCD. The displayed percentage is therefore **always odd** and capped at **99%** (`1 + 2 * 49 = 99%`, reached at 147 rooms; 149 can be visited).
- `victory_caption` (`$9710`) ends with `$D4` (`'T' | $80`) instead of `$D3` (`'S' | $80`), printing `CONGRATULATIONT` / `YOU HAVE ESCAPED` (*live verified* in `reference/victory.png`).

### Randomisation

- **A.C.G. Key (`randomise_acg_key`, `$94B6`):** Picks 1 of 8 fixed room triples from `acg_key_presets` (`$94DD`). Piece 3 (`$8E`, Bottom) is always placed in either Room `$7C` or Room `$2B`.
- **Coloured Keys (`randomise_coloured_keys`, `$98D2`):** Picks 1 of 8 candidate rooms for each key from `green_key_rooms` (`$990C`), `red_key_rooms` (`$9914`, with the Mummy) and `cyan_key_rooms` (`$991C`). The Yellow Key is always in Room 102.
- **One number places five things:** `randomise_acg_key` and `randomise_coloured_keys` both take the low three bits of the low byte of `FRAMES`, and the clock does not advance between them. The three pieces, the Green Key and the Red Key with its Mummy therefore share one index, and seeing one of them gives the others. The Cyan Key takes three bits of the middle byte of `FRAMES`, which changes about every five seconds. The table is under "Shared key index".
- **Timed Doors (`randomise_timed_doors`, `$94F5`):** Reads bytes from one of sixteen pages of the ZX Spectrum ROM from `$1000`; values `< $70` convert normal doors into timed doors. Depending on the page, 57 to 92 of the 120 candidate doors change.

### Cut content and dead code

- **Unused room shapes:** Shapes `6` and `7` in `room_shape_descs` (`$A9A6`, `$A9AC`) have complete vertex tables (`$AB9D`, `$AC96`) but are never referenced by any entry in `room_colour_shape_tbl` (`$A854`).
- **Unreachable room:** Room `$95` (149).
- **Unreferenced moving sprite:** A 31-byte moving sprite at `$BB9E`–`$BBBC` (height 15) is never indexed by `moving_sprite_ptrs` (`$A4BE`).
- **Dead-code fragments:** `unused_flash_set` (`$7CA1`–`$7CA3`), `unused_flash_res` (`$7CA8`–`$7CAA`), `unused_down_hl` (`$9BC1`–`$9BD1`, a complete 17-byte `DOWN_HL` screen-address stepper), `unused_sprite_stub1` (`$9F40`–`$9F49`), and `unused_sprite_stub2` (`$9F74`–`$9F7F`).

- **Drawings with a wrong height:** the Serf's diagonal sword (frame 57, `$BA14`) says 12 rows and has 13; the last row of its hilt (`sword_pommel`) is never drawn. A food sprite (frame 84, `$C219`) says 18 rows and has 16, so its top two rows come from the sprite after it.
- **Unused flash code and clock check:** see `entry_point` above and the two `unused_flash_*` fragments.

## Data tables

- `init_player_slots`..`special_passages` (`$600D`–`$757C`): Initial object, item, food, fire, monster, boss, and door tables copied to `$EA90`–`$FFFF` on new game.
- `room_list_ptrs` (`$757D`–`$76A8`) & `room_contents` (`$76A9`–`$7C18`): Per-room lists of static ornaments and doors.
- `room_colour_shape_tbl` (`$A854`–`$A981`): 2 bytes per room (wall attribute, shape index 0–12).
- `room_shape_descs` (`$A982`–`$A9CF`): 13 × 6-byte descriptors (bounding box + vector list pointer).
- `acg_key_presets` (`$94DD`) and `green_key_rooms` (`$990C`) onward: Fixed randomisation tables for the A.C.G. key pieces and coloured keys.
- `moving_sprite_ptrs` (`$A4BE`–`$A5FF`), `static_pixel_ptrs` (`$A600`–`$A64D`), `static_attr_ptrs` (`$A64E`–`$A69B`): Sprite pointer tables.

## Sound

All sound is 1-bit ZX Spectrum beeper audio on port `$FE` bit 4 (with no title music):

- `play_beeper_tone` (`$A3AA`): Core tone generator.
- `sfx_pickup` and `sfx_drop` (`$A3BD` on), `sfx_footsteps` (`$A3C7`), `sfx_spawn_pulse` (`$A3E0`), `sfx_hurt_handler` (`$A3EF`), `sfx_room_handler` (`$A408`), `sfx_axe_throw` (`$A41B`), `sfx_sword_throw` (`$A427`), `sfx_fireball_cast` (`$A438`), `sfx_explosion` (`$A445`), `sfx_materialise` (`$A45F`), `sfx_eat_handler` (`$A48B`, pitches at `sfx_eat_pitches` `$A4A0`), `sfx_wall_bounce` (`$A4B0`).
- `sfx_door_rumble` (`$A46E`): Streams 48 bytes directly from ZX Spectrum ROM `$0000`–`$002F` to port `$FE` bit 4 to synthesize the creaking/rumbling door noise.

## Shared key index

The low three bits of `FRAMES` at the start of a game, and what they place (room numbers in decimal):

| Bits | Top | Middle | Bottom | Green | Red + Mummy |
|---|---|---|---|---|---|
| 0 | 129 | 69 | 124 | 5 | 23 |
| 1 | 133 | 73 | 43 | 6 | 19 |
| 2 | 106 | 59 | 124 | 7 | 9 |
| 3 | 105 | 113 | 43 | 109 | 13 |
| 4 | 103 | 133 | 124 | 37 | 137 |
| 5 | 104 | 127 | 43 | 36 | 135 |
| 6 | 77 | 115 | 124 | 35 | 128 |
| 7 | 23 | 16 | 43 | 34 | 133 |

`test_play.js` starts the game's own code with each of the eight values and reads the rooms back.

## Evidence

At $6000 the game moves SP to $5E00 and uses $5E00 upward for settings and state. X is byte three and Y byte four of a record at IX. Its first byte selects both a handler and an illustration. $8D61 copies $600D–$757C to $EA90–$FFFF. The first three slots are hero, projectile and sound. $EAA8 starts the other eight-byte records. $EE60 starts eight larger slots, 16 bytes each. $EEE0 starts scenery pairs. The table at $757D maps a room to its zero-ended list of pointers to those pairs in the template. Subtract $757D for the live address, adding eight if the first face belongs to another room. $7E90 jumps through $5CB0, a JP (HL) byte. No inline call arguments found.

### Input and sound census

| Ports | Sites and effect |
| --- | --- |
| $FE input | $7C36 and $7C66 read number rows. $938F reads action. $939C and $93B5 read cursor controls. $93D1 reads QWERT. $948E, $949B, $94A5 and $94AF implement pause. |
| $FD output | Each keyboard scan above first outputs its row selector on $FD. The purpose of these writes on external hardware is unknown. |
| $1F input | $93C9 complements Kempston bits to match the active-low keyboard convention. |
| $FE output | $80B1 clears border and sound. $A3AC and $A3B4 alternate speaker levels. $A47C plays the door noise with bits from ROM. |

### Text

$A1F3 takes an attribute byte then glyphs with bit seven on the final character. $A1D3 indexes eight-row glyphs from $BE4C for the menu. Space is $20, copyright $25, digits $30–$39 and capitals $41–$5A. $BFCC is the same digit region addressed from zero. $B03A is a separate scroll font, indexed by $B32A. $96AF marks a visited room with a patched bit instruction. $96C9 counts set bits across 19 bytes in groups of three.

### Castle and end conditions

Walk the zero-ended lists at the 150 pointers from $757D. Their 546 references select faces of 274 pairs. For each room, use the first side if it matches and otherwise the second, even if neither matches. Room 10's list at $7739 references $72BD, whose room bytes are 0 and 11. Omitting that reference removes a cyan decoration at the foot of the room.

For each character, start at room zero and follow types 1–3, 8–15, 24, 25, 36 and the class-specific type (16 knight, 23 wizard, 26 serf). Take the opposite face's room number. Each search reaches 0 through 148 including escape 142. Treat locks as accessible and allow trapdoors to open. This measures connectivity, not the existence of a single walk collecting everything. Room 149 has an empty list. The fall uses style 150, which has no list. $9774 fills each of eleven rings from its inner neighbour. $94DD holds eight triples of room ids. The final member alternates 124 and 43.

$961B compares the three type bytes, newest first, against $8C, $8D and $8E. $92F5 and $93E3 both drop the oldest slot before shifting the remaining two. $96C9 returns 1 plus twice the number of complete triples of visited rooms, modulo 100 on the display. 147–149 all give 99. The line starting at $9710 ends in $D4, which draws the capital T at $C0EC. The escape screen reads CONGRATULATIONT.

### Drawing and play

The jump table at $7EE6 dispatches by picture number. The shape directory at $A4BE starts at one, running to 161. Blank pictures are shared. The data following the twelfth row of picture 57 at $BA14 completes the hilt. $BB9E fits a 15-row shape but has no directory entry. Picture 84 at $C219 reads four bytes into the following one at $C23A. Both lengths come from the stored height.

The hero has 240 energy, three reserves and one projectile slot. On release from speed 32 the knight, wizard and serf coast 5, 0 and 16 pixels. Drag is 3, 32 and 1. Discard the fractional part each update. $8E78 charges energy on every fast player call while the low four pass bits are zero. $8C63 restores up to 64 and $8ED7 takes 32. $9924 advances a food pointer once per 512 passes. A replenishment requires a consumed item outside the current room.

A no-input run from play.sna reached $9443 three times, then $8C35 at 01:29 on the display and $7C29 to restart. The beeper alternates output bit 4 at $A3AC and $A3B4. Door movement reads ROM bytes $1000–$2011 and door sound reads $0000–$002F. The port uses predicates for the former and the 48 click bytes for the latter from ZEsarUX 13.0's 48.rom. Its hash is in port/game.js.

### Repeatable comparisons

Run `node games/spectrum/atic-atac/test_play.js` from the repository root. The test extracts the published JavaScript shared by the pages. It runs the Spectrum kit CPU on the committed listing, supplying the ROM data described above. Compare $4000–$5AFF, pass, first-paint, room limits, action, energy, inventory, clock, visit and object state at deterministic boundaries. The test supplies the values read by LD A,R and advances FRAMES externally. This isolates the rules from the browser scheduler.

Each of the three characters gets 480 fast updates plus a room pass every second update. The script compares the full menu, 150 room entries, first passes outside the terminal, all eight transforms of one door, 128 falling steps, all 64 triples including repeated pieces and spaces, 153 bit counts, 482 chicken changes, pickup, ejection, empty drops, success and failure. Separate browser-style frame runs exercise all three characters through pause, loss and restart. The live browser uses a generated sequence for R and an estimated time per object pass. The comparisons do not establish cycle accuracy or every interaction of the five residents.

After building, run `node games/spectrum/atic-atac/atic-browser.js _site` with the kit Chromium, or append `--chromium /usr/bin/chromium`. The browser test compares ink and paper against the captured menu and loading picture and exercises the pages at desktop and touch widths.

Further checks dispatch all five permanent residents in their own rooms from three starting conditions each, including contact and carried items. Each trial runs up to 28 updates. Three timed effects run through their clearing steps, including the meal counter underflow. The door test tries five variants of 17 face types, using the listing's own handler table. The key type and colour, character and door phase decide passage. Two controlled runs move out of room 0 with Q and E and stay in step for 22 updates after each crossing. Both reach the expected neighbour (25 and 7 respectively). For each class the connectivity check uses the original room lists.

$986A rotates the flags byte left three places and masks with six. Bits six and seven select one of four arrival vectors from $9883. The facing bit used by the artwork's reflection can differ even where the arrival vector is the same. Class passage pairs occur six times for the knight, five for the wizard and five for the serf. The red key and mummy share a room byte chosen at $98D2. The first two example seeds give rooms 23 and 19. The code does not tell us whether sharing the decoration between rooms 10 and 11 was intentional.

### Reading the castle map backwards

The comparison on Rooms counts crossings, ignoring time, food, inventory and the cost of unlocking coloured doors. Breadth-first search begins again for each hero. The live room lists can contain timed replacements 32 through 35 for ordinary doors. Treat both phases as traversable. The landing face 27 of a trap is not an ascent. Exclude escape 142 and the unused 149. All other rooms can reach 0 and be reached from it by each character, so every offered pair is connected. Ties use list order. In 10 to 22 the wizard uses the bookcase directly. The knight visits 9 and 23. The serf passes 9, 8, 6, 5, 4, 3, 2, 24 and 23. Going via 11 through 21 instead costs twelve crossings. In the reverse direction from 101 to 33 the serf can go via 27, 26, 6, 8, 138, 35 and 34. The other two take twelve crossings.

test_play.js takes both drops from 33 to 3 and 3 to 101 through the original open-trap test at $91C5, stopping before the 128-frame loop and resuming at $9771. The shaft visuals are tested separately. These are controlled landings, not a walkthrough. The test also reads the three object rooms after each original start with the low clock byte set to 0 through 7. The teeth and middle columns each contain eight distinct places. The bow occurs four times apiece in 124 and 43. The eighth set puts the teeth in 23 and the middle in 16.

To compare the vampire with and without the cross, the test sets the knight at (44,104) or (132,104) and the vampire at (88,104) in room 109. It dispatches $EEA0 through $7E7E 28 times with the first slot empty and again with $8A and colour 70 there. At each step the full resident record matches, with X moving one pixel towards the knight without the cross and one away with it. No other actor runs.

[Tim Child, How Knightmare Began](https://www.knightmare.com/backstage/history/part-1.html) names both Atic Atac and Dragontorc, the wellways he borrowed for the pilot, the David Rowe backdrops, the weather presenter technique and the blindfold. [CRASH 51](https://www.crashonline.org.uk/51/ultimate.htm) describes the family company and quotes Chris on testing with friends. [CRASH 2](https://www.crashonline.org.uk/02/atic.htm) lists three lives and recounts using dropped objects as landmarks.

### Five floors on a grid

Leave out stairs, trapdoors, passages and the ACG door, and the remaining doorways split the rooms into five groups, one per floor. Within a group each doorway's side fixes the neighbour's position, and the positions agree on a square grid 168 pixels apart. Room 102 is the exception: its four doors put it half a room off the grid, between the row holding 91 and 92 and the row holding 95 and 96. Trapdoors give the order of the floors, top to bottom: 117's, 127's, 0's, 86's, 48's. Four pairs of rooms take the same position: 44 and 119, 42 and 121, 25 and 38, 28 and 73. Room 113 is a staircase joining 112 on the entrance floor to 114 on the bottom floor, and is drawn with the latter. test_play.js checks the plans on Rooms against every ordinary doorway.

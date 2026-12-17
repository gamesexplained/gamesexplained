# Head Over Heels — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Ocean's PAL disk: `LOADER` ($0314), `F` (fast loader, $4000) and `HEAD O HEELS`, the whole game, one unpacked load at $0830-$DFFF. Entry $5B07 (`orientation.md`, `media.json`). *live*
- No loading picture: coloured stripes while loading, then the joystick question. *live*
- A 6502 translation of the ZX Spectrum program: most routines match one in Simon Frankau's Spectrum disassembly, named in their comments. The room lists, objects and specials are the Spectrum's; `special_items` differs in four records (notes in the listing comment).

## Memory layout

| Thing | Where |
|---|---|
| Sound and music driver | `$0A11`-`$1577` (`sound_tick` `$AC78`, `play_sound_request` `$ACE7`) |
| Frequency table | `freq_table_lo` `$0953`, `freq_table_hi` `$09B2`, 95 entries; scale from entry 10 |
| Current room's objects | `room_objects` `$1B40`-`$1F3F` (at load `$1B40`-`$1B87` hold the NO JOYSTICK key map) |
| The other character's saved state | `other_state` `$03E4`-`$082F` |
| Sprites, 3×24 | `$2E30` + 144 × (code − `$18`), codes `$18`-`$4C` |
| Specials | `special_items` `$70C5`, 52 × 4 bytes |
| Object definitions | `$7007` |
| Teleports | `teleport_pairs` `$67BC`, 22 pairs |
| Key map | `key_map` `$9E7D`, 9 rows × 8 controls |
| Room lists | `room_list1_part1` `$CC5A` (230 rooms), `room_list2_part1` `$DAE6` (71) |
| Bitmap / colour matrix | `$E000`-`$FF3F` / `$C000`-`$C3E7` |
| Rooms visited | `room_visited_bits` `$FF50`-`$FF76` |

## Timing

- Raster IRQ `$95E1` each frame calls `sound_tick` and decrements `$5B2E`; `wait_frame` `$5C1F` waits for 0 and sets 4, so the main loop runs at most 12.5 times a second on PAL.
- Death: `deadly_contact` sets `$9011` = 12 turns; `handle_death` `$7A74` counts it down.
- Victory room: countdown `$AF6F` from `$40`, one step a main-loop pass; fanfare at `$30`, FREEDOM flashes on even counts, game ends when negative (`do_victory_room` `$5B8E`). Six objects of function 36 (`switch_obj_to_fire` `$AFC2`, sprite `$4C`, the ball) sit hidden in the room; each time the count is 0 one of them becomes a fired shot (function 25) and sets the count to `$60`, so the game ends after 64 + 6 × 96 + 1 = 641 passes, about 83 s on the page machine (fires 409, 1,050, 1,685, 2,314, 2,937, 3,554 frames after the first pass; `finish_game` at 4,166). The fanfare plays seven times. The crowd is drawn with `sprite_head1` (code `$1E`): the only sprite codes drawn in the room are `$1E`, `$1F`, `$2F` and `$4C`, and filling `$1E`'s image with `$FF` turns most of the crowd solid. *page machine*

## Controls

- Joystick in control port 1 or keyboard, chosen once at load (`init_stick` `$6060`). *live*
- `key_map` at load: directions on the joystick; jump = fire, C=; carry = C=, F3; fire = Left Shift; swap = F5. NO JOYSTICK copies `$1B40`: Q A O P; jump SPACE, *; carry R SHIFT, *; fire RETURN; swap CTRL.
- `get_input_ctrls` `$9EC5` returns a 0 bit per held control; `check_ctrls` `$5CE6` handles diagonals through `low_sens_fn` `$5D27` (held direction wins) or `high_sens_fn` `$5D16` (new direction wins).
- Pause is RUN/STOP (`is_run_stop_pressed` `$A0B8`, `check_pause` `$5C7D`); Left Shift at the prompt ends the game. The manual's ESC does not exist.

## Graphics

- Sprites off in play; everything is drawn into the hi-res bitmap. *live*
- Screen position of a world point: X = 2(U − V), Y = 2Z − U − V (room drawing, see `levels.html` and `graphics.html`).
- Images are stored image then mask; a mask bit 0 covers what is behind.

## Mechanics

- `character_played` `$7678`: 1 Heels, 2 Head, 3 both. Joining in `switch_character` `$5D92`: same room, Head within 1 of Heels in U and V and 6 above.
- Lives start 8 each (`status_reinit` `$7665`); game ends when both reach 0 (`handle_death`).
- Pickup amounts `def_counts` `$7594`: speed 99, springs 10, shields 99, lives 2, doughnuts 6; 3 during a room change; counters capped at 99.
- Firing needs Head, hooter and tray (`$766F` bits 1-2), one shot at a time (`fired_obj` `$768D`); the last doughnut clears the tray bit.
- Carrying needs the purse and Heels (`do_carry` `$7FD4`).
- Speed bonus used one per two fast steps; shield one per three passes of `update_character`.
- With all five crowns (`world_mask` `$70C4` = `$1F`) `deadly_contact` returns before a death starts.
- `obj_fn_crowny` `$B23D`: moves away once the first four crowns are won, else towards the character.
- Score (`get_score` `$8F9A`): rooms × 16 + purse/hooter × 500 + crowns × 636 + 501 in the victory room (1,002 with both). Rank from (thousands + 1) / 2: DUMMY, NOVICE, SPY, MASTER SPY, HERO; EMPEROR with all crowns.
- Room count: `find_room` re-enters `find_room_inner` `$8CE9` for list 2, which restarts the visited-bit index, so list 2 shares bits 0-70 with list 1; at most 230 rooms counted.
- Jump sound `$85` never requested: `jump_sound_unreached` `$7FC0` sits after the `rts` the branch at `$7FB8` targets.
- `cbm80_header_leftover` `$7F90` points at `memory_wipe_reset` `$B596`; nothing installs it.

## Data tables

- Room bit stream: id high 8, nibble 4, shape 3, colour scheme 3, world 3, door style 3 (read and discarded), 4 × 3 doors in the order +V, +U, −V, −U, floor 3; then objects (8-bit code, `$FF` end, `$C0` up a macro). All 301 rooms decode and end within their size bytes (decoder behind `levels.html`).
- Worlds: Blacktooth 65, market 9, Egyptus 40, Penitentiary 35, moon base 39, Book world 45, Safari 44, prison 24.
- Specials kinds: 0 purse, 1 hooter, 2 doughnuts (6), 3-6 bunnies speed/springs/shield/lives (4, 3, 6, 10), 8 fish (11), 9-13 crowns, 14 the five victory-room crowns.
- Start rooms Heels `$8940`, Head `$8A40`; victory room `$8D30`, reached by the teleport from `$8B30`.

## Sound

- One request byte: `$00`-`$3F` voice 1, `$40`-`$7F` voice 2 (`$40`-`$46` world tunes, `$47` teleport, `$48` doughnut), `$80`-`$BF` voice 3 (movement), `$C0` stop, `$C1`-`$C8` tunes.
- Effects are refused while a tune plays (`sfx_allowed` `$AC74`); a request equal to the one on its voice is ignored.
- Prison (world 7) replays `last_world_sound` `$A22A`.
- `test_music.js` plays all 35 requests through the page's driver and the game's own IRQ path and finds them identical for 3,000 frames.

## The listing's error rate

Sample seed 1612, 65 comments checked by an agent that wrote none of them: 12 wrong (18.5 %, Wilson 95 % 10.9-29.6 %; weighted 19.2 %), all fixed, with 6 more found nearby. A full audit is recommended before Gold. Records in `work/reports/sample-1612/`.

## Live tests

- 16 December 2026, VICE x64sc v4.0.0 PAL: boot, menus, joystick port 1, start rooms of Head and Heels, crowns screen, lives counters (`reference/`).
- Music: `test_music.js` (35 requests, 3,000 frames each).
- 17 December 2026, the page machine (`lib/c64-machine.js`): `gameplay.html`'s ending widget skips `init_stick` (`$5B20`), `go_main_menu` (`$5B39`) and `crown_screen` (`$5B4A`), sets `room_id` `$8D30`, `next_room` 7 and `world_mask` `$1F` at `main_go_room` (`$5B52`), and runs the victory room to the game-over screen (EMPEROR, 5 planets). `ending-browser.js` checks it in Chromium.

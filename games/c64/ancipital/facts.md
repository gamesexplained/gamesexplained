# Ancipital — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The TOSEC image "Ancipital (1984)(Llamasoft)", three files: `ANCIPITAL`, `ANC1` and `TU` (`media.json`). `ANCIPITAL` loads first and copies 63 pages to `$9000-$CEFF`; `ANC1` then loads `$0801-$9000`, starts at `program_start` (`$0810`) through its BASIC line `0 SYS2064`, and hands over at `copy_and_start` (`$B800`), which copies 24 bytes to `$0800` and jumps to `start_game` (`$4000`) (`orientation.md`).
- `ANC1`'s last byte lands on `$9000` and is `$00`. The copy on Llamasoft's *Yak's Progress* compilation has `$17` (the W of WAKEY WAKEY!) there, and every other byte of the code the same: in this copy room 68's title stops at "WAKEY " and its wave tables are read six bytes early (`room_68_wakey`).
- `$CF00-$CFFF` is not loaded in this copy, and nothing reads it.

## Memory layout

| Thing | Where |
|---|---|
| Zero-page variables | `$01-$43`, and the KERNAL's `$C5` (last key) |
| Screen row address tables | `screen_row_lo` `$0340`, `screen_row_hi` `$0360`, built by `build_row_tables` |
| Screen, character set | `$0400` and `$2000` (`$D018 = $18`, VIC bank 0 by `$DD00 = $C7`); multicolour text (`$D016 = $18`) |
| Sprite frames `$20-$3F` | `$0800-$0FFF`, overwritten by `unpack_sprites` from a packed set |
| Packed sprite sets | A at `$1000-$16FB`, B at `$1700-$1DDA` (`sprite_set_a`, `sprite_set_b`) |
| Sprite frames `$90-$FF` | `$2400-$3FFF` (`sprite_frames_90` to `sprite_frames_f0`) |
| Program | `$4000-$5FFE`, and the title, demo and endings at `$C800-$CD59` |
| Room records | rooms 0-90 `$6000-$9FD3`, 91-93 `$1DDB-$1FF2`, 99 `$C100-$C1B0`, 94-98 `$C400-$C78E`; addresses in `room_data_lo`/`room_data_hi` (`$C000`/`$C064`) |
| Help texts | `$A000-$B76F`, 60 bytes a room (`help_00` to `help_99`) |
| Map walls | `wall_top` `$C200`, `wall_left` `$C264`, `wall_right` `$C2C8`, `wall_bottom` `$C32C`, 100 bytes each; `room_clock` `$C390` |
| Random numbers | `random_table` `$CE00-$CEFF`, read in turn by `next_random` |

## Timing

- `frame_interrupt` (`$4084`) is a raster interrupt on line 257, in the lower border: `install_interrupts` and the handler itself write 1 to `$D012` and set bit 7 of `$D011`, the line number's ninth bit. *Live*: the raster read 257 at its first instruction on four frames running. It runs the drums, the sound effects, the objects' movement and gravity, the sprites, the screen flash, the panel colours, the specks, the portal animation and the fire button, then ends in the KERNAL's `$EA31`.
- The player's turn is not tied to the frame: `main_loop` calls `player_tick`, which acts once every 192 passes of its own counter (`turn_delay`), so its rate depends on how long the interrupt takes.
- `run_creatures` runs on each player turn. One call in eight (`creature_divider`) is a tick: spawn timers, creature frames, lives and landings move on a tick. The room clock moves once every 256 calls.

## Controls

- Joystick in port 2 (`$DC00`). The player walks along the wall he stands on; pushing away from it with fire held jumps (`player_tick`); holding fire in flight with the stick pointed turns his gravity toward the wall the stick points at (`jump_turn`, `gravity_by_stick`).
- The fire button fires shots: the room's type with spawn period `$FF` spawns three frames after the button goes down and every five frames while it is held (`read_fire`), aimed by the stick (`aim_shot`).
- Keys during play (`read_keys`): H the room's help, B the bomb, the left arrow restarts, D the drums on or off, the action frozen until D is let go (`frozen_flag`). On the title: F1 the screen flashes (STROBO FX), F3 difficulty EASY or HARD, any other key a new drum rhythm (`title_loop`).

## Graphics

- Every moving thing is one of eight sprites, slot 0 the player. `place_sprites` writes them from the object tables each frame.
- Rooms are 36 by 20 cells inside walls of bricks `$40/$41`. An open wall is drawn in the opening characters `$42-$45`, which `animate_portals` rolls outward once the room's clock has run out. The bricks and the blocks share their second colour, `$D022`: dark grey while the room's clock runs, and cycling through the panel's sixteen colours once it has run out, after the player left by a portal, or while the action is frozen (`colour_bricks`). The openings are hires cells in yellow, so they keep their colour.
- The panel: score, NORTH, the room clock T, the strength bar, WEST, the rooms-done count, the lives, four wall lights and a 3 by 3 minimap (`draw_panel`, `draw_wall_lights`, `draw_minimap`). A wall light is an arrow in the colour of the wall's strength, a solid block in that colour for a lock, and a black arrow for a wall that cannot be broken.
- A room's record names one of two packed sprite sets, or none; a room with none keeps the set the last room unpacked (`load_room`). Room 73's record has no room for its pointer, and `load_room` gives it set B by its number.
- Many creatures are multicolour sprites (bit 6 of `type_colour`), and their shapes only read right in multicolour: frames `$90` and `$91` are a cigarette and a lit one, `$BD`-`$BF` a pair of jeans, set A's `$22` a flying saucer, set B's `$32` an orange with a leaf and `$3E` a slice of bread. The room's record gives the two shared colours (`$D025`, `$D026`).

## Mechanics

- The map is ten rows of ten rooms. Each wall is shared with the next room and stored twice (`damage_wall`, `set_off_bomb`). A wall byte is `$FF` (cannot be broken), or a lock in the high nibble and a strength in the low nibble; strength 0 is open (`build_map_walls` gives 3 or 7 by `roll_wall_strength`).
- Walls lose strength when a creature whose type has bit 7 in `type_after_landing` lands on them (`check_landing`), and, after the five goats, when the player lands (`landed_on_wall`). The bomb (B) opens every unlocked wall of the room and costs a life (`set_off_bomb`).
- A room's clock starts at 16 and counts down once every 256 calls of `run_creatures`; at 0 its open walls become portals and the rooms-done count goes up by one, the hundredth winning the game (`tick_room_clock`, `count_room_done`, `game_won`). Landing on a portal then leaves the room (`landed_on_wall`, `leave_room`), which sets its clock to `$FF`.
- Seven locks, 9 to F, sit on fixed walls (`place_locks`). A key, a once-only item, opens every wall with its lock and gives three lives (`collect_item`, `open_locks`).
- Five goats (items 8-12) spell GOATS on the panel (`take_goat`); the fifth sets `goats_done`.
- Strength: ten blocks of eight steps. Touching a creature costs its type's cost (`hurt_player`); time costs a step every 128 calls of `run_creatures` after the first hit (`drain_strength`); an opened wall gives three blocks back: `refill_strength` fills the current, part-drained block and the three after it. The difficulty sets how many points make a step (`drain_rates`: 8, 4, 2, 1).
- Each room's wave is eight creature types, 20 tables of eight bytes copied from the room's record to `type_gravity` and on (`load_room`). The tables' meanings are on their labels in the listing.
- A shot that falls (`type_lands` nonzero) falls toward the wall opposite the player's, whatever its table says: `aim_shot` sets its gravity to the player's plus 4.
- A creature whose start is `$Fx` appears on top of the first creature of type x on screen, and is not made at all when there is none (`start_on_type`). In room 14 (FAMILIAR PASTURES) type 5 waits for a type 3 that never comes, so its dots appear only when a type 4 or 6 is shot.
- A creature with no lifetime and an after-life acts on its after-life the next tick after it bounces off an edge of the room (`expire_on_bounce`); this is how room 88's (DIOBEAST 2) devils turn through types 1 to 4.
- `type_gravity` `$CC` acts as `$80`: `become_type` sets an upward fall speed for it, then sets the fall speed back to 0 before it returns. `$80` also makes a random speed across, which `become_type` then replaces with the table's speeds unless `type_speed_x` is `$82`-`$84`.
- Falls top out at 8 toward the top and bottom walls and 7 toward the sides: `fall_toward_wall` steps the speed back when it reaches `max_fall_speed` (9 and 8).
- `check_best_score` writes a 1 before a rooms count of 00, so a best game that left no room shows 100 rooms (`best_hundreds`).

## Data tables

- `room_data_lo`/`room_data_hi`: the 100 room records. A record is block runs (column, row, length; bit 7 of the length for a column) up to `$FF`, the two sprite multicolours, the wave title up to a 0, 160 bytes of wave tables, and a sprite-set byte (0, or the set's address high byte first).
- `$7F6D-$8008` holds an earlier copy of room 45's record that nothing reads.
- `make_room_rhythm` takes five bytes of the KERNAL ROM from `$E000` plus the room number to make each room's drum rhythm.

## Sound

- Voices 2 and 3 play the drums (`hit_snare`, `hit_bass_drum`), from patterns made per room (`make_room_rhythm`) and stepped every six frames (`play_drums`). Voice 1 plays the effects: the zap (`start_zap`, `sound_effects`), the ping (`play_ping`), and the sweeps of dying, leaving a room, arriving and the endings, which run in busy loops.

## Open questions

- `run_creatures` runs `count_down_life` on slot X whenever type X's spawn timer has not run out, whether or not the slot is in use, and `remove_creature` leaves `slot_life` as it was. A freed slot with life left may therefore come back as the after-life of type 0. Not yet seen live.
- `enter_room` clears the on-screen flag of items 0-7 and 9-15 but not of item 8, the G goat (`item_flags`): a G goat that appeared and was not taken would never appear again in that game. Not yet tested live.
- `attract_demo` takes rooms 0-98 only (`next_random` below `$63`).

## The listing's error rate

Sample of 15 December 2026, seed 20261215: 85 of the listing's 661 comments, drawn in three strata by `sample.py draw` (20 of the 100 room records, 5 of the 100 help texts, 60 of the 461 other comments) and read against the code and the snapshot by a checker on claude-opus-5-5 that wrote none of them. 23 were wrong: 10 room records, no help text and 13 others. That is 27.1 % of the sample (95 % interval 18.8 % to 37.3 %), 22.7 % weighted by the strata's sizes, and at least 23 of the 661 (3.5 %). The room records were wrong in four ways: they named the shapes of multicolour sprites from their hires bit patterns; they sent every falling shot toward the top wall, where `aim_shot` sends it toward the wall opposite the player's; they left out types a creature reaches by bouncing (`expire_on_bounce`); and they spawned a type that waits on a type the room never makes (`start_on_type`). The others gave the raster interrupt's line as 1, where it is 257; called the stick tables walking steps, where they hold joystick bits; called the death sound's delay its pitch; said `colour_portals` coloured the portals, where it sets the bricks' second colour (now `colour_bricks`); said `refill_strength` gives four blocks, where it gives three; and had smaller mistakes in `type_gravity`, `type_start_x`, `slot_type`, `old_packer`, `frozen_flag`, `title_screen`, `best_hundreds` and `drift_decay`. All 23 were corrected, with every room record built from the same template and the other comments that said the same thing (`frame_interrupt`, the four stick tables, `max_fall_speed`, `walk_facing`, `type_after_life`, `type_start_y`, `colour_panel`, `draw_wall_lights` and the sprite frames' names). The sample is over the mark of 2 in 60, and an audit of every comment is recommended.

## Live tests

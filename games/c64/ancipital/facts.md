# Ancipital — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The TOSEC image "Ancipital (1984)(Llamasoft)", three files: `ANCIPITAL`, `ANC1` and `TU` (`media.json`). `ANCIPITAL` loads first and copies 63 pages to `$9000-$CEFF`; `ANC1` then loads `$0801-$9000`, starts at `program_start` (`$0810`) through its BASIC line `0 SYS2064`, and hands over at `copy_and_start` (`$B800`), which copies 24 bytes to `$0800` and jumps to `start_game` (`$4000`) (`orientation.md`).
- `ANC1`'s last byte lands on `$9000` and is `$00`. The copy on Llamasoft's *Yak's Progress* compilation has `$17` (the W of WAKEY WAKEY!) there, and every other byte of the code the same: in this copy room 68's title stops at "WAKEY " and its wave tables are read six bytes early (`room_68_wakey`). Read that way, type 4's first slot is `$80`: `spawn_creature` looks for a free slot from 128 on, finds one 142 places into the object tables and writes the new creature's settings over its own code and the code after the object tables. *Live*: entering room 68 in this copy ends at a `BRK` at `$4100` and BASIC's READY. prompt within three seconds; with `$17` put back at `$9000`, the same entry gives the WAKEY WAKEY! wave of alarm clocks. *Live*, with no input at all: left on its options screen from `entry.vsf`, this copy starts the attract demo 1,120 frames (22 seconds) after the hand-over, `attract_demo` picks room 68 first, and the machine is at READY. a second later. The first room depends on where in the frame the game starts: `title_loop` takes one number from `random_table` a pass, and `drift_specks`, in the interrupt, takes one each time a speck wraps, so the interleaving of the two moves with the raster's phase at the hand-over. *Live*, from `entry.vsf` with a delay loop of 0 to about 19,000 cycles run before the hand-over (20 starts, about one frame), the demo went first to room 68 from 6 starts, 67 from 7, 51 from 5, and 24 and 97 from one each. The page's runtime, which keeps the game's pace to within 2 % but not to the cycle, goes first to room 60.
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

- Joystick in port 2 (`$DC00`). The player walks along the wall he stands on; pushing the stick away from it jumps, unless fire is held (`player_tick`); holding fire in flight with the stick pointed turns his gravity toward the wall the stick points at (`jump_turn`, `gravity_by_stick`).
- The fire button fires shots: the room's type with spawn period `$FF` spawns three frames after the button goes down and every five frames while it is held (`read_fire`), aimed by the stick (`aim_shot`).
- Keys during play (`read_keys`): H the room's help, B the bomb, the left arrow restarts, D the drums on or off, the action frozen until D is let go (`frozen_flag`). On the title: F1 the screen flashes (STROBO FX), F3 difficulty EASY or HARD, any other key a new drum rhythm (`title_loop`).

## Graphics

- Every moving thing is one of eight sprites, slot 0 the player. `place_sprites` writes them from the object tables each frame.
- Rooms are 36 by 20 cells inside walls of bricks `$40/$41`. An open wall is drawn in the opening characters `$42-$45`, which `animate_portals` rolls outward once the room's clock has run out. The bricks and the blocks share their second colour, `$D022`: dark grey while the room's clock runs, and cycling through the panel's sixteen colours once it has run out, after the player left by a portal, or while the action is frozen (`colour_bricks`). The openings are hires cells in yellow, so they keep their colour.
- The panel: score, NORTH, the room clock T, the strength bar, WEST, the rooms-done count, the lives, four wall lights and a 3 by 3 minimap (`draw_panel`, `draw_wall_lights`, `draw_minimap`). A wall light is an arrow in the colour of the wall's strength, a camel in that colour for a lock (character `$56`, the strength bar's whole camel), and a black arrow for a wall that cannot be broken.
- A room's record names one of two packed sprite sets, or none; a room with none keeps the set the last room unpacked (`load_room`). Room 73's record has no room for its pointer, and `load_room` gives it set B by its number.
- Many creatures are multicolour sprites (bit 6 of `type_colour`), and their shapes only read right in multicolour: frames `$90` and `$91` are a cigarette and a lit one, `$BD`-`$BF` a pair of jeans, set A's `$22` a flying saucer, set B's `$32` an orange with a leaf and `$3E` a slice of bread. The room's record gives the two shared colours (`$D025`, `$D026`).

## Mechanics

- The map is ten rows of ten rooms. Each wall is shared with the next room and stored twice (`damage_wall`, `set_off_bomb`). A wall byte is `$FF` (cannot be broken), or a lock in the high nibble and a strength in the low nibble; strength 0 is open (`build_map_walls` gives 3 or 7 by `roll_wall_strength`). The two copies of a wall are rolled separately, so a wall can start at 3 from one side and 7 from the other; the first hit copies the weakened side's value to its twin (`damage_wall`), and from then on they agree.
- Walls lose strength when a creature whose type has bit 7 in `type_after_landing` lands on them (`check_landing`), and, after the five goats, when the player lands (`landed_on_wall`). The bomb (B) opens every unlocked wall of the room and costs a life (`set_off_bomb`). *Live*: in the first room, B opened its right and bottom walls (both copies went to 0) within 200 frames, and the lives went from 9 to 8 after the death sweep.
- A room's clock starts at 16 and counts down once every 256 calls of `run_creatures`; at 0 its open walls become portals and the rooms-done count goes up by one, the hundredth winning the game (`tick_room_clock`, `count_room_done`, `game_won`). Landing on a portal then leaves the room (`landed_on_wall`, `leave_room`), which sets its clock to `$FF`.
- Seven locks, 9 to F, sit on fixed walls (`place_locks`). A key, a once-only item, opens every wall with its lock and gives three lives (`collect_item`, `open_locks`). The keys are in rooms 32 (9), 7 (A), 67 (B), 94 (C), 61 (D), 93 (E) and 99 (F). With the walls as `place_locks` leaves them, 16 rooms can be reached from the start; each key opens the way to the next, in the order 9, A, B, C, D, E, F, and the last opens the way to all 100 rooms.
- The master map in the manual has every impervious wall the code has, in the same places, but shades only three of the seven locked walls (9, E and B), and its text says there are six keys.
- Five goats (items 8-12) spell GOATS on the panel (`take_goat`); the fifth sets `goats_done`. A goat that has been seen sets its flag to `$0F`, and one that has been taken to `$FF` (`check_item_flag`, `collect_item`). `enter_room` clears the `$0F` of items 0-7 and 9-15, but not of item 8, the G goat, in room 25: a G goat the player leaves behind, or dies beside (dying re-enters the room through `start_life`), never comes back, so that game can never spell GOATS. *Live*: on a second entry to room 25 after its goat had appeared, `check_item_flag` refused the goat 40 times in 200 frames and let it through none; the same test in room 56 let the O goat through on the first tick. *Live*, from arrival in room 25 with the keyboard alone: the goat was on screen after 50 frames; B set off the bomb, the player died and came back in the room, and over the next 3,000 frames, five entries to the room and four more deaths, `check_item_flag` refused the goat 419 times and let it through none.
- Strength: ten camels of eight steps (characters `$56`-`$5D`, a whole camel down to an eighth). Touching a creature costs its type's cost (`hurt_player`); time costs a step every 128 calls of `run_creatures` after the first hit (`drain_strength`); an opened wall gives three camels back: `refill_strength` fills the current, part-drained camel and the three after it. The difficulty sets how many points make a step (`drain_rates`: 8, 4, 2, 1).
- Each room's wave is eight creature types, 20 tables of eight bytes copied from the room's record to `type_gravity` and on (`load_room`). The tables' meanings are on their labels in the listing.
- A shot that falls (`type_lands` nonzero) falls toward the wall opposite the player's, whatever its table says: `aim_shot` sets its gravity to the player's plus 4.
- A creature whose start is `$Fx` appears on top of the first creature of type x on screen, and is not made at all when there is none (`start_on_type`). In room 14 (FAMILIAR PASTURES) type 5 waits for a type 3 that never comes, so its dots appear only when a type 4 or 6 is shot.
- A creature with no lifetime and an after-life acts on its after-life the next tick after it bounces off an edge of the room (`expire_on_bounce`); this is how room 88's (DIOBEAST 2) devils turn through types 1 to 4.
- `type_gravity` `$CC` acts as `$80`: `become_type` sets an upward fall speed for it, then sets the fall speed back to 0 before it returns. `$80` also makes a random speed across, which `become_type` then replaces with the table's speeds unless `type_speed_x` is `$82`-`$84`.
- Falls top out at 8 toward the top and bottom walls and 7 toward the sides: `fall_toward_wall` steps the speed back when it reaches `max_fall_speed` (9 and 8).
- `check_best_score` writes a 1 before a rooms count of 00, so a best game that left no room shows 100 rooms (`best_hundreds`). *Live*: a game ended with a score of 20000 and no rooms gave the title line BEST GAME SCORED 0020000 AND 100 %. The line the game starts with is 0010600 AND 00 %.
- `run_creatures` uses one index for both the type and the slot: on a tick when type X's spawn timer has not run out, it runs `count_down_life` on slot X whether or not the slot is in use, and `remove_creature` leaves `slot_life` as it was. A slot freed with life left therefore comes back, when that life runs out, as type 0's after-life at the slot's last place. *Live*, set up by hand: in room 30, slot 1 made free with type 0 and three ticks of life came back as a type 1 fire extinguisher within 20 frames.

- Room 6's types 5 and 6 never appear: both have a spawn period of 0, no type that appears turns into type 5, and only type 5 turns into type 6 (on landing). Type 5 carries item 15 (`$8F`), the only creature with that item, so item 15 never appears in a game. Both are drawn with the player's frames (`$ED`, `$EC-$EF`).
- Room 68's help text reads FIRE PEACE SIGN@ AT CLOCKS: a 0 at `$AFFF`, shown as @. The copy on *Yak's Progress* has the same byte.

## Data tables

- `room_data_lo`/`room_data_hi`: the 100 room records. A record is block runs (column, row, length; bit 7 of the length for a column) up to `$FF`, the two sprite multicolours, the wave title up to a 0, 160 bytes of wave tables, and a sprite-set byte (0, or the set's address high byte first).
- `$7F6D-$7FFF` holds an earlier copy of room 45's record that nothing reads. It matches the record the game uses (`$8009`) as far as it goes, and stops where `cartridge_signature` begins.
- `cartridge_signature` (`$8000-$8008`): two copies of `$4032` (`restart_program`) and `C3 C2 CD 38 30`, CBM80. The KERNAL's reset finds it and jumps through `$8000`, so a reset restarts the game. The NMI vector (`$0318`) points at an RTI at `$4045`, so RESTORE does nothing. *Live*: a soft reset in VICE during play, 100 frames on, was at the title screen (PC `$C938`); the screenshot in `reference/reset-title.png` was taken 400 frames after the reset.
- `make_room_rhythm` takes five bytes of the KERNAL ROM from `$E000` plus the room number to make each room's drum rhythm. For rooms 0-99 these are `$E000-$E067`: the end of BASIC's `EXP` routine, then the `POLYX` (`$E043`) and `POLY` (`$E059`) routines. The pages carry those 104 bytes as `KERNAL_E000` (KERNAL revision 3, 901227-03).

## Sound

- Voices 2 and 3 play the drums (`hit_snare`, `hit_bass_drum`), from patterns made per room (`make_room_rhythm`) and stepped every six frames (`play_drums`). Voice 1 plays the effects: the zap (`start_zap`, `sound_effects`), the ping (`play_ping`), and the sweeps of dying, leaving a room, arriving and the endings, which run in busy loops.

## Open questions

- What a reset does on a real C64. In VICE, after the reset the title came back, but fire left the game frozen: the reset had cleared `$D01A`, and `restart_program` does not turn the raster interrupt on again. A real VIC-II has no reset line, so its interrupt enable may keep its value; untested on hardware.

- `attract_demo` takes rooms 0-98 only (`next_random` below `$63`); whether that leaves room 99 out on purpose is unknown.
- The goat flag left out of `enter_room`'s loop looks like an off-by-one (the loop clears items 1-7 and 9-15, and item 0 after it), but nothing in the code says which was meant.

## The listing's error rate

Sample of 15 December 2026, seed 20261215: 85 of the listing's 661 comments, drawn in three strata by `sample.py draw` (20 of the 100 room records, 5 of the 100 help texts, 60 of the 461 other comments) and read against the code and the snapshot by a checker on claude-opus-5-5 that wrote none of them. 23 were wrong: 10 room records, no help text and 13 others. That is 27.1 % of the sample (95 % interval 18.8 % to 37.3 %), 22.7 % weighted by the strata's sizes, and at least 23 of the 661 (3.5 %). The room records were wrong in four ways: they named the shapes of multicolour sprites from their hires bit patterns; they sent every falling shot toward the top wall, where `aim_shot` sends it toward the wall opposite the player's; they left out types a creature reaches by bouncing (`expire_on_bounce`); and they spawned a type that waits on a type the room never makes (`start_on_type`). The others gave the raster interrupt's line as 1, where it is 257; called the stick tables walking steps, where they hold joystick bits; called the death sound's delay its pitch; said `colour_portals` coloured the portals, where it sets the bricks' second colour (now `colour_bricks`); said `refill_strength` gives four blocks, where it gives three; and had smaller mistakes in `type_gravity`, `type_start_x`, `slot_type`, `old_packer`, `frozen_flag`, `title_screen`, `best_hundreds` and `drift_decay`. All 23 were corrected, with every room record built from the same template and the other comments that said the same thing (`frame_interrupt`, the four stick tables, `max_fall_speed`, `walk_facing`, `type_after_life`, `type_start_y`, `colour_panel` and the sprite frames' names). The sample is over the mark of 2 in 60, and an audit of every comment is recommended.

## Live tests

- Raster line of `frame_interrupt`: stopped at `$4084` on four frames from `play-fruitful.vsf`; `$D011` bit 7 and `$D012` read 257 each time.
- Bomb: `play-fruitful.vsf`, B held for four frames; walls and lives read every 50 frames.
- Room 68: `enter_room` called with room 68 from `main_loop`, once as loaded and once with `$17` at `$9000`; screenshots after 150 and 450 frames; a store watch on the object tables and an exec checkpoint at `$FE66` found the stray slot and the `BRK`.
- Best game with no rooms: score digits set to 0020000, lives to 1, then `lose_life`; the title read 100 %.
- G goat: `enter_room` with room 25 until the goat was on screen, then `enter_room` again with hit counts at `check_item_flag`'s two exits; the same in room 56.
- Freed slot with life left: room 30, slot 1 set free with type 0 and a life of 3; slot read every 10 frames.
- Attract demo: `entry.vsf` run with no input; the program counter and screen read every 50 frames. Then 20 runs, each with a delay loop at `$CF00` run before the hand-over (`$B800`), the first room read when the demo began.
- Reset: `play-fruitful.vsf`, a soft reset (`vice_machine_reset`), then 100 and 400 frames; PC, `$8004-$8008` and the screen read.
- One frame: `play-fruitful.vsf` drawn by the pages' frame drawer from a recorded frame (`kit/c64/frame.py`) and compared with VICE's screenshot: 104,192 of 104,448 pixels match; the 256 that differ are the score digits and the WEST digit, which `colour_panel` recolours during the frame.
- Turn rates: `play-fruitful.vsf` and rooms entered by `enter_room`, an exec checkpoint at `$45C0` counted until the first `lose_life` (`$47FD`): room 13 148.9 turns a second, room 0 101.4, room 39 114.9, room 69 126.8, room 76 123.7.
- Drums: `make_room_rhythm` and `play_drums` run on `kit/cpu/cpu6502.js` from the listing, with the 104 ROM bytes: room 0's hits match the port's pattern, offset by 3 frames (first bass drum at frame 48 against 45).
- G goat by the keyboard: `enter_room` with room 25, then B; hit counts at `check_item_flag`'s exits and at `enter_room`.

# Knight Lore — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Instructions for Knight Lore, written by Chris Owen, https://rk.nvg.ntnu.no/sinclair/instructions/kghtlore.html, read 12 December 2026
- The Spectrum Games Database, KNGHTLOR.TXT (controls, inlay card text), https://sunsite2.icm.edu.pl/packages/sinclair/docs/game-database/K/KNGHTLOR.TXT, read 12 December 2026
- Knight Lore, Wikipedia, https://en.wikipedia.org/wiki/Knight_Lore, read 12 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Menu: 1 keyboard, 2 Kempston, 3 cursor joystick, 4 Interface II, 5 directional control, 0 start | live | `menu` $BD0C, `menu_text` $BDBA; seen on the emulator |
| Keys: Z C B M turn left, X V N SYMBOL SHIFT turn right, second row walks, third row jumps, 1 to 0 pick up or drop | confirmed | `read_controls` $D022 (keyboard at $D0C8); "A to L" walks, and the code also takes ENTER |
| Pause with CAPS SHIFT or SPACE | confirmed | `pause` $D50E: only when no other key of the bottom row is held |
| Joysticks replace left, right, forward, jump and pick up/drop | confirmed | `read_kempston` $D077, `read_cursor` $D09C, Interface 2 at $D03E; in directional mode down is a direction and pick-up moves to any letter key (`pick_pressed` $BFFB) |
| 128 rooms on single screens | confirmed | `room_table` $6251: 128 records |
| Forty days and forty nights, or he stays a werewolf | confirmed | `day_night_flip` $C3FF: the game ends when forty days have passed (`game_over`) |
| Man by day, werewolf by night | confirmed | `start_transform` $C306, `transforming` $C337, `transform_end` $C377; the change waits until he stands still on something |
| Sundial face clock: sun and moon in a window | live | `sun_moon_tick` $C397, `draw_sun_moon` $C3A4; a pixel every eighth pass |
| Day display | live | `draw_day_label` $BCCA, `draw_days` $BC66 |
| Five lives; extra lives lying around | confirmed | `restart` $AF7F sets 5; `extra_life` $C1AB adds one |
| Materialization | live | `appear_step` $BEFE: Sabreman appears as a growing sparkle at each life |
| The cauldron shows the charm it wants, appearing and disappearing | confirmed | `cauldron_magic` $B8DA, `charm_vision` $B923 |
| Enter the wizard's room as Sabreman, not the werewolf | confirmed | `cauldron_magic` turns into `wolf_hunter` $B92C, harmful to touch, when he arrives as the wolf |
| Collect charms and drop them in the cauldron | confirmed | `pick_up_drop` $C00E, `charm_in_cauldron` $C1F1, `charm_judged` $C245 |
| Six objects (game database) | differs | fourteen: `charm_order` $C27D has 14 entries and `charm_judged` completes the quest at the fourteenth (Wikipedia gives 14) |
| Guards and magical creatures kill him if they touch him | confirmed | `make_deadly` $B85C sets the harm bits; `collide_x` $CB9A and its twins pass harm on to whoever bumps or is bumped |
| Disappearing stone blocks | confirmed | `vanishing_block` $B6A2 |
| Mines, poisoned spikes, impalers | confirmed | `spikes` $B7E7, `spiked_ball` $B7A9 (drops from above), `gargoyle` $B7A3 |
| Blocks that move by magic and carry him | confirmed | `block_patrol` $B6BF; an object with +7 bit 2 passes its speed to what it carries (`collide_z` $CC38) |
| Portcullis | confirmed | `portcullis` $C65E, `portcullis_drop` $C6BD |
| Doorways and stairways at different levels | confirmed | `arch_left` $C73C guides him through doorways, `door_height` $D38C puts him on a raised doorway's step |
| Some monsters attack only the werewolf (Wikipedia) | confirmed | the chasing ball's JR is rewritten to flee the man (`chasing_ball` $B5FF); the cauldron's sparkle hunts only the wolf |
| The werewolf jumps higher (Wikipedia) | differs | live on the port: man and wolf rise 141, 145, 147, 147, 145, 141, 135, the same peak of 19 above the floor; traced: man and wolf share `player_legs` $C82B, `start_jump` $C948 (speed 8) and `player_move` $C9A1, and the change keeps his sizes; only the drawing offsets differ |
| Collection feature: three objects carried, shown on the panel | confirmed | `inventory` $5BD8, `draw_inventory` $BF4E |
| Score: a rating and percentage of the quest at the end | live | `game_over` $BA22, `calc_rating` $BC10 |
| Potion completed: the curse is lifted | live | `quest_complete` $C2CC, `end_spiral` $B566, `victory_screen` $BAAB; reached on the kit's machine from a game set up with thirteen charms delivered and the fourteenth over the cauldron: the victory text and tune, the summary and the menu |

## Beyond the documentation

Found in the code, not in the manual.

- The start room is one of four (`start_rooms` $D1E2: $2F, $44, $B3, $8F), and the charms' order and kinds change from game to game, all from a seed made of the ROM's frame counter when the loader stopped it and the time spent on the menu (`start` $AF6C, `menu` $BD0C).
- The game never enables interrupts: it paces itself with a delay that shortens when more is drawn (`end_of_pass` $B028).
- Dropping an object puts it where Sabreman stands and lifts him onto it (`drop_object` $C0B2): the way to climb.
- A charm pushed inside another object is destroyed by the drawing's depth sort (`sort_inside` $CFE1).
- Spiked balls stay put in rooms whose number is odd until he picks something up or takes a life (`balls_held` $5BC0).
- More than two movable objects in one room would overwrite the room's own records (`load_movables` $C525).
- An ASCII "COPYRIGHT 1984 A.C.G." at $D8DE that nothing reads.
- Every key read first writes port $FD (`read_keys` $B5F7), which a 48K Spectrum ignores. On a Spectrum 128 loaded through its Tape Loader the same write reaches the paging port $7FFD and pages the game's code out at the end of the first pass of play (*live* on the kit's model of the 128; see `facts.md`, Build).

## Open questions

- Why `read_keys` writes port $FD before reading the keyboard.

# Gauntlet — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in `work/play-level1.vsf`, the snapshot named in
`orientation.md`.

## Build

U.S. Gold's Gauntlet for the C64, 1986, programmed by Gremlin Graphics
(the credits screen: Bob Armour, Kevin Bulmer, Bill Allen and Dave
Partington, Stu Gregg and Jason Perkins, music by Ben Daglish). The image
is a GCR image of one disk side with 144 files in a plain directory
(`orientation.md`). The play program, `GAUNTPROG $8000`, loads seven more
files itself (load_files, file_names): PINN232 5000, PLYRS.SPR, OBJDIS,
DITTIDATA 146, DATATREASURE 446, PLAYER-$E000 and GAUNT CHR $4800; and one
level file per level (load_level_file). All loads go through the KERNAL
(irq_kernal hands the interrupts back first, irq_install takes them
again).

The disk holds 128 level files, `LEVEL 001` to `LEVEL 128`, each loaded
to `$0A00`. Every one of them carries `$1E00` as its own load address; the
game loads with secondary address 0 to the address in file_loads
(`$9939`), so the files' own address is never used. "INSERT SIDE 2 OF DISK / THEN PRESS SPACE BAR / TO CONTINUE
GAME" is in the program at `$A693` (unused_side2), with code that would
wait for it, but nothing in the traced code reaches it (`opcodes.py
--refs`).

## Memory layout

| Thing | Where |
|---|---|
| Zero page, stack, KERNAL vectors | `$0000`-`$03FF` (runtime) |
| Monster table: X, Y, kind/strength, flags, Death's drain | `$0400`, `$04C0`, `$0580`, `$0640`, `$0700` (up to 192 entries) |
| The level file as loaded | `$0A00`-`$0BFF` |
| Tile grid, 32 x 32 (a tile is 2 x 2 characters) | `$0C00`-`$0FFF` |
| DATATITLE, the title music, left by the selection program | `$1000`-`$11FB` |
| PINN232: the developers' cable link, never called | `$1388`-`$1572` |
| Copies of the heroes' shot shapes | `$1800`-`$1FFF` |
| Colour map and character map, 64 x 64 each | `$2000`, `$3000` |
| Two screens (double-buffered) | `$4000`, `$4400` |
| Three maze fonts (multicolour) | `$4800`, `$5000`, `$5800` |
| Panel and message font (hires) | `$6000`-`$67FF` |
| Sprite shapes `$A0`-`$BF` (masks, digits, rock, clouds, fireball) | `$6800`-`$6FFF` |
| Each player's hero shapes `$C0`-`$DF` and `$E0`-`$FF` | `$7000`, `$7800` |
| The game program | `$8000`-`$CFFC` |
| Music player (PAL-tuned) and its state | `$E000`-`$E6E0` |
| Treasure-room tune (for the tune player) | `$E800`-`$E9BD` |
| Level jingle (for the music player) | `$EA00`-`$EA98` |
| Sound effects: table and streams | `$F000`-`$F3EA` |
| Tile characters and tile colours | `$F400`-`$F5FF`, `$F600`-`$F7FF` |
| Hardware vectors (NMI `$827F`, IRQ `$8268`) | `$FFFA`-`$FFFF` |

The machine runs with `$01` = `$35` (RAM at `$A000` and `$E000`, I/O at
`$D000`), video bank 1 (`$4000`-`$7FFF`).

## Timing

- The raster interrupt runs a chain each frame (PAL, 50 Hz): four bands
  that move the two side-mask sprites down the screen (raster_masks, at
  lines `$2A`, `$54`, `$7E`, `$A0`), then raster_frame, entered twice a
  frame: once for the frame's work, once for the status panel's split at
  line `$CF`. *Live*: 3,002 entries to raster_frame and 6,004 to
  raster_masks in 1,501 frames.
- The main loop (play_loop) waits each pass for the raster interrupt's
  go-ahead (main_go) and line `$40`. *Live*: with the screen still, it
  ran 1,562 passes in 6,250 frames: one pass every four frames.
- Health falls by 1 every 64 frames (health_tick, from raster_frame):
  *live*, 23 calls and 23 health in 1,501 frames, 24 in 1,500 on level 2.
- A game second is 12 main-loop passes (idle_timer, treasure_clock), 48
  frames with the screen still: 0.96 s on PAL.

## Controls

- Player one: joystick 1 and SPACE for magic. Player two: joystick 2 and
  any of F1, F3, F5, F7 (magic_keys). Joystick 1 shows on the keyboard
  matrix in every row, so the game tells SPACE from the fire button by
  checking a second row (row 6 for SPACE, row 1 for the function keys).
- Holding fire stops the player and shoots (scroll_decide sets the
  direction to none while fire is held; shot_fire).
- The sticks and the keyboard are read every eighth frame with the screen
  still (scroll_decide counts `$8263` down from 8), and after each step
  of a scroll; each read moves each player one step (players_move).
- Player one's stick is row 7 of the keyboard scan (`$8821` & `$1F`), so
  the keys of row 7 on joystick 1's columns steer player one: 1 up, ←
  down, CTRL left, 2 right, SPACE fire. SPACE therefore fires as well as
  using a potion. Player two's stick is `$DC00` and no key reaches it.
  Traced from the code and the C64's wiring (`kit/skills/c64/c64-reference`),
  and held by `test_keys.js`; not tried in the emulator.
- While player one holds fire, SPACE uses no potion (row 6 bit 4 is low
  too); while player one holds fire or pushes right, none of player two's
  F keys does (row 1 bits 4 and 3 are low). Traced, not tried live.
- magic_debounce (`$BA66`) is 2 after a potion is used and health_tick
  counts it down every 64 frames, so a held magic key uses another potion
  65 to 128 frames later.
- The game in play reads no other key: keys_state is read only at `$8785`
  and in magic_keys, and `$DC00`/`$DC01` only at `$879B` and `$87E9`. No
  pause; RESTORE's NMI goes to an `RTI` at `$827F`. Unused: `$87F3` ORs
  the eight rows into stick_p2's byte; `$8CBD` waits for joystick 1's fire.
- A player not in the game joins by pressing fire (players_join), beside
  the other player (join_beside); the first player of a game seeds the
  random generator from the raster line (wait_first_player).

## Graphics

- The maze is characters, not sprites: the tile grid (`$0C00`) is drawn
  into a 64 x 64 character map (`$3000`) and colour map (`$2000`), and
  maze_draw copies a 33 x 20 window of it into the screen behind the one
  on show, then swaps them. The scroll moves 2 pixels a step with the
  video chip's fine scroll (scroll_step) and redraws on each whole
  character.
- Monsters are characters too, four to a monster, drawn into the maps
  (monster_draw). The three maze fonts hold different frames of every
  monster, of the transporter (glyphs `$34`-`$37`), the trap (`$38`-`$3B`)
  and two of the treasure chest's glyphs (`$1A`, `$1B`), and panel_flash
  cycles them (font selects 2 4 2 6), so all of these animate at once.
  137 glyphs differ between `$4800` and `$5000`, 135 between `$4800` and
  `$5800`, 149 between `$5000` and `$5800`.
- Sprites: 0 and 1 are black masks at the play area's left and right
  edges (sprites_init_masks), re-used four times down the screen,
  covering the columns the scroll brings in. 2-5 are the shots (two for
  monsters, one per player) and the level digits; 6 and 7 are the players.
- A hero walks a step every fourth frame while its stick is pushed
  (panel_flash advances player_anim), through anim_frames (`$9128`): 0,
  8, 0, 16, so the walking shapes go first, second, first, third.
- The Warrior's axe turns every fourth frame by axe_spin (`$A87C`),
  through all eight of its shapes. A lobber's rock is shape `$AD`, grows
  to `$AF` while rising and shrinks to `$AD` as it falls (rock_fly);
  `$AC` is drawn as a rock and nothing picks it. No code or table in the
  listing was found choosing `$B0`-`$B7` (clouds and striped bars).
- Tiles `$37` and `$38` are exits labelled "TO 4" and "TO 8" in the
  fonts; exits_special (`$CC32`) turns them into plain exits after levels
  1 and 4.
- The character map doubles as the collision map: a player's four cells
  hold `$5B` (cell_mark), which the fonts draw as floor; anything above
  `$5A` blocks (cells_free).

## Mechanics

### Levels

- Levels 1-7 load files 1-7. From level 8 on, level_pick chooses a file
  at random from 8 to 117 (level 8 uses one chosen at start-up), and
  every four to seven levels a treasure room, files 118-128, which does
  not count as a level. There are 128 files; the levels are endless
  random picks from them.
- After level 1, an exit at grid address `$0C3F` leads to level 8 and one
  at `$0FFF` to level 4; after level 4, one at `$0E3F` leads to level 8
  (exit_targets). When both players leave by different exits, the
  higher level wins.
- From level 8 on (not in treasure rooms), extras_place scatters up to 4,
  8, 12 or 16 extra objects as the level number grows (tiles `$14`,
  `$15`, and the poison jug `$31` about one time in ten).
- From level 8 on, hidden_potion_roll picks a random 0-15: below 6, the
  level hides a special potion of that kind and prints "FIND THE HIDDEN
  POTION". hidden_potion_place skips kind 4 (the shot-speed potion), but
  the message has already been printed: *live*, with the roll forced to
  4 on level 8, the message showed and no special potion was put in the
  grid.
- A level header (`$0A01`) can make the maze wrap left-right (bit 7) or
  top-bottom (bit 6), make shots hurt (bit 0) or stun (bit 1) the other
  player (level_messages), and leave only one exit, chosen at random
  (bit 2, exits_pick_one).

### The idle timer

idle_timer counts game seconds while nobody fires (each shot reloads it,
shot_fire): after 30 (idle_reload) every door and key turns to floor
(idle_doors_open, sound `$0E`), and after 150 more (idle_second) every
wall, crumbling wall and key becomes an exit (idle_walls_exit, sound
`$10`). *Live*: from 129 seconds left, the walls became exits within
6,250 frames (129 x 48 = 6,192).

A shot puts the count back from idle_reload indexed by the stage the
timer has reached: 30, 150, then `$FF` once the walls are exits, when
nothing counts any more (shot_fire, `$A75E`). A hand-to-hand blow that
does not kill puts it back too, but fight_back loads the stage into Y
and indexes with X, the player (`$C54E`): player one's blow gives 30 and
player two's 150, at any stage. *Live*: from the level 1 snapshot, the
two tails run for each player and stage left idle_count `$1E`, `$96`,
`$FF` by stage after a shot, and `$1E` for player one and `$96` for
player two at every stage after a blow.

### Players

- The heroes, by index (player_hero, `$911C`): 0 Warrior (red), 1
  Valkyrie (cyan), 2 Wizard (yellow), 3 Elf (green). Each player's values
  come from the hero tables (power_reset, `$9F7D`): shot damage `$ACC0`
  from `$9E0B` ($80 $40 $80 $40), shot against generators `$ACAD` from
  `$9E07` (2 1 2 1), hand to hand against generators `$ACC8` from `$9E0F`
  (2 1 0 0), magic against generators `$A00C` from `$A002` (2 1 3 1),
  magic against monsters `$A010` from `$A006` ($80 $40 $C0 $40). The
  blast reads `$A00A,x` and `$A00E,x` with X = blast_owner - 1, 2 or 3
  for the players and 0 for a shot potion (`$A00A` = 1, `$A00E` = `$40`).
  *Live*: on level 2 with the Warrior as player one, every value matched
  the Warrior's column.
- Hand to hand reads `$ACCA,x` with X the player, `$40` for both; the
  per-hero `$9E13` ($80 $80 $40 $40) is copied to `$ACCC`, which nothing
  reads.
- Only the Warrior's shot (type 1, the hero + 1, shot_fire `$A74E`) turns
  as it flies. No read of player_hero is in the code that moves a player
  (every reader: the panel, the sprite and title colours, the shapes'
  loading, the powers, the shot type, the hero's name in messages), so
  every hero walks at the same speed.
- A player's values are all set from its hero only by wait_first_player
  (`$A563`), for the first player of a game, and leave_timers (`$A684`),
  when a dead player's wait ends. A player who joins during play
  (players_join) keeps what memory holds: on a fresh load the program
  file's values, `$01`/`$40` throughout, the Valkyrie's. *Live*
  (`work/live13.py`): player two set to the Wizard on level 1 joined with
  shot damage `$40`, shot and fight against generators 1, magic `$40` and
  1, and player_powers_reset never ran.
- Health is four decimal digits (health_hi/lo), 2000 at the start. Food
  adds 100 (food_eat). Every pickup (door opened, chest, food, potion,
  key, amulet) scores 100 (score_100); a shot that hits a monster scores
  5 (shot_score), a hand-to-hand blow 25 (fight_score), a hit on a
  generator 10 (score_generator).
- Keys and potions share a carrying limit, 10, or 15 with the carrying
  potion (carry_limit); a player at the limit cannot pick up another
  (tile_blocks treats keys and potions as walls then).
- Each hero's armour does nothing. The game keeps six damage values per
  player for armour (damage_taken), copied from the hero's table at the
  start and from a lower table by the armour potion (power_apply), but
  nothing reads them: monster blows take 5, 8 or 10 health by the
  monster's level (monster_damage), a ghost's touch an amount that goes by
  the way it comes (below), fireballs 10, rocks 3, Death 4 a touch (monster_attack), for every
  hero alike. *Live*: a level-three grunt attacked a standing player 187
  times, monster_damage was read 93 times (on alternate attacks, as
  monster_hits does) and damage_taken not once; health fell by 961, 93
  blows of 10 and 31 ticks.
- A blow at a generator scores 10 whatever it takes off (fight_generator
  calls score_generator on every path). The Wizard's and the Elf's
  fight_power is 0, so their blows never change it, and they score one blow
  every 16 frames for as long as they push (`test_slips.js`).
- Hand-to-hand damage is `$40` per blow for every player (fight_damage):
  the fight-power potion writes a stronger value at `$ACCC` that nothing
  reads. *Live*: stopped at the blow (`$C541`), X was 0, player one, so
  the read is `$ACCA`. The potion's other half, power against generators
  (fight_power), does work.
- A ghost's touch ignores its level. ghost_touch (`$C584`) works the level
  out into scratch_2 (`$825C`), then reads ghost_damage (`$C3FB`, six bytes)
  at player OR scratch (`$825B`), where monster_aim left the way to the
  player as stick bits. By the way the ghost goes, player one and two lose:
  up 5 and 0, down 4 and 4, left 2 and 2, right 1 and 1, up and left 10 and
  2, up and right 0 and 1, down and left 8 and 8, down and right 30 and 30
  (`test_slips.js`, on the game's code; seen so in five games on the kit's
  C64, some 115 touches by ghosts of every level).
- Poison is always taken by player one: poison_eaten prints its message
  with print_centred before it calls poison, and the printing leaves X, the
  player, at 0 (`test_slips.js`: player two eats it, player one pays).
- Poison (`$31`, poison_eaten) takes one special power at random from a
  player who has any, and nothing else. A player with none loses a potion
  if it carries one (potion_drop) and 100 health, but poison_health
  subtracts 1 from the hundreds byte without decimal mode and without a
  test for a borrow. *Live*: with health 2000 the byte became `$1F` (not
  `$19`), the decimal countdown carried on from `$1F00` ($1E99, $1E98
  ...) and the panel showed a glyph from the SCORE word in the hundreds
  digit; counted down in decimal, the `F` stands for 15 hundreds, so
  poison at an even thousand leaves the player 600 health better off
  than it should. With under 100 health the byte goes from `$00` to `$FF`:
  *live*, a Warrior poisoned with 50 health had `$FF47` after the message
  (two stray glyphs on the panel) and `$FF07` 40 ticks later, still in the
  game. Counted with health_tick's own code in the kit's 6502 simulator,
  `$FF50` lasts 16,550 ticks, about 5.9 hours of play, against the 50 it
  should; `$1F00` lasts 2,500 against 1,900.
- The amulet (`$18`) makes the player invisible to the monsters for 255
  passes: its sprite flickers (amulet_flash) and monster_aim ignores a
  player in state 3.
- Going into an exit (`$36`): the player spins through eight facings
  and, for the last part, is drawn with its smaller shot shapes, then
  leaves the level (exit_spin). The level ends when every player in it has
  left (play_loop).

### Shots and magic

- One shot per player at a time (shot slots 2 and 3); monsters share
  slots 0 and 1. Shots fly in eight directions; the Warrior's turns as
  it flies (axe_spin). A shot destroys cider (`$14`), the blue potion
  (`$16`), the special potions and the jug `$31`; it is stopped by walls,
  doors, chests, food `$15`, potion `$17`; it flies over keys, the trap,
  transporters and exits (shot_tile).
- Walls `$33`-`$35` crumble one stage per hit and vanish after the third
  (shot_tile).
- Generators (`$20`-`$2E`, three levels of five kinds) lose the shot's
  power per hit; below their kind's threshold they are destroyed, so a
  strong generator is knocked down to a weaker one first (gen_thresholds).
- Magic: SPACE (or an F key) uses a potion (magic_use): the blast hits
  every monster on screen by the player's magic (blast_monster), kills
  Death outright, and hits every generator on screen (magic_generator); a
  shot potion sets off a weaker blast (potion_shot, blast_owner 1).
- Destroying a generator can set off that blast too: score_generator, called
  first, leaves a score byte in A, and potion_shot takes it for the tile.
  `$16`, `$18` and `$19` read as potions, which is the score passing 1,600,
  1,800 or 1,900, and the same 10,000 on (`test_slips.js`).

### Monsters

- A monster's byte (`$0580`) holds its facing (bits 0-2), kind (bits
  3-5: 0 ghost, 1 grunt, 2 demon, 3 lobber, 4 sorcerer, 5 Death) and
  level (bits 6-7); it is also its strength: a blow or shot subtracts
  from it ($40 a hand-to-hand blow), so a level-one monster dies in one
  hit and a level-three in three. *Live*: a level-one grunt died from one
  blow.
- Generators release monsters every eighth pass, up to 192 in the table
  (generators_run, monster_spawn). One released just after a shot at a
  generator is drawn with the wrong characters until it moves
  (monster_tile_ptr sets only the low bytes of the graphics' addresses).
- Monsters go for the nearer player (monster_target), by the distance
  on each axis taken the short way round the 128-unit map (wrap_delta)
  and added; a lobber nearer than `$18` (12 cells) turns away
  (monster_aim). Across the map's edge the distance comes out short:
  wrap_delta's flags after a fold make monster_aim keep that axis
  negative. *Live*: with both players near the bottom of level 2 and
  monsters across the seam at the top, 13 of 60 aims went to the farther
  player, each with a stored distance (`$BF87`/`$BF88`) that subtracts
  the folded axis (a monster at (32, 4): 0 and 4 where 40 and 36 were
  meant). Ghosts hit once and vanish, and do
  not attack from exactly four cells off on both axes (ghost_diagonal). Demons fire on a straight
  line or a diagonal once in four moves; lobbers throw a rock on an arc
  (rock_path, rock_fly). Sorcerers turn invisible and cannot be shot then
  (bit 3 of `$0640`, shot_hits_monster). A shot that reaches Death scores 1
  and calls death_points, which puts the next of death_scores (`$40 $80 $60
  $50 $70 $30 $20 $10`) in death_score (`$10` to begin with), and a hero's
  potion that kills Death adds death_score to the score's hundreds: 1,000
  points with no shot, 4,000 after one, 8,000 after two (`test_slips.js`).
  Nothing sets death_index back, so the count goes on from one Death to the
  next. A potion set off by a shot scores nothing for Death. Death drains 4 health a touch for
  50 touches, 200 in all, and only magic kills it (deaths_first,
  blast_monster).

### Monster updates

- The table: five arrays of 192 (`$0400` X, `$04C0` Y, `$0580` kind,
  level and facing, `$0640` flags, `$0700` Death's touches),
  monster_count (`$824E`) the last index. Monsters from the level file
  come first, top-left on, every Death moved to the front (deaths_first);
  monster_spawn adds at the end; monster_remove moves the last into the
  gap. Positions are in half-cells (cell = X / 2) and always even.
- play_loop runs generators_run, then monsters_run, in that order, after
  the shots and the magic keys; on a pass whose scroll direction has
  changed it skips both (`$819C`).
- monsters_run does nothing when bits 1-2 of pass_count are both clear
  (one pass in four). Otherwise it visits monster_count / 2 + 1 slots,
  stepping by two (monster_step), from `$BE6D`, restarting at slot 0 or 1
  by bit 0 of pass_count, and stops early once main_go (`$8264`) is set.
  *Live*, level 2, 52 monsters: 26 slots a working pass, even and odd
  slots in turn; passes 88-89, 96-97 and 104-105 skipped; one pass cut
  short after 10. When a move removes the monster (a ghost that
  attacks), monster_step leaves Y where it is, so the monster
  monster_remove moved in from the end of the table is visited next, in
  the same pass if the pass has steps left: on level 1 with the hero at
  cell 31, 31, passes 13, 15, 18 and 22 each visit a slot twice, the
  second time for a monster far off screen; in pass 7 the removal came on
  the pass's last step (seen on the game's code in the kit's simulator).
- Only monsters inside the 34 x 22 cells from map_x - 1, map_y - 1 move
  (monster_on_screen); generators_run looks only at the 16 x 10 tiles on
  screen. *Live*: of the 26 slots visited each pass, 11 reached
  monster_move, the on-screen monsters of that half (slots 36-51 and 0-5
  were on screen).
- A move (monster_move): the monster's cells are cleared, it aims and may
  attack (monster_aim, monster_attack); a diagonal facing goes through
  monster_turn, which drops a blocked side (or one side in turn when only
  the corner is blocked); the monster steps one cell if the 2 x 2 cells
  ahead are empty (monster_cells_free) and is redrawn. A straight facing
  into a wall is not turned. Sorcerers flip bit 3 of their flags each
  move; demons and lobbers may fire (monster_shoot).

### Treasure rooms

A random time of 20 to 30 game seconds (treasure_clock_set) shown in two
sprite digits; each chest is counted; a player who escapes by the exit
before the time runs out scores 100 a chest (treasure_result: "TREASURES
nn / BONUS nn00"); one who does not gets "NO BONUS / LOOKS LIKE YOU
LOSE!".

## Data tables

### The level file

At `$0A00`: a header of four bytes, the length less 2 (with bit 7 of
`$0A02` as its ninth bit), the flags (`$0A01`, above), the wall colour
(`$0A02` bits 3-5) and the number of wall-command bytes (`$0A03`); then the
wall commands (level_build): a pair of bytes starts a line at a tile (its
kind in the first byte's top three bits: an exit, a vertical or
horizontal door, a wall a trap removes, a plain wall; column and row in
the low five bits), and each byte after it draws a run of that many + 1
tiles in one of eight directions; then the objects, run-length coded
from the grid's top-left (objects_place): a byte from `$80` skips that
many - `$7F` tiles, a smaller byte is a tile, repeated n + 2 times when
the next byte n is below `$13`. Tiles from `$40` are monsters (added to
the monster table), `$3F` the players' start.

### Tiles

| Tile | What |
|---|---|
| `$00` | floor |
| `$01`-`$10` | wall pieces (joins in bits 0-3), `$10` alone |
| `$11`, `$12` | doors |
| `$13` | treasure chest |
| `$14`, `$15` | food (cider, which a shot destroys, and a plate) |
| `$16`, `$17` | potions |
| `$18` | amulet |
| `$19`-`$1E` | special potions: armour, carrying, magic, shot power, shot speed, fight power |
| `$1F` | key |
| `$20`-`$2E` | generators, three levels each: ghosts, grunts, demons, lobbers, sorcerers |
| `$2F` | trap |
| `$30` | transporter |
| `$31` | poison |
| `$33`-`$35` | crumbling wall |
| `$36` | exit |
| `$40`-`$6F` | monsters as they are drawn: six kinds, eight facings |

### The two alphabets

The panel font (`$6000`) draws ASCII less `$20`: text is stored as ASCII
capitals and print_centred subtracts `$20` from each character. Its own
glyphs: inventory icons `$01`-`$0F` (key 3, potion 4, the six powers),
SCORE `$1A`-`$1F`, ELF `$3B`-`$3E`, the GAUNTLET logo `$40`-`$6F`, WARRIOR
`$70`-`$77`, big title letters from `$C1` (top halves) and `$E1` (bottom
halves). A string is a length, a colour and the characters
(print_centred).

### Strings

"SHOTS NOW HURT OTHER PLAYERS", "SHOTS NOW STUN OTHER PLAYERS",
"FIND THE HIDDEN POTION", the six "EXTRA ..." power names and "NOW
HAS", "HAS JUST EATEN SOME / POISONED FOOD!", "YOU HAVE FOUND A /
TREASURE ROOM", "TREASURES", "BONUS", "NO BONUS", "LOOKS LIKE YOU LOSE!",
"INSERT SIDE 2 OF DISK / THEN PRESS SPACE BAR / TO CONTINUE GAME"
(unused), the file names, and "BOB " written to `$033C` by unused code
at `$99AC`.

## Sound

- Two music players. PLAYER-$E000 (music_play, music_frame), a full
  driver with 33 commands (music_commands), plays the level jingle
  (DITTIDATA, level_intro), 196 frames, and runs the title music
  (DATATITLE) for 900 frames, 18 seconds, when started at `$1000`, in the
  kit's 6502 simulator. Its note table is tuned for PAL: all twelve
  notes of its top octave fall within 10 cents of equal temperament at
  the PAL clock (`$8368` is B6, 1975.5 Hz).
- The tune player at `$A036` (tune_play, tune_command), simpler, plays the
  treasure-room tune (DATATREASURE). Its 96-note table (note_freqs) is
  tuned for NTSC (the tune runs 1,296 frames): 95 of its notes are within 10 cents at the NTSC clock;
  on a PAL machine the tune plays about 65 cents flat.
- The effects and what starts them (every call to sfx_start, `$CDDB`,
  and pickup_sounds, `$B853`): 0 a ghost hits and vanishes, 2 Death's
  touch, 3 a level begins, 4 a player fires, 5 a potion used or shot, 6
  into the exit, 7 a key, 8 hit by a fireball or a rock, 9 the amulet,
  `$0A` a monster's blow, `$0B` a transporter, `$0C` a lobber throws,
  `$0D` magic with no potion or a player joining, `$0E` doors opening, `$0F`
  a player dying, `$10` a trap, poison, a power, the walls turning to
  exits or a treasure room ending, `$11` treasure, food and potions.
  Effect 1 is in the table and nothing starts it. Lengths, run on the
  game's code in the kit's simulator: 6 frames (a shot) to 86 (a player
  dying), 492 for all eighteen (`test_sfx.js`).
- Sound effects: 18 (sfx_table at `$F000`), streams of two-byte steps
  (sfx_play, sfx_note) on whichever voice is free, voice 1 alone while a
  tune plays (sfx_start). When an effect on voice 3 ends, the zeroing
  meant for its frequency goes to `$D414`/`$D415` (its sustain/release and
  the filter cutoff's low bits); *live*, 76 such ends in 800 frames of
  shooting. The voice falls silent anyway, its sustain level now 0.

### Hardware register census

| Register | Use | Routines |
|---|---|---|
| `$D000`-`$D010` | sprite positions: masks (0, 1), shots and digits (2-5), players (6, 7) | sprites_init_masks, raster_masks, sprites_place |
| `$D011`, `$D012`, `$D016`, `$D018` | scroll, raster splits, screen and font selects | raster_arm, raster_frame, wait_raster, vic_screen, vic_font |
| `$D015`, `$D017`, `$D01C`, `$D01D` | sprite enables, Y-expansion (masks), multicolour, X-expansion off | sprites_place, sprites_init_masks |
| `$D019`, `$D01A` | raster interrupt | irq_install, the raster handlers |
| `$D020` | border: flashed while random_place looks for room | random_place |
| `$D021`-`$D023`, `$D025`-`$D02E` | background and sprite colours | panel_colours, raster_frame, sprites_place |
| `$D400`-`$D418` | the SID: effects on single registers, the music player all 25 | sfx_play, sfx_note, music_play, tune_command |
| `$D800`-`$DBFF` | colour RAM | maze_colours, panel routines |
| `$DC00`-`$DC03` | keyboard matrix and joysticks | keys_scan, scroll_decide |
| `$DC04`-`$DC07` | timers read as random numbers | generators_run, rock_throw, monster_from_level, exits_pick_one, treasure_clock_set |
| `$DC0D`-`$DC0F`, `$DD0D`-`$DD0F` | timer set-up and interrupt masks | irq_install, irq_kernal, cia_timers_start |
| `$DD00`, `$DD02` | video bank | vic_bank |

Never written: `$D01B` (sprite priority), `$D017`'s other bits, `$D024`.

## At the maze's seams

monster_colour and monster_colour_wrapped compare cell_pos_x twice and never
cell_pos_y, and make the second row's address with the character map's high
byte (`$30`). Where a monster stands across the right edge and that row begins
a new page, two colour bytes go into the character map (seen in the lockstep of
the port, `port/test/lockstep.js wraps`).

## Questions still open

- What follows level 255. level_start's counter (level_number, one byte) goes
  from 255 to 0, which is below 8, so the file asked for is LEVEL 000. The disk
  has none, the KERNAL's LOAD comes back with the carry set, and `BCS` at `$99FB`
  goes back and asks again: read this way, the game loads for ever. Traced, not
  tried, and no player has been taken there with the stick, so no page has it.

- Whether a Death ever inherits a drain count of 0: monster_remove and
  monster_kill do not move `$0700`, so a Death moved into the slot of a
  Death that drained its last touch would wrap the count to `$FF` on its
  next touch (death_drain, `$BC91`-`$BC9A`). Deaths sit at the front of
  the table, so the last monster is a Death only when no other kind is
  left; traced, not seen live.
- What the clouds `$B0`-`$B5` and the bars `$B6`-`$B7` are for: no traced
  code names those shapes.
- How the Wizard's and Elf's shots look, and whether the heroes differ in
  anything but their shapes, colour, shot power and magic: only the
  Warrior and Valkyrie were played.

## The listing's error rate

Seed 20261011, population 1,064 comments, a sample of 60 checked against
the bytes by an agent that wrote none of them, on the same model that
wrote them (`work/reports/checker.md`): 8 were wrong, 13 % (Wilson 95 %
interval 7 % to 24 %), a lower bound on the true rate, since a checker
misses some. What was wrong: three comments misdescribed what the code
does (treasure_end said it started the treasure tune, which it rewinds
and leaves off; monster_attack read monster_hits' carry as a missed
attack, where it means the player's counter-blow killed the monster;
music_voice_freq_hi said the voice state was laid out like the SID's
registers), two swapped or misread a table (shots_move paired `$BE70`
with X and `$BE80` with Y, the other way round; facing_hold called a
direction code a facing), one put the panel font's setting in the
start-up where the raster interrupt makes it, one named the column after
the potion icons where it is the first icon's, and one said nothing read
DATATITLE where two BIT instructions do. All eight were corrected, with
the comments that shared their beliefs: tune_init, which was also said
to set tune_on and clears it.

An audit by the kinds of claim the sample found wrong checked 29 of the
1,064 comments: every caller or jump a comment cites, against the
instruction there (13, none wrong), and every comment saying nothing
reads, calls or reaches something (16), against every instruction that
can touch it through an index of up to 16. It corrected 2: unused_97DE,
whose last six bytes are the power bits poison reads (`$97EE`,
power_bits), and poison, which left out the potion a player without
powers loses (found while the poison widget was built).

A second audit checked the 43 comments on the monster update and the
maze fonts against the code and the emulator, while How it works was
written, and corrected 9: monster_step stepped by two, not one;
monsters_run left out its stride and where it starts again; wrap_delta
and monster_target left out the distance's slip across the map's edge;
the three maze fonts said they differed only in the monsters; and
monster_remove and monster_kill said the last monster moves into the
slot, where Death's drain count stays behind.

No second sample has been drawn after the corrections, and no full audit
has been made.

## Live tests

- Health tick: non-stopping checkpoints on health_tick and the raster
  handlers over 1,501 frames: 23 calls, health down 23.
- Armour: a level-three grunt poked next to a standing player on level 2;
  load checkpoints on damage_taken (0 reads) and monster_damage (93), 187
  attacks.
- Hand-to-hand: a level-one grunt poked beside player one, the player
  pushing into it; stopped at `$C541`: X = 0; the grunt died in one blow.
- Idle timer: from the level 1 snapshot, the walls became exits within
  6,250 frames; 1,562 main-loop passes and 1,562 idle_timer calls in that
  time.
- Poison: a poison tile poked beside the Warrior with health 2000; health
  byte `$1F` after, the panel's hundreds digit a stray glyph. Again with
  health 50: `$FF47` after the message, `$FF07` 2,560 frames later.
- Hidden potion: on level 8 the roll forced to 4 at `$A468`: the message
  printed, hidden_potion_place stopped at its checks, no special potion
  in the grid.
- Voice 3: store checkpoints on `$D414`/`$D415` and `$D40E`/`$D40F` while both
  players fired for 800 frames: 76 effect ends on voice 3.
- The page's ports, against the game's code in the kit's 6502 simulator on
  the committed listing: `test_music.js` (all three tunes, every SID write
  of every frame), `test_levels.js` (level_build, grid_draw and
  the monsters for all 128 files, 4,341 monsters).
- The chambers on How it works, Discoveries, Graphics and Controls:
  `test_stages.js` plays each in node and holds it to what its page says.
  They run the port (`port/src/`), which `test_play.js` holds to the game's
  code in lockstep, on levels of the pages' own (`port/page/stage.js`).
- Monster scheduling and aiming in the emulator (`work/live11.py`,
  `work/live12.py`): stops at `$BB2E`, `$BB8B`, `$BD06` and `$BF7D` on
  level 2 with both players in.
- The rebuilt frame: one frame of level 2 recorded with `frame.py
  capture`, drawn by `site/lib/c64.js`: 104,448 of 104,448 pixels match.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- Every section but the hidden potion's and the two messages' is a chamber (`port/page/scenes-discoveries.js`), played by `test_stages.js`: poison at 50, 1250 and 2050 health leaves `$FF`, `$11` and `$1F` in the hundreds byte; Death after 0 to 7 shots; the Wizard, the Elf and the Warrior at a generator; the armour; a ghost from each side at two strengths; poison drunk by player two; a generator at 1,590 and 1,490 points; a Wizard who joined late; a blow by each player; the choice across the seam.
- `test_slips.js` shows the same on the game's own code: the poison's payer, the ghost's touch, the generator's blast, Death's price, and the Wizard, walked by the stick from the start of level 1 to the nearest generator, 620 points up after 1,000 frames of pushing with the generator as strong as before.
- In the emulator, a Warrior poisoned with 50 health had `$FF` `$47` after the message, two stray glyphs on the panel, and `$FF` `$07` forty ticks later, still in the game.
- In the emulator a level-three grunt was put beside a standing player: in 187 attacks the game read monster_damage 93 times, on alternate attacks, and the six armour values not once.
- In the emulator, the two routines left exactly those counts for each player at each stage.

### controls.html

- `test_keys.js` runs the page's gx-keys block on the committed listing for 17 cases the page states (SPACE, the row-7 keys, the F keys, fire and right held on joystick 1, joystick 2), and the same routines on the simulator directly: every stick byte and every potion used is the same, and as the page says.

### graphics.html

- The room of section 02 is a chamber (`port/page/scenes-graphics.js`). Its drawing from above (`port/page/view.js`, drawMaze) was compared with `C64.renderFrame` of the same frame: the same in every pixel but the black strips' column, and a shot's place, which the sprite registers show a frame later.
- The title's picture and the selection's are the files SPIC F GAUNTLET and MODED OPTION, bitmap, screen and colours, as `port/test/front-files.js` holds them. The first has no logo in it: the letters are the six sprites of GAUNT.SPR alone.

- The heroes' shapes are the PLYRS.SPR and GAUNT CHR bytes the How it works page embeds; the monsters, tiles, fonts and the shapes `$A0`-`$BF` come from the listing.
- The rebuilt frame: drawn by the site's renderer from the frame `kit/c64/frame.py` recorded: all 104,448 pixels match the emulator's own picture of the same frame.

### index.html (Overview)

Rebuilt on 21 December 2026 from scans read page by page on the Internet Archive; every score, price and date on the page was read off the page image, not the text layer. Leaf nN of a scan is usually printed page N+1; Computer & Video Games 66 is the exception (leaves n107-n108 are pages 100-101), and the Gauntlet review in Computer & Video Games 63 and the two advertisements carry no legible page number, so the page gives none.

- Commodore User 37, October 1986, "Run the Gauntlet!" by Mike Pattenden, pages 26-31 (leaves n25-n30, n27 an advertisement): Bob Armour, Kevin Bulmer, Tony Porter (the Amstrad programmer) and Bill Allen; 212 ghosts and "at least two hundred on screen"; Allen's "at least fifty of the sound effects and any speech"; the arcade game's 163 levels done and "swine" levels added; eight or nine levels a load on cassette; release in late November.
- Commodore User 40, January 1987, pages 18-19, Eugene Lacey: 9 overall, Screen Star, £9.99 cassette, £14.99 disk, "several hundred scrolling levels".
- Computer & Video Games 63, January 1987, the pages marked Reviews 10 and 11 (leaves n35-n36), reviewer "Tim": Amstrad version tested; graphics 9, value 9, sound 8, playability 10; C+VG Hit; Game of the Month in the contents.
- Zzap!64 22, February 1987, pages 20-22: reviewers JR, R.E. and GP, named in the staff list (leaf n2) as Julian Rignall, Richard Eddy and Gary Penn (editor); 512 levels in the standfirst and in Lastability; overall 93 %, Sizzler; cassette levels in a set order.
- Your Commodore, March 1987, page 28, Marie Curry: Game of the Month; originality 6, graphics 7, playability 10, value 10; £9.95 tape, £14.95 disk; treasure-room limit "usually 10 seconds" (left off the page; the game gives 20 to 30 game seconds).
- Commodore User 41, February 1987, page 77: Gallup charts, Gauntlet 2 among C64 games behind Paperboy, 1 in the general chart.
- Computer & Video Games 66, April 1987, pages 100-101: Golden Joysticks, Game of the Year; Arcade Game of the Year runner-up to Uridium.
- Computer & Video Games 83, September 1988 (leaf n50): U.S. Gold's advertisement for History in the Making, "over 300,000 sold". The page gives it as U.S. Gold's claim.
- Compute!'s Gazette 53, November 1987 (leaf n6): Mindscape's advertisement, $34.95 by post for the C64/128.
- Zzap!64 26, June 1987, page 78: the high-score table lists Gauntlet: The Deeper Dungeons (US Gold).
- Mindscape's manual: armour 20 %, 30 %, none, 10 % (leaf n3); the walls disappear after 30 idle seconds and turn into exits 30 later (leaf n6).
- Game Informer, "Director's Cut: Ed Logg Interview", Matt Helgeson, 10 August 2012: Dandy, brought into Atari by Robin Ziegler.
- Left off as resting on a wiki alone: the arcade game's release month, its speech chip, Mindscape's release month, other publishers named by C64-Wiki, the 200,000 copies, and the Deeper Dungeons' reception.
- The history table's code side: the 128 files and level_pick (Levels, above), the 192-entry monster table (Memory layout), the eighteen effects (Sound), the unread armour values (Players), and idle_timer (The idle timer).

### levels.html

- The page builds each file with the port's level_build, deaths_first, grid_draw and monsters_draw_all, over the game's bytes from the listing, and draws the maps with the maze's fonts.
- `test_levels.js` calls the game's own code on the kit's 6502 simulator for all 128 files: every byte of the tile grid, both maps, the fonts' wall glyphs, and the tile colours is the same, with 4,341 monsters placed. It holds the page's byte-by-byte account of a file (gl-trace) to the finished grid, square by square, and its run through the dungeon (gl-order) to the rule: 7 fixed levels, five more, a treasure room, then three to six levels from room to room.

### mechanics.html

- In the emulator, with the Warrior and the Valkyrie playing, the Warrior's values matched his column.
- In the emulator, a Wizard who joined on level 1 had shots of `$40`, magic of `$40` against monsters and 1 against generators, and could hurt generators by hand; the Wizard's own values come in only after a death.
- In the emulator, with 52 monsters on level 2, every working pass visited 26 slots, the even ones and the odd ones in turn, and one pass stopped after 10.
- The monster still heads the right way, but it can pick the wrong player: in the emulator, with both players near the bottom of level 2 and monsters seen across the seam at the top, 13 of 60 aims went to the farther player.
- In the emulator, from 129 seconds left the walls became exits within 6,250 frames.

### music.html

- Each button runs the game's code on the kit's 6502 simulator in the page and plays what it writes through the site's model of the SID. The treasure tune "in tune" is the same writes with each frequency times 1,022,727 / 985,248, the American clock over the European.
- `test_music.js` runs the page's players beside the same code called on the simulator directly, on the committed listing: every register write of every frame is the same for all three tunes, to their ends.
- `test_sfx.js` runs the page's core beside the kit's 6502 simulator on the committed listing: every register write of every frame is the same for all eighteen effects, to their ends.

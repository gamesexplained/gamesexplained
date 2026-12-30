# Shinobi — verified technical facts

Current truth for this game. How the understanding developed is in
`agent-history.md`. Every fact names the routine or table it comes from.
Unless marked *live*, a fact comes from reading the code in the parts'
snapshots (`orientation.md`).

## Build

- Virgin Games 1989, PAL, original disk (`media.json`). The boot program
  checks for drive error 21 on track 1 sector 0 (the copy protection),
  loads `A7` (loading picture and loading tune), which loads `SHINOBI`
  at `$0801` and jumps to game_start `$1904` (*live*).
- The ending names Random Access as producer, Simon Pick (programming),
  Ned Langman (graphics), "TINY WILLIAMS" (loading music), Nick Pelling
  (disk loader), Jacco (tape loader assistance) and Daniel Marchant
  (game testing and management) (end_credits `$C800` in mission 5, *live*).

## Memory layout

| Thing | Where |
|---|---|
| Engine code and tables | `$0801`-`$BFFF` (part `engine`) |
| Mission file: sprite frames `$91`-`$A3` | `$6400`-`$68FF` |
| Mission file: block definitions, 16 characters each (4 × 4) | `$C000`-`$CAFF` |
| Rooftop characters and map for the bonus stage and title | `$CB00`-`$CEFF` |
| Colour of each block | `$CF00` |
| Stage character set, boss character set | `$D000`, `$D800` |
| Maps and property maps | `$E000` on |
| Spawn lists, stage tables | `$FD80`-`$FEFF`, `$FCC0`-`$FCFF` |
| Play screens (double-buffered), panel screen and font | `$4800`, `$4C00`; `$5000` |
| Player pose halves, copied into `$5400`/`$5480` each frame | `$8000`-`$899F` |

## Stages

- Five missions; mission 1 has two stages and a boss stage, missions 2
  to 5 three and a boss stage (`$FCF5` in each file).
- A stage's map is blocks of 4 × 4 characters; a second map of the same
  size holds each block's property: the low three bits the ground (7 is
  the exit), the high bits a spawn mark naming the object type
  (spawn_from_map `$8C3F`, spawn_object `$89A0`).
- Colour comes from the block, not the character: colour_fill_row
  `$11A0` writes the block's `$CF00` entry over its four columns (*live*:
  colour RAM checked against the map).
- The exit works only once hostages_left `$AA14` is 0 (main_loop `$13E3`).

## Objects

- Four enemy slots, drawn by the raster interrupt in two pairs (sprites
  4-5 and 6-7) with splits between them (build_raster_list `$21DD`).
- Types (type_move_lo `$9CD3`): 1, 5, 13, 14 a guard with a hostage; 2
  a leaper; 3 a walker; 4 a gunman; 6 the ninja drop_in_enemy sends; 7
  and 9 a lone hostage; 8 a thrower; 10 a hopper; 11 a fighter who takes
  two hits; 12 a boss slot that does nothing itself.
- No spawn list holds type 7; type 9 is what a guard's hostage becomes
  when the guard dies, and the lists hold some as well.
- Types 13 and 14 give the gun power-up when their hostage is rescued
  (hostage_check `$A16A`): stars fly at 5 pixels a frame instead of 4 and
  hit enemies whose vulnerability bit 1 is set (hit_enemies `$B862`).
- An enemy that is killed comes back: update_objects `$9D22` puts its
  spawn mark back in the property map, so it is spawned again when its
  place scrolls into view (hostages and their guards excepted).
- drop_in_enemy `$9513` sends a type 6 (type 3 on mission 1) every 150
  frames off the boss stage and off mission 2's third stage.

## Player

- Five lives as five set bits (`$0818` = `$1F`), shifted right on each
  death (play_round `$1AB6`).
- A stage won with no star hitting an enemy pays SPECIAL BONUS, 20,000
  points (skip_bonus `$1903` stays 0; stage_won).
- Two players: only one mission file is in memory, so a player who
  finishes a mission first sees PLAYER 1 WAIT FOR NEW MISSION and the turn
  passes until the other has finished it (next_turn `$1A25`; not seen
  live).
- A round lasts 3:00 (tick_timer `$261A`); at 0 it is time over.
- Ninja magic, once a round (cast_magic `$2A35`): every enemy on screen
  is marked hit, and the stage's own magic routine runs (`$FCFC`).
  Unused magic scores 5,000 at the end of a stage (stage_won `$1C1D`).
- Fire throws a star and also makes a sword stroke 24 pixels in front,
  which hits close enemies (hit_enemies `$B862`).
- Up jumps (jump_speed `$F7`); the big jump to the other floor is
  cursor-right or fire, fire with up, fire (big_jump `$8DFC`).
- Touching an enemy's feet kills; touching higher knocks the player back
  (enemy_contact `$BAF0`).

## Bonus stage

- Between missions 1-2, 2-3, 3-4 and 4-5 (bonus_stage `$AEEB`), 20, 30,
  40 and 50 ninjas (bonus_counts `$AEE2`). A ninja that reaches the
  player ends the turn (ninja_strike `$B3B3`); stopping them all shows
  PERFECT and adds a life (bonus_play `$B0BF`).

## Bosses (mission files)

- Mission 1: a figure in characters throwing curving fireballs; magic
  takes 2 from boss_power (zero page `$31`, 5 at the start) (*live*).
- Mission 2: a helicopter in characters moved by whole-screen fine
  scroll, dropping fighters; its nose is the weak spot (*live*).
- Mission 3: a wall of 20 statues that advances and crushes, then a
  three-sprite figure throwing bouncing objects (*live*).
- Mission 4: a red ninja who leaps when the player jumps near him; only
  head hits count (*live*).
- Mission 5: a ninja with an afterimage trail and flashes; at power 0 the
  ending runs (the_end `$F61B`): the story and credits scroll, then the
  lives are set to 0 and the game returns to the title (*live*).

## Sound

- The game plays no music; the only tune is the loading tune in `A7`.
  The engine plays ten sound effects, each 16 frames of a frequency's
  high byte (play_effect `$BD1B`, effect_pitch `$BC5C`).

## Controls

- Joystick port 2. P pauses; Q quits to the title. Keys stand in for the
  stick: Z, X, C, right SHIFT, cursor-down, cursor-right, SPACE
  (extra_key_row `$3B61`).
- Cheat: W, S, C, I, K, P and colon held together refill player one's
  lives and win the round (check_cheat `$1CCF`, *live*).

## Accuracy

- Sample seed 2212: 17 of 60 comments wrong, 16 of them in a detail
  (28 %, 95 % interval 18 % to 41 %); all 17 fixed, and the related
  comments the checker pointed to. A full audit is recommended.

## Bugs and leftovers

- move_hopper `$AAED` leaves with RTS instead of the jump back to
  update_objects, so the slots after a hopper that was hit miss a frame.
- move_fighter `$ABE1` writes the leap frame into the direction byte
  `$0C35` instead of the frame `$0C11`.
- knocked_move `$9D85` subtracts 0 when pushing left, so a knock to the
  left does not move the enemy.
- Captions TIME OVER, GAME OVER and, for a practice mode, LEFT, KNEEL,
  RIGHT, FIRE, JUMP, BIG JUMP,
  MAGIC, and the messages KEEP MISSION 1 Y OR N, LOADING MISSION 1 and
  FEEL THE SUSS are never shown; bonus state 3 is never set.
- unused_split_test `$92F6` and unused_screen_test `$93F3` are never
  called.

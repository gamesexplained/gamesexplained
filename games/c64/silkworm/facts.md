# Silkworm — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. *Live*
means seen in VICE or on the kit's model of the machine
(`kit/c64/machine.js`) running the game's own code from that snapshot.

## Build

No version marker. The title says CONVERSION BY RANDOM ACCESS, PROGRAMMED
BY WARREN MILLS, GRAPHICS BY EDWARD LANGMAN, © TECMO LTD 1988. The working
name SILKWIND stands in quotation marks at `$0806`.

## Memory layout

| Thing | Where |
|---|---|
| Objects, 24 slots, one array a field | `object_x`, `object_x_high`, `object_y`, `object_colour`, `object_shape`, `object_type`, `hits_left` |
| Players | slot 1 the helicopter, slot 2 the jeep |
| Character bullets, 10 slots | `bullet_x`, `bullet_y`, `bullet_kind` and the pointers after them |
| Status screen | `$0400`, characters at `$2000` |
| Playing field, two screens | `$C000`, `$C400`; sky characters `$C800`, ground characters `$D000` |
| Sprite shapes `$60`-`$FB` | `$D800`-`$FEFF` |
| Level number, 0 to 10 | `level` (`$FF`) |

## Timing

- The bottom interrupt runs once a frame, 50 times a second, and sets
  `frame_flag`; `main_loop` waits for it, so a pass is a frame unless the
  pass takes longer than one.
- The ground scrolls 1 pixel a frame and the sky half a pixel
  (`scroll_step`). A wave is 82 steps of 64 pixels (`level_end_at`), 5,248
  frames or 105 seconds, and then the boss.
- `run_clocks` counts 50 passes to a second.
- With endless lives, 12 automated games took 73,000 to 78,000 frames
  for the 11 waves, about 25 minutes (*live*).

## Controls

- One player, either vehicle: joystick 2 (`read_joysticks`, *live*).
- Two players: the title says PORT 1 HELI, PORT 2 JEEP. On a freshly
  loaded game joystick 2 flies the helicopter and joystick 1 drives the
  jeep, the other way round. `ports_swapped` is set by a one-player jeep
  game and cleared by a one-player helicopter game, never by a two-player
  start, so after a jeep game the ports match the title (*live*).
- Helicopter: eight ways, 2 pixels a frame (3 sideways with the speed
  upgrade); the button fires a bullet forwards and a bomb downwards.
- Jeep: left and right; up jumps; with the button held, up turns the gun
  towards the back and down towards the front, one of 12 steps every
  three frames (`turn_gun`); the button fires along the gun.
- RUN/STOP pauses (`check_pause`). A second player joins at any time with
  his button, until the game is over (`check_join`).

## Graphics

- 24 objects share eight sprites. `sort_objects` puts them in order of
  height without a comparison: it writes each number into the stack page at
  half its height and then pulls the page back off the stack. Six
  splits (`mux_split_low`) load the sprites four at a time.
- Sky and ground are two strips of one screen with a fine scroll, a
  character set and three colours each, switched at line 200
  (`irq_ground`).
- Each strip has two screens. While one is shown, `scroll_step` copies the
  other a character to the left, a row at a time, and swaps them every
  eight pixels. Colour RAM is not doubled: the sky's is one colour a
  level, and the ground's four rows are moved in one go
  (`shift_ground_colours`).
- The players' level shots are characters, not sprites. `draw_bullets`
  saves what lies under each and `erase_bullets` puts it back.
- Eleven landscapes come from seven block sets and four character sets.
  Waves 1 and 10, 2 and 5, 3 and 9, and 6 and 8 share a set.

## Mechanics

- **Attacks.** `choose_attacks` draws from one list of 213 bytes,
  `attack_list`, at the level's offset plus a step for every 512 pixels of
  ground plus a random 0 to 3. Two attacks run at a time and never the
  same one. `spawn_waves` sends their objects while fewer than
  `object_limit` are out, 8 in wave 1 and 18 from wave 9.
- **The goose.** `kills_to_goose` starts at 64, stands under WAVE in
  hexadecimal, and counts down with each kill. Then `task_goose` flies in
  five parts. Shooting the neck before they join leaves four tokens
  (`break_goose_apart`), two a player; the finished goose, 25 hits in the
  head, leaves two (`destroy_goose`).
- **Tokens.** Each player's next token is double fire, then speed, then
  10,000 points, by what he lacks. In a two-player game each token
  belongs to one player and the other cannot take it (`collect_token`).
- **Upgrades** go with a life (`lose_life`), but the count in `pickups`
  does not: from ten tokens on `apply_pickups` gives double fire back on
  the next pass, and from fifteen the speed (*live*).
- **Mines and clouds.** A shot landmine (`destroy_mine`) leaves a plasma
  cloud. Touching it raises a shield of 256 frames; a second cloud under
  a shield sets off a smart bomb (`run_shield`), and so does shooting a
  cloud (`shoot_cloud`). A shot mine sets the helicopter's shield time to
  250, the jeep's not.
- **Shield.** Touching an enemy under a shield destroys it for 200 points
  (`ram_enemy`).
- **Score.** Every hit scores 200, whether or not it destroys
  (`hit_with_bullets`, `hit_with_shots`).
- **Bosses.** Odd waves the twin-rotor gunship, even waves the giant
  tank, 40 hits each. Waves 3, 5 and 7 have a tower of eight segments
  halfway (`spawn_tower`).
- **The gunship's height** follows the helicopter, but the jeep's joystick
  overrules it: left sends it up, right or the button down
  (`move_gunship_height`).
- **End.** After wave 11 `show_bonus` counts down 3,030 seconds at 100
  points each, 303,000, and returns to the title (*live*). There is no
  ending screen.
- **Extra lives** every 50,000 points are written (`extra_lives`) but an
  `RTS` stands in front of them. With it replaced by a `NOP` the routine
  works (*live*).
- **Stray bullets write into the program.** `make_heli_bullet` marks a
  bullet live before it has written the high bytes of its pointers. When
  the interrupt draws the bullet in between, the high byte left behind is
  `$6E`, and `erase_bullets` writes a character code and a colour to
  `$6E00`-`$6EFF` on the next frame. At `$6E04` it turned an `LDA` into a
  `JSR` and the game crashed at the next kill by a sprite shot (*live*, in
  the simulator, in an automated game with the lives topped up).
  The interrupt can only fall there when a pass runs over its frame.

## Data tables

| Table | Holds |
|---|---|
| `update_low`, `death_low` | per object type, the routine for each frame and the one for its end |
| `can_be_shot`, `harmless`, `dies_in_smartbomb` | per type, one flag |
| `spawn_records` | 23 records of 8 bytes: X, Y, X's ninth bit, shape, colour, type, hits |
| `formation_low`, `attack_count`, `attack_gap`, `attack_low`, `attack_range` | per attack: spawner, objects, passes between them, height |
| `level_sky` to `level_ground_multi2` | per level, colours |
| `missile_scripts`, `goose_path`, `jump_steps` | flight paths |

Object types that no code makes: `$02`, `$04`, `$05`, `$09`, `$0B`, `$0C`,
`$0E`, `$14`, `$17`-`$19`, `$1B`, `$1F`, `$29`, `$2B`, `$2D`-`$2F`, `$32`,
`$35`-`$37`, `$3A`-`$3C`, `$3F`, `$45`-`$47`. Attack 11, a green gun on the
ground, has a spawner and no place in `attack_list`.

## Sound

Eleven effects, no music. `play_effect` gives each new effect the next of
the three voices; `update_effects` plays eight pitches in a loop, two
passes each, and the sound ends by its envelope. No other instruction in
the image writes the SID (register census).

## Register census

| Register | Use | Routine |
|---|---|---|
| `$D000`-`$D010`, `$D027`-`$D02E` | sprites, by the splits | `load_sprites_0_3`, `load_sprites_4_7` |
| `$D011`, `$D012`, `$D019`, `$D01A` | display and raster interrupt | the interrupt handlers |
| `$D016`, `$D018`, `$DD00` | fine scroll, screens, bank | `irq_field_top`, `irq_ground`, `irq_bottom` |
| `$D01E`, `$D01F` | never read: collisions are worked out from positions | |
| `$D020`-`$D026` | colours | `start_level`, the handlers |
| `$D400`-`$D418` | effects | `play_effect`, `update_effects` |
| `$DC00`, `$DC01` | joysticks, RUN/STOP | `read_joysticks`, `check_pause` |

## The listing's error rate

## Live tests

- The two-player port swap: each stick pushed right for 20 frames after a
  two-player start, from the hand-over and after a one-player jeep game.
- Upgrades after a death with 10 and with 5 tokens.
- The end of wave 11: the bonus counted down and the cold start reached.
- `extra_lives` with and without its `RTS`: score taken from 49,800 to
  50,000.
- Twelve whole games with endless lives on the simulator, all reaching
  the end of wave 11, and one that crashed through `$6E04`.

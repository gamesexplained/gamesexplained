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
  head, leaves two (`destroy_goose`), one a player. The tokens of a player
  who is not in the game explode, so one player gets two or one (*live*).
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
  `$6E00`-`$6EFF` on the next frame. The interrupt can only fall there when
  a pass runs over its frame. In a game played on the joystick alone from
  the cold start (`sw-ghost` on the Discoveries tab, 1,914 moves of 12
  frames each), the byte hit was `$6E8A`, in the instruction that stores
  the high byte itself; the next bullets wrote to `main_loop` and the
  processor met a JAM at `$1115` some 160 frames later, in wave 4 (*live*,
  in the simulator with the video chip's fetches on). A second such game
  damaged `$6E54` in wave 9 and played on. VICE jammed once at `$117F` in
  an automated game; that one was not traced.
- **Attacks do not come faster.** With a helicopter that cannot be hurt and
  fires constantly, 4,700 frames of each wave sent 74, 50, 56, 47, 76, 42,
  43, 38, 50, 56 and 60 attacks in waves 1 to 11 (mean of two runs, *live*
  in the simulator), with 4 to 6 objects out on average and 14 at most. In
  wave 9 the draw came 294 times, found a free place 182 times and gave 59
  attacks: the rest were refused for the same attack running or for the
  ground's 48 passes.
- **The cut boss loses its head.** It holds the helicopter at line 100 and
  flies there itself, so its aimed shots share the line. With more than
  eight objects at one height the last by slot number, the head, gets a
  sprite whose line has passed.
- **The turret's flag.** `turret_out` is not cleared when the turret is
  shot, so `spawn_turret` returns at once until step 78. The attack is in
  reach of waves 4 and 10 only. The diving helicopter tests the same flag,
  but no wave can draw both.
- **The list's unused end.** Waves 1 to 8 start at 0, 17, 34 to 119 in
  `attack_list`, wave 9 at 1, wave 10 at 48 and wave 11 at 40. A wave
  reaches 14 entries from its start, so nothing past 132 of 213 is drawn.
- **The cut boss.** Spawn records 20 to 22 (`record_cut_boss`), type `$3F`,
  spawned by hand through `$5FD6`, fly in and fire (*live*).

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

Effect 10, the players' gunfire, has `$80` in `effect_wave`: noise with the
gate closed. From a silent voice the model of the chip gives no output for
it, against peaks of 0.18 to 0.25 for the other ten.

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

On 24 December 2026 a checker that wrote none of the comments, on the
model that wrote them (claude-opus-5-6), checked 60 of the listing's
1,279 comments, drawn at random with seed 20261224. It found 14 wrong in a
detail, 23.3 % (95 % interval 14.4 % to 35.4 %). All 14 were corrected,
with some 20 others that repeated the same mistakes. The rate is far over
the mark of one in 30, so an audit of the whole listing is recommended.

## Live tests

- `test_ports.js` holds the pages to the game's code: the choice of
  attacks (3,652 cases), the characters and colours of 11 landscapes, the
  writes of 11 effects over 70 frames, the outcomes of the scenes and the
  crash.
- The landscapes were also compared pixel by pixel with whole frames of
  waves 1, 3, 4, 6, 9 and 10: they differ only in the first line, which
  the split hides, and the last line or two, which already show the
  ground's colours.
- The two-player port swap: each stick pushed right for 20 frames after a
  two-player start, from the hand-over and after a one-player jeep game.
- Upgrades after a death with 10 and with 5 tokens.
- The end of wave 11: the bonus counted down and the cold start reached.
- `extra_lives` with and without its `RTS`: score taken from 49,800 to
  50,000.
- Twelve whole games with endless lives on the simulator, all reaching
  the end of wave 11, and one that crashed through `$6E04`.

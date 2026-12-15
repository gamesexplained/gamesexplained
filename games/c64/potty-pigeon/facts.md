# Potty Pigeon — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Cosmi's American disk release of 1986 (`orientation.md`). The game is
Gremlin Graphics' of 1984; Cosmi changed it in four places, listed in
`orientation.md` under "The Cosmi changes": a pause key (`pause_check`,
`$9C75`, and five gates `$9C40`-`$9CA8`), the main loop's first call
(`$C001`, `JSR $9C75` where the Gremlin release has `JSR $CF29`), the
reset trap's copy (`$64A8`) and the disk command at `$9FF2`.

The second change has a consequence for the whole game: `ingame_tune`
(`$CF29`) is the only caller of `twig_or_nest_check` (`$56B1`, by its
closing `JMP`), and that routine is the only way to pick up a twig, to
put one in the nest (`score_twig`, `grow_nest`) and to turn the flight
round at the nest (`reverse_direction`). In this release none of them
runs: no twig can be picked up, the nest never grows, and
`check_nest_built` (`$6260`), which ends a level when the nest's right
half reads `$51`, never ends one. Play goes on at the starting level
until the time bar or the dangers take the last life. *Live*: a pigeon
held over a twig for 40 passes never took it; with `$C001`-`$C002`
changed to `$72 $9C` (`JSR $9C72`, the three bytes Cosmi left in front of
`pause_check`) it took it within 4 passes; on the crack of the Gremlin
release (`orientation.md`), unchanged, the pigeon took it too.

The older copy of `TOP` at `$9600`-`$9FF1` matches `$C000`-`$C9F1` byte for
byte except in three places: its first instruction is `JSR $CF29` where
`TOP` has `JSR $9C75`; one variable, `$9F55` against `$C955`, is `$00`
where `TOP` has `$01`; and `$9C40`-`$9CB0`, where Cosmi's pause code is
written over it (compared in `work/entry.vsf`).

## Memory layout

| Thing | Where |
|---|---|
| Processor port | `$01`: `$37` at the hand-over, `$36` in play (`bank_out_basic`, `$1F36`) |
| Zero page | tune pointers `$DC`-`$E5`, the left-right control `$CB`, pointers `$F0`-`$F1`, `$F9`-`$FF` |
| Vectors | IRQ `$0314` (`irq_play` `$1000`, `title_interrupt` `$5F6F`, `game_over_interrupt` `$CD8B`); NMI `$0318` (`on_restore` `$1385`) |
| Map pointers | `$0341`-`$0342` the window's left edge, `$0343`-`$0344` its right edge |
| Screen | `$0400`; sprite pointers `$07F8`-`$07FF` |
| Character set | `$0800`-`$0FFF`; `$0800` is also the pause flag; `$0FFC`-`$0FFF` are code and `irq_band` |
| Play interrupt and its routines | `$0FFC`-`$1F3A` |
| Sprite table | `sky_objects`, `$1770`-`$17B9`, copied to the chip band by band |
| Game variables | `$17BA`-`$17DB`, `$5618`-`$5653` |
| Cat's leap, walker's path | `cat_leap` `$1F3F`, `walker_path` `$1FAE` |
| Sprite shapes | `$2000`-`$3E7F` (frames `$80`-`$F9`), `$3F80` (`$FE`, the empty frame) |
| Rows below the map | `bottom_rows`, `$3E80`-`$3F47` |
| Landscape map | `landscape_map`, `$4000`-`$5617`: 404 columns of 14 bytes |
| Level and title code | `$5654`-`$69E9` |
| Tunes | death tune `$8500`-`$886B`, title tune `$8900`-`$90B2` |
| Pause routines | `$9C40`-`$9CB0` |
| Twig buffer | `$A000`-`$A1FF`, RAM under BASIC, built at start-up: the ground row with its twigs |
| TOP | `$C000`-`$CFEF`: the main loop, scrolling, hit tests, death, game over, `ingame_tune` |

What the files carry that is not the game is listed in `game.json` under
`coverage.exclude`: runs of spaces, a disassembler at `$7800`-`$84FF`
(its table of 6502 mnemonics at `$7D00`-`$80FF`), an older copy of TOP's
first 2,560 bytes at `$9600`-`$9FF1` that starts with the Gremlin
release's `JSR $CF29`, and notes past the tunes' ends.

## Timing

- The main loop (`main_loop`, `$C000`) waits for raster line `$D8` in
  every pass (`wait_raster_D8`, `$C79F`). *Live*: 500 passes in 500
  frames standing, flying left at speed 8 and flying right at speed 8;
  at speed 8 every pass shifts the screen a whole character.
- Jobs that take turns between passes (*live*, 1,200 frames): the car
  crashes every 2nd pass (600), the dropping's hit tests and
  `check_nest_built` every 4th (300), the pigeon's collisions and the time
  bar every 4th (300), the wing beat and the left-right control every 5th
  (`every_fifth_pass`, 240), the dropping and up-down on the other four
  (960). The birds move in the interrupt, every frame (1,200).
- The time bar (`step_time_bar`, `$CB79`) takes a step every 30
  collision passes, so every 120 frames (*live*: 10 steps in 1,200
  frames). Its 33 characters empty after 132 steps (four a character: a
  character that reaches the empty `$CB` also steps its left neighbour),
  15,840 frames: 5 minutes 16 seconds on a PAL machine, at 50.125 frames
  a second. A lost life fills it again (`restart_level` goes back through
  `start_level`, which draws it full). *Live* on the kit machine: 27
  characters into the bar after 3,000 frames, full again after the pigeon
  flew into the road.
- `irq_play` runs six bands a frame, at lines 0, `$53`, `$78`, `$9B`,
  `$AF` and `$B3`.

## Controls

`read_controls` (`$133C`) runs in the bottom band of each frame and folds
joystick port 2 and the keyboard into one code in `$CB`: `$0C` left,
`$17` right, `$40` neither.

| Action | Joystick 2 | Keys | Routine |
|---|---|---|---|
| Left | left | any key in matrix column 4 on rows 0-6: F1, Z, C, B, M, `.`, right SHIFT | `read_controls`, `left_right_control` |
| Right | right | any key in column 7 on rows 0-5 and 7: cursor down, left SHIFT, X, V, N, `,`, RUN/STOP | the same |
| Up | up | any key in column 2 on rows 0, 1 and 3-7: cursor right, A, G, J, L, `;`, CTRL; not D | `move_pigeon_up_down` |
| Down | down | any key in column 7 on rows 0, 1 and 3-7: cursor down, left SHIFT, V, N, `,`, `/`, RUN/STOP; not X | the same |
| Drop | fire | column 4 on any row but 1: SPACE, C, B, M, F1, `.`, right SHIFT | `update_dropping` |
| Pause | | column 5 but `=`: F3, S, F, H, K, `:`, C= | `pause_check` |
| Resume | | column 6 but `↑`: F5, E, T, U, O, `@`, Q | the same |
| Start | fire | SPACE | `check_start` |
| Start at level 1-9 | | 1 to 9 on the title | `choose_level`, `level_keys` |
| Back to the title | | RESTORE | `on_restore` |

Keys in two lists do both at once. *Live* on the kit machine
(`kit/c64/machine.js`, the game's own code), 40 frames of each key held in
play: V, N and cursor down sped the pigeon right and moved it down; C and
F1 turned it left and dropped; X sped it right only; Z turned it left
only; the slash moved it down only; SPACE dropped only; A moved it up; D
did nothing.

Left and right change the speed, 0 to 8 pixels a pass, one step every
fifth pass; to turn, the pigeon slows to 0, stands for a fifth-pass and
starts again at speed 1 (`left_right_control`, `$C168`). Up and down move
it 2 lines on four passes of five (`drop_or_move`), between lines `$3C`
and `$DA`.

## Graphics

- The landscape is multicolour text, 38 columns: band 1 of `irq_play`
  (line `$53`) writes the fine scroll `$17BA` to `$D016`
  (`set_fine_scroll`), so only the scenery below the sky scrolls smoothly.
- Scrolling (`scroll_right`, `scroll_left`): the fine scroll moves by the
  speed; past a character the screen from row 5 to row 23 moves one byte
  in memory, and a new map column of 14 characters goes down column 0 or
  column 38. Every sprite on the landscape moves with it
  (`shift_sprites_right`, `shift_sprites_left`); clouds and band 2's
  scenery move at half the speed, rounded up flying left and unevenly
  flying right (`shift_clouds_right`, `shift_clouds_left`).
- The map loops every 402 columns (`wrap_map_end`, `wrap_map_start`).
  Going right, column 403, a copy of column 1, is followed by column 2;
  going left, column 0 is followed by column 401. So column 402 shows
  only going right, in the place of column 0, and differs from it in one
  character (row 16).
- Sprites are reused down the screen in bands (`irq_play`): sprite 1 is
  a bird in bands 0-3 and the walker at the bottom; sprites 4-7 are the
  two sky pairs at the top, band 2's four double-size scenery shapes,
  and the two cars at the bottom.
- Sprite frames: `$80`-`$97` the pigeon (the rival pigeon shares them),
  `$98`-`$9F` planes, `$A0`-`$A3` clouds, `$A4`-`$A7` cars, `$A8`-`$AF`
  scenery, `$B0`-`$B8` the walker, `$B9` the dropping, `$BA`-`$BD` the
  cat, `$BF`-`$C4` the title's letters, `$C5` the balloon, `$C6`-`$C8` a
  bird, `$CE`-`$D4` the splat, `$D5` the carried twig, `$D6`-`$DB` a
  falling bird, `$DD`-`$E6` the car crashes, `$E7`-`$EC` the cat's 50
  points, `$F3`-`$F5` the car's 20 points, `$F6` gravestone, `$F7` sun,
  `$F8` moon. No instruction or table sets `$BE` (a cat pose), `$C9`-`$CA`
  (a snail), `$CB`-`$CD` (a handcart, whose handles meet the hands of the
  man in `$CC`-`$CD`), `$DC` (two dots), `$ED`-`$F2` (a coin turning into a
  100 points sign), `$F9` (empty) or `$FF` (stripes): 15 frames (the frames every store to a frame variable can give, listed
  from the code; `$C925`'s dead `LDA #$ED` is the only mention of `$ED`).
- Collisions are worked out from coordinates; the sprite collision
  registers `$D01E`-`$D01F` are never read.

## Mechanics

- Lives: the panel's LIVES digit (`$0415`) starts at 2
  (`lives_to_two`); a death with it at `0` ends the game (`lose_a_life`,
  `$CD63`), so a game has three lives. An extra life comes each time the
  score's ten-thousands digit changes (`add_ten_points`, `give_extra_life`).
- Points: a car hit 20 (`score_car_hit`), the cat 50 (`dropping_hits_cat`),
  the rival pigeon 10 (`dropping_hits_rival`), a bird knocked down 10 when
  it lands (`bird_points`), a twig in the nest 200 (`score_twig`) and a
  finished nest 1,000 (`score_level`). The last two never happen in this
  release.
- Deaths (`collision_pass`, `collide_rest`, `start_dying`): a plane, a
  balloon, the walker, the cat, a car (with the pigeon at line `$BA` or
  lower), or the time bar running out. The rival pigeon and the birds do
  not kill: a bird the pigeon flies into falls (`pigeon_hits_birds`).
- The rival pigeon knocks a carried twig away: `dropping_hits_rival`
  tests the dropping sprite, which shows the carried twig (`$D5`) while
  the pigeon holds one, so the hit scores 10 and `carry_twig` puts the
  twig back where it lay. Only with the main loop's call repaired.
- What comes with each level, by `set_*` routines from `$5976`: the cat
  from level 2, the walker from level 5, birds in more bands as the level
  rises, planes or balloons in the sky pairs, the scenery shapes, and the
  cars' and the rival pigeon's speeds (the rival's top speed is the level,
  at most 8, `set_rival_speed`). On level 0 its top speed is 0, so it
  never flies sideways. *Live*: over a level-0 game its X stayed at 235.
- Levels 7 and 8 set the second sky pair and leave the first as the last
  level set it. *Live*: after the attract demo, which ends on level 9,
  level 7 has a plane flying left in the first pair; after a game ended
  on level 0 and key 7 on the title, it has clouds.
- The balloon steers toward the pigeon's column (X `$AC`) and its line
  (`balloon_chase`); the plane in the second pair steers toward the
  pigeon's line every third call (`steer_plane`).

## Data tables

- `landscape_map` (`$4000`): 404 columns of 14 characters, top first. The
  nest is at column 13, row 5 (left half, `$40BB`) and column 14, row 5
  (right half, `$40C9`), with the nest spot `$45` below the left half.
- `level_keys` (`$64CB`): ten pairs of a keyboard row mask and the column
  value for keys 1 to 9; the tenth pair, `$20 $20`, matches no key.
- `cat_leap` (`$1F3F`), `walker_path` (`$1FAE`): step tables of X and Y
  moves (and frames, for the walker).
- `drops_table` (`$CF08`): the ten drops of the GAME OVER screen.
- `bottom_rows` (`$3E80`): the five rows below the map.

## Sound

- Tunes (`play_tune_step`, `$CC67`): three voices, each note three bytes
  (high frequency, low frequency, steps). The title plays the melody
  (`$8900`) on voices 1 and 2 at once, a pulse wave and a sawtooth, and
  the bass (`$8CBD`) on voice 3; it stops when voice 1 reaches `$8CBA`.
  The death tune (`$8500`, `$87A6`, `$8809`) plays 8 notes of voice 3 for a
  lost life and 33 at GAME OVER.
- `ingame_tune` (`$CF29`) would play the same melody on voice 3 and the
  bass on voice 2, a step every third pass; it never runs in this release.
- Effects: the dropping's whistle and splat on voice 1 (`play_effects`),
  the twig and nest sounds on voice 2 (`twig_sounds`), the car crashes and
  the cat's tumble on voice 3 (`crash_cars`, `update_hit_things`), the
  falling bird on voice 3 (`bird_fall_tone`), the pigeon's fall and the
  dying noise on voice 1 (`fall_tone`, `dying_noise`).
- No voice's sustain and release register is ever written, so every note
  dies away after its attack and decay.
- The falling bird's pitch is read from `$0064` plus its frame number
  (`bird_fall_tone`, `$5DDE`), which lands in the stack page
  (`$012C`, `$013B`-`$013F`). Those bytes are the machine's power-on
  pattern there (`$FF` four times, `$00` four times, in VICE), so the
  bird's sound depends on what was in that RAM. Every game leaves bytes on
  the stack (the title's `JSR` into the game never returns), so the stack
  pointer falls by about 6 a game and the game's own return addresses
  reach those bytes. *Live* on the kit machine, with a bot that crashes
  into the road each game: `$013B`-`$013F` read `FF FF FF 00 00` up to
  game 38, `00 2F 04 00 22` at game 39, `C9 05 C0 5E 60` at game 40 and
  `CE 05 C0 5E 60` from game 41; `$012C` changes at game 44.
- The cat's tumble writes its frame number to `$D415`, the filter's
  cutoff (`update_hit_things`, `$5D4B`), and no voice goes through the
  filter (`$D417` is never written): the tumble plays at whatever pitch
  voice 3 last had.
- The tunes on the How it works tab are the game's own players run on the
  kit's 6502: `test_music.js` checks that each tune writes the same values
  to the same SID registers in the same order as the game on the kit
  machine, and that the title tune and both death marches last as long,
  to 2 %.

## Register census

From `python3 kit/cpu/census.py`: 367 instructions name 59 registers.

| Register | What the game does with it | Routines |
|---|---|---|
| `$01` | banks BASIC out for play and back in | `bank_out_basic`, `restart_level`, `game_over_end`, `restore_to_title` |
| `$D000`-`$D00F`, `$D010` | sprite places, reloaded in every band | `irq_play` and its bands, title and game over code |
| `$D011`, `$D01A`, `$DC0E` | screen on, raster interrupt on, the CIA timer's interrupt off | `start_play_interrupt` |
| `$D012`, `$D019` | the raster line of the next band, acknowledged each band | the three interrupts |
| `$D015` | sprites on and off | title and game over code |
| `$D016` | fine scroll and multicolour, per band | `set_fine_scroll`, `irq_play` |
| `$D017`, `$D01D` | band 2's scenery at double size | `irq_play`, `irq_band2` |
| `$D018` | screen `$0400`, characters `$0800` | `reset_scene` |
| `$D01B` | sprites behind the scenery | `irq_play` |
| `$D01C` | multicolour sprites | `reset_scene` |
| `$D020`, `$D021`-`$D023` | border and background colours, per band | interrupts, `reset_scene`, `game_over_screen` |
| `$D025`-`$D02E` | sprite colours | interrupts |
| `$D400`-`$D413` | the voices: frequency, control, attack and decay; pulse width high only for voices 1 and 3 | tune players and effects |
| `$D415` | written once, by the cat's tumble, to no effect | `update_hit_things` |
| `$D418` | the volume, once | `reset_scene` |
| `$DC00`, `$DC01` | joystick 2 and the keyboard matrix | `read_controls`, `pause_check`, `choose_level`, title code |

Never named: the sprite collision registers `$D01E`-`$D01F`, every
voice's sustain and release, pulse width low, the filter's other
registers, CIA 1's timers and CIA 2 (so the VIC stays in bank 0).

## Strings

From `python3 kit/cpu/strings.py`, with the screen-code tables read
whole: `SCORE`, `LIVES`, `HI-SCORE` (`panel_text`), `TIME` (`time_text`),
`PRESS SPACE TO START` (`press_space_text`), `GAME OVER`
(`game_over_text`), the credits line (`credits_text`: POTTY PIGEON,
WRITTEN BY A.CROWTHER, IDEA BY LISA MATHER AND TONY CROWTHER, DEATH TUNE
BY BEN DAGLISH, GRAPHICS BY A.CROWTHER), the disk command `N:DEMO DISK,64`
(`demo_disk_text`), and, in the map, the shop signs JUST MICRO, SALE and
Wizard dev. drawn in tiles (`map_cols_146`, `map_cols_219`).

## The listing's error rate

Sample `sample-41215` (seed 41215): 60 of the listing's 489 comments,
drawn at random and marked by a checker on claude-opus-5-5 that wrote
none of them. 9 were wrong in a detail and none in their main claim;
one was unverifiable. The wrong details: the twig on the ground is two
characters, not one; the rival pigeon numbers two of its turns the other
way round from the player's; the map's wrap going right was misread
(column 403 is followed by column 2, not column 1), and its readers
left out the nest routines; the bird heights table is the pigeon's
collision test, not the dropping's, and one of its heights is 6 lines
below the bird it tests; a routine was said to end with a jump where it
ends with a return; the right car's crash frames were given as the left
car's; the title letters' spacing was 4 lines where it is 8; the screen
shift moves 721 bytes from row 5 column 38, not 723 from column 39; and
a leftover was described as a plain pattern that has a `$20` in it. All 9
were corrected, with 12 other comments that said the same things (the
rival's two turn labels, the other scroll routine, the death tune's
end, the fills once called a power-on pattern). The rate is 15 % (95 %
interval 8.1 % to 26.1 %), over the mark of 2 in 60, so an audit of
every comment is recommended.

## Live tests

- Twig pickup, as released, with the main loop's call repaired, and on
  the crack of the Gremlin release unchanged (`orientation.md`, "The Cosmi
  changes").
- Keys held in play on the kit machine (Controls).
- The time bar full again after a life lost, on the kit machine.
- Pause and resume keys, one per row, and `=` which does not pause.
- RESTORE in play goes back to the title.
- Keys 1 to 9 on the title start at levels 1 to 9 (key 5 tried, level 5).
- Main-loop rate and the alternating jobs, counted with non-stopping
  checkpoints over 500 and 1,200 frames (Timing).

## From other sources

- The walker is the ferret: Gremlin's advert in Personal Computer Games,
  September 1984, lists a "pigeon eating cat and starving ferret", and the
  magazine's review (August 1984) names "weasels".

## Open questions

- What `$C9`-`$CD` and `$ED`-`$F2` were drawn for; no code shows them.

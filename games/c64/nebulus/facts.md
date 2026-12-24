# Nebulus — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The PAL disk of 1987. The first instruction, at `$8000`, loads 1; the
operand (`machine_switch`) is read ten times as a flag. With 0 the program
would write `$FF00`, the C128's memory configuration register, in place of
`$01`, and left SHIFT would jump to `$FF3D` (`leave_game`). In this release
it is 1 and nothing writes it.

## Memory layout

| Thing | Where |
|---|---|
| Variables | zero page, `$1700-$170B`, and beside the routines that use them |
| Tower map, 16 columns of 256 rows, one page a column | `$0200-$11FF` (`tower_unpack`) |
| Mirror tables, shape addresses | `$1200-$15FF`, built at run time |
| Robot sets | `$1800-$1FFF` |
| Packed towers: filled-cell bits, then the lists of cells | `$2000-$2EBF`, `$3000-$3558` |
| Title music: player, then three parts | `$3900-$3A35`, `$3A36-$3F5D` |
| Pogo's shapes, facing right | `$4000-$527F` |
| Left-facing copies, or the submarine and the fish | `$5280-$64FF` |
| Snowball, lift plate, panel font, balls, cross | `$6500-$6FFF` |
| The two playfield screens | `$7000`, `$7400` |
| Playfield characters: built for a tower, copied for the sea | `$7800-$7FFF` |
| Program | `$8000-$C6C0` |
| Position, door and occlusion tables | `$C800-$CDFF` |
| Brick strings | `$CE00-$CEFF` |
| A page of the author's source text | `$CF00-$CFFF` |
| Underwater characters, under the I/O area | `$D000-$D7FF` |
| Submarine, fish, little towers, logo | `$E000-$EFFF` |
| Sound driver, pitches, effect records | `$F000-$FD3F` |

## Timing

- On a tower one pass of `tower_step` takes two frames, 25 a second. *Live*:
  30 passes on tower one and 20 each on towers five and eight all took two.
- The underwater run and the submarine scenes take one frame a step, 50 a
  second.
- `clock_tick` runs once a frame from `irq_colours`; five make a tenth of a
  second.

## Controls

- Both joystick ports are read together (`read_stick`).
- F1 one player, F3 two, F5 sound on, F7 sound off, on the title.
- P pauses, fire resumes, RUN/STOP gives up (`special_keys`). P is only
  looked at while `clock_ticks` is 0 and is ignored underwater.
- The cheat: left arrow, J and up arrow keys held together set `cheat`. Then no
  life is lost and 1 to 8 start that tower. The space bar ends it. *Live*.
- Pausing with the cheat on leaves the clock stopped after fire, and it
  stays stopped when the space bar has ended the cheat. *Live*.

## Graphics

- `charset_build` makes character n a picture of n: its four pixel pairs,
  seven lines deep, under a black line of mortar. Pairs 00 and 11 are
  exchanged (`pairs_swap`), so code 0 is an empty cell. The codes `$27` and
  `$D7-$DE` are replaced by a star and the sea's edge.
- A row of the brick cylinder is 16 character codes from `brick_rows`, 16
  strings for 16 quarter-cell turns, half a brick on for the odd rows
  (`bricks_draw`).
- `tower_draw` draws the 16 columns from the back to the front, with the
  brick cylinder after the eighth. A thing's place comes from
  `ledge_positions`, `post_positions` or `door_positions` by its angle, in
  quarters of a cell, and each kind has four drawings, one a quarter.
- 128 angles make a turn. Pogo stands at the middle of the screen; the
  tower turns by `$24` less his angle.
- `depth_sort` sorts the four monsters by six comparisons that index
  `sort_orders`.
- `monster_mask` cuts ledges, posts and blocks in front of a monster out of a copy
  of its shape.
- The large font from the letter F on (with the digits 1 to 9 and the marks) and a robot set share `$6A00-$6BFF`
  (`robot_set_swap`).

## Mechanics

- A unit of height is 2 pixels and a map row is 4 units. Pogo walks one
  angle a pass, 128 to the turn. *Live*.
- A jump takes 12 passes: 12 angles along, 9 units up and 9 down
  (`jump_arc`). *Live*. Blocked at the first step it becomes a hop of 7
  passes and 5 units (`hop_arc`).
- Falling: 1, 2, 3 then 4 units a pass (`fall_step`).
- A door carries Pogo 64 angles, half round, in 32 passes (`door_step`).
  *Live*: from 20 to 84.
- Slippery ledges (`$B1`) carry him one angle a pass towards higher angles, to his right.
  Only with the stick centred (`slide_check`). *Live*: from 37 to 48 in 12 passes
  centred, and walking left from 37 as on any ledge. The code also knows `$A1`,
  the other way; no tower has one. Slippery cells: 7 on tower one, 5 on four,
  10 on the rest together.
- A crumbling ledge (`$91`) goes in the pass Pogo's middle is over it.
  *Live*. Ordinary, slippery and crumbling ledges are drawn the same: the
  drawing looks at the low four bits only.
- A used lift goes back down after 125 passes, five seconds
  (`lifts_return`).
- The snowball flies 12 passes, 2 angles each, 24 in all, and rises 4 units.
  *Live*.
- A hit starts a tumble of 20 passes, 15 for the cross (`monster_hits`,
  `tumble_length`). `tumble_arc` ends 32 units down, or 12, through any ledge.
  *Live*, both. Then 4 units a pass until nothing solid is in the way, then a
  fall (`tumble_step`). Inside the tower Pogo cannot be hit: steps 10 to 30 of
  `door_step`.
- The cross comes 125 passes after the map scan has nothing left to place in
  view (`cross_spawn`). The count goes on in every pass with a free monster slot
  and the next monster above the view, and only a cross that has flown resets it. *Live*: pass 142 when standing still on tower one.
- Points: 10 for each new unit of height, 50 a flashing block (2 extras),
  100 a ball or the cross (5 extras), fish 25, 50, 75 or 100 by their vertical
  speed.
- At the top: 10 points for each second left, each technique point and each
  extras point (`count_bonus`).
- Technique: 100 after each underwater run, 2 off for each hit; 0 on the
  first tower.
- Extras reaching 600 go back to 500 (`extras_add`). *Live*: 598 and a
  flashing block gave 500.
- Extras are not cleared by a new game (`scores_reset`). *Live*: 7 left in a
  game given up were there in the next.
- A life for each multiple of 5,000, up to eight (`score_add`). For player
  two the life is added to the wrong byte, the ten thousands of player one's score.
  *Live*: player two going from 4,990 to 5,070 kept three lives and player
  one went from 4,990 to 14,990.
- The underwater run ends when the second strip has moved 1,824 pixels, 912
  frames; the scenery stops, and the submarine runs right, dives and ends the run.

## Data tables

`tower_unpack`: two bytes a row, one bit a column, and the next byte of the
list for each set bit.

| Cell | Meaning |
|---|---|
| `$81` | ledge |
| `$91` | crumbling ledge |
| `$A1`, `$B1` | slippery ledge, to lower or higher angles |
| `$80` | post |
| `$82` | flashing block |
| `$83`, `$C3` | door, top door |
| `$85` | lift at the bottom of its shaft |
| `$08`, `$0C` | top of a shaft, stop on the way |
| `$10` | rolling ball |
| `$20`, `$30` | bouncing ball, moving or on the spot |
| `$40`, `$50` | robot up and down, speed 1 or 2 |
| `$60`, `$70` | robot going round, speed 1 or 2 |

| Tower | Rows | Seconds |
|---|---|---|
| Tower of Eyes | 47 | 100 |
| Realm of Robots | 71 | 120 |
| Trap of Tricks | 49 | 140 |
| Slippery Slide | 66 | 160 |
| Broken Path | 96 | 180 |
| Swimmers Delight | 64 | 200 |
| Nasty One | 80 | 220 |
| Edge of Doom | 96 | 240 |

## Hardware registers

| Register | Use | Where |
|---|---|---|
| `$D000-$D010` | sprite positions | `pogo_show`, `object_show`, `submarine_draw`, `fish_draw`, `irq_deep_7` |
| `$D011`, `$D012`, `$D019`, `$D01A` | raster interrupts, fine scroll | the interrupt chain |
| `$D016` | horizontal scroll of each underwater band | `irq_view`, `irq_deep_1` to `irq_deep_7` |
| `$D018` | panel or playfield characters, screen shown | `irq_panel`, `irq_message`, `irq_view` |
| `$D021-$D023` | playfield colours, sea colours | `irq_panel`, `irq_colours`, `irq_sea_split`, `irq_deep_4` |
| `$D400-$D418` | the three voices, volume | `sound_play`, `silence` |
| `$DC00`, `$DC01` | joysticks and keyboard | `read_stick`, `key_down` |
| `$DD00` | video bank `$4000-$7FFF` | `irq_init` |

The collision registers `$D01E` and `$D01F` are never read: every hit is
worked out from angles and heights.

## Sound

- One driver (`sound_play`) for music and effects, 32-byte records at
  `$F800`. The title music (`music_play`) plays notes by starting effects at a
  pitch: `$21`, `$25` and `$26` the lead, `$22` the bass, `$23` and `$24`
  drums.
- The tune is 3,072 frames, 61.3 seconds, and repeats; the drums repeat
  every 96 frames.
- Random modulation reads the driver's own instructions as noise
  (`sweep_random`).
- `clock_tick` at zero loads `$FF` into A and stores X (`STX $66`). The
  clock is already at zero, so play shows no effect.
- No instruction starts sounds 0, `$0E`, `$14` and `$29`. 0 and `$0E` hold no
  sound. `$14` is one note of 64 frames with the slowest attack, `$29` a
  jumping pitch of 40 frames.

## Left in the program

- `source_text_left`: 256 bytes of assembler source.
- `run_stage` 3, a wreck of the submarine, is tested in three places and set
  in none.
- `time_cap`, `print_at`, `random_table_build`, `random_below` and
  `unused_door_exit` have no caller.
- Shapes `$68-$6F` underwater (eight pictures of bubbles) are named by no
  table or instruction.

## The listing's error rate

Sample, seed 52711: 60 of the 1,151 comments, checked by a second agent on
`claude-opus-5-6`. Eight had a wrong or incomplete detail, 13 % (95 %
interval 7 % to 24 %): the voice the driver takes when all are busy was
reversed, the rows the solid test covers were a monster's, which modulations
count their legs, what else lies with the letters F to Z, when the underwater run ends,
and three about the underwater bands. All eight were corrected, with eight other comments that
said the same or needed the same detail. The checker may have missed errors.

## Live tests

Run on the emulator from the snapshots in `orientation.md`; each result is
beside its fact above.

- Frames for each pass of the tower loop, on three towers.
- Jump, walk, snowball, door, slippery and crumbling ledges, pass by pass.
- The score passing 5,000 as player one and as player two.
- The cheat, the pause with and without it, and the space bar.
- Extras at the 600 limit, and after giving up a game.
- The slippery ledge with the stick left, centred and right; the tumble of 20
  and of 15 passes, started by setting `pogo_state` to 7.
- The top door of tower one through the collapse and the underwater run to
  tower two, and the top door of tower eight to the congratulations and
  the high-score table.
- Every tower with the stick moving, at three heights.

## Ports and renderers

- `test_ports.js`: the jump (4,000 random maps), the score (30,000 sums), the
  maps (1,345 cells) and the tower's wall, against the game's routines.
- `test_sound.js`: the tune and 29 sounds, register by register.
- The tower renderer matched the emulator's screen memory and character set at
  a frame of play with 0 differing bytes.
- The ledge, hit and robot demonstrations run the game's own routines.

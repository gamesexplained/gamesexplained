# LED Storm — verified technical facts

Current truth for this game. Unless marked *live*, a fact comes from
reading the code in the snapshot named in `orientation.md`.

## Build

"VERSION 04 US GOLD 13:12:1988", in the program at `$8F02` (`show_version`), *live*.

## Memory layout

| Thing | Where |
|---|---|
| Zero page variables, the sound driver's from `$76` | `$0002`-`$00EC` |
| Start-up code; the moving background in play | `$0400`-`$04FF` |
| Sprite lists, actor tables, contact tables, logo, backgrounds, shape descriptions | `$0500`-`$13CD` |
| Program | `$13CE`-`$53AA`, `$6809`-`$72F8`, `$8ED0`-`$8F2A` |
| Road programs and strips | `$53AB`-`$6808` |
| Sound tables, 15 effects, 7 tunes | `$72F9`-`$8ECF` |
| What waits on each stage's road | `$8F2B`-`$9ADB` |
| Unpacked road: 512 strip numbers, 512 places | `$9C00`-`$9FFF` |
| Two character sets for the roads, 256 tiles of 4 by 4 characters | `$A000`-`$BFFF` |
| Letters and map characters, screen, working character set | `$C000`-`$CFFF` |
| 192 sprite shapes `$40`-`$FF` | `$D000`-`$FFFF` |

## Conventions of the code

- `print_text` `$49A0` prints the bytes that follow the call and returns behind them. Bytes `$80`-`$87` are commands, `$F0`-`$FF` colours.
- Many variables are operands: `player_state` `$203D`, `rival_state` `$321F`, `fuel_interval` `$1DE2`, `background_off` `$452D`.
- A `BIT` with a three-byte operand hides a two-byte instruction (`$20FE`, `$35D0`, `$3808`, `$4909`).
- Ten actor slots, `$066E`-`$06D9`, nine tables of ten bytes at a distance of 12. Slot 0 is the player, slot 1 the rival.
- Horizontal positions are in steps of two pixels.

## Timing

`frame_tick` changes on every second frame, so `play_loop` runs 25 steps a
second on a PAL machine. The clock in the panel goes up by 4 hundredths a
step. The music runs once a frame, 50 times a second.

A stage takes 1,349 steps at full speed, 54 seconds, so from stage 5 on the tank and the three gifts do not last to the end without anything collected (`burn_fuel`, `run_schedule` and the scrolling run alone in the simulator at each speed; `test_rules.js`).

A unit of fuel lasts 33 steps on stage 1 and one step less on each stage
after it, 25 on stage 9. A full tank of 32 units lasts 42 seconds on stage
1 and 32 on stage 9.

## Controls

Joystick in port 2. Left and right together, *live*: the car turns left
and stays in lane until it meets a wall, as with left alone. Up and down
together, *live*: it speeds up as with up alone.

Fire with back, and neither left nor right, changes the vehicle. The
motorbike differs from the car in its pictures and in `show_speed`, which
adds 8 to the number shown. In the same 100 frames both cover the same
road, *live*.

## Graphics

The road is 80 characters wide and joins up at the sides. A stage is 512
rows of tiles, one strip of road on each. The six stages with a built
road, 1, 3, 4, 6, 8 and 9, have a pattern of 32 by 32 pixels under it,
which moves by half as much as the road. Up to twenty sprites share the
eight hardware sprites, sorted by height with a shell sort. The car's own
sprites keep theirs for the whole picture, and the rest take turns with what
is left (`next_sprites_irq`; `test_rides.js`).

Never shown: a ball of four sprites (picture `$46`), the same ball in
three smaller sizes and a splash (`$C9`-`$CC`), a pose of the motorbike
(`$6E`, `$6F`). No actor uses picture `$46`: no routine loads the number
and `points_pictures`, `car_pictures` and `desert_vehicle_shapes` do not
hold it.

## Mechanics

| Speed | Height of the car | Points a step |
|---|---|---|
| 1 | `$C0` | 1 |
| 2 | `$BC` | 4 |
| 3 | `$B8` | 6 |
| 4 | `$B4` | 8 |
| 5 | `$B0` | 10 |
| 6 | `$AC` | 14 |

Steering and frogs each lower the highest speed by one.

- Fuel: 32 units. Three gifts of 4 a stage, at rows `$9D80`, `$9D00` and `$9C80`; E capsule 3; E pod 2; six cans 18.
- `check_contact` reads `contact_while_driving`, or `contact_while_jumping` while `protection_steps` is not 0. For types `$34` (stone, stage 2), `$44`-`$49` (stingray craft, stage 3) and `$51` (mine dropper, stage 6) the first holds `$92`, a spin, and the second `$86`, destroyed. *Live*: each of the three, with protection and without.
- `land_car` reads `contact_while_jumping` too, so landing on the mine dropper destroys the car, *live*.
- A flag gate (`$19`, six on stage 1 and nine on stage 2) is one actor at the place of its left flag. `check_flag_passed` gives 5,000 points when the car is level with it or right of it, and the flag's place has no high byte. The car's own place never changes (`$56`, 148 pixels from the left edge), so a flag leaves the screen on the left, and gets a high byte, once the car is more than 172 pixels to the right of it. The right flag is 184 pixels from the left one, so a car to the right of both never scores (`test_rules.js`). On stage 2 the gates stand about 30 pixels to the right of the road's own edges, the right flag on the grass.
- The title tune opens with the riff of Deep Purple's Smoke on the Water, voices 1 and 2 a fifth apart: F♯ A B, F♯ A C B, F♯ A B in voice 1 (read from the driver's frequencies, frames 0 to 240).
- A crash costs time, and with it fuel. There are no lives: the game ends when `fuel_left` goes below 0.
- Clearing a stage with 8 units or more scores 10,000 and MAX says "NICE RUN!"; with less he says "THAT WAS CLOSE!".

### The ending

`finish_stage` goes to `show_ending` when `stage_number` is 8, whatever
happened on the way. `pick_ending_message` tests `rival_state` for `$0A`
alone, the state for the 16 to 47 steps after the rival has left the top
of the screen. *Live*: with the rival on the screen ahead of the player at
the end of stage 9 (state 4) the message is "YOU ARE A WINNER"; with `$0A`
it is "YOU HAVE LOST", and the second page with the car is left out.

### The hidden message

`show_version` reads three rows of the keyboard and wants S and E, F and T,
K and O in them. *Live*: all six show the message. So do four, S, E, F
and O or S, E, F and K, because a C64's keyboard without diodes reports
the missing corner of any three pressed keys as pressed; VICE models it.

## Data tables

| Stage | Name | Road program | Schedule | Tune |
|---|---|---|---|---|
| 1 | CAPITAL | `$5968` | `$8F2B` | 3 |
| 2 | NETWOOD FOREST | `$6542` | `$9099` | 2 |
| 3 | CORAL SEA | `$5A00` | `$919B` | 1 |
| 4 | BIG CAVE TUNNEL | `$5AB8` | `$92ED` | 3 |
| 5 | RUINS DESERT | `$65C2` | `$94C3` | 2 |
| 6 | MILLION VALLEY | `$5B74` | `$955D` | 1 |
| 7 | THUNDER ROAD | `$6642` | `$96F7` | 3 |
| 8 | MARINE SNOWY PIPE | `$5BF4` | `$9755` | 2 |
| 9 | SKY CITY 009 | `$5C64` | `$98FF` | 1 |

The map shows ten marks and names eight places: MILLION VALLEY is missing.
The mine dropper (type `$50`) and the convoy (type `$4B`) are in one
schedule entry each, on stages 6 and 4; the juggernaut (`$15`) comes on
stage 1 only.

## Sound

One driver, three voices, 20 commands (`command_low`). Tunes 1 to 3, the
driving tunes, use voices 2 and 3 and leave voice 1 to the 15 effects.
Effects 2, 7 and 8 are never heard. Sixteen of the 17 places that write
`effect_request` hold the other twelve numbers. The seventeenth, `$1D1E`, is
for the fuel given after each of the first three quarters. It loads 7 into X
and stores A, the low byte of the road's row: `$80` after the first and the
third quarter, which is silence, and 0 halfway, which is the jump. A phrase of eight notes
at `$89A9` is called by nothing. The pitch table is made for the NTSC
machine's clock, so a PAL machine plays about two thirds of a semitone
low.

## The hardware registers

| Registers | What the game does with them | Where |
|---|---|---|
| `$D000`-`$D010`, `$D027`-`$D02E` | sprite positions and colours, rewritten down the screen | `set_first_sprites`, `next_sprites_irq` |
| `$D011`, `$D016`, `$D018` | scroll and character set for the panel and the road | `play_frame_irq`, `panel_end_nmi`, `show_road_nmi` |
| `$D012`, `$D019`, `$D01A` | raster interrupts | `bottom_irq` and its successors |
| `$D01B` | the CHECK POINT banner in front of the road | `stage_end_animation` |
| `$D021`-`$D023` | road colours; the bars and the logo on the title | `show_road_nmi`, `bar_irq`, `logo_irq` |
| `$D400`-`$D418` | the sound driver | `play_music` |
| `$DC00`, `$DC01` | joystick port 2 and the keys | `drive_player`, `read_play_keys`, `show_version` |
| `$DD00`, `$DD04`-`$DD0D` | video bank; the timer interrupt for the splits | `start_game`, `play_frame_irq` |

The sprite collision registers `$D01E` and `$D01F` are never read: the game
compares positions and sizes (`find_contact`).

## The listing's error rate

A sample of 80 of the listing's 1,691 comments, drawn with seed 31122026 and
checked by a fresh agent on `claude-opus-5-6`, found 10 with a wrong detail
and none wrong in its main claim: 12.5 % (95 % interval 7 % to 22 %). It is
an estimate, and the checker may have missed some. All ten are corrected,
and so are the comments that shared their mistakes: the actor slots that a
dozen comments numbered from the wrong end, the convoy's lines, the letters
of the title and the two labels for colour bars. The rest of the listing has
not had an audit.

The port of the whole game found eight more comments wrong in a detail, all
corrected (`game.json`, `accuracy`).

## The Play tab

- `play.html` is the whole game: `port/src/` holds every routine the game
  runs, one function to a routine or to a part of one, on the game's own
  memory.
- `port/test/lockstep.js` runs the port beside the game's code from `$0400`.
  Twenty-three kinds of session (the title and its hidden keys, random play,
  the pause, games given up, each of the nine stages, every type of actor,
  falls, jumps and walls, both endings, the name entry) stay the same in all
  of RAM but the stack, in colour RAM and in the registers written to the
  VIC-II and the SID: with seed 1 for 3,600 to 9,000 frames each, with
  seeds 2 to 5 for 2,200 to 3,000.
- One thing the port cannot know: a car that has fallen off the bottom reads
  `$08`-`$0A` as its ground, where the interrupts put the processor's
  registers away. The test hands the port the game's values. The page has
  zeros there, and the car is out of sight.
- `port/test/routines.js` holds 101 routines, the handlers of all 83 actor
  types among them, to the game's on random states.
- These sessions run 7,576 of the game's 7,641 instructions. The rest are
  dead code or rare branches.
- The page against the kit's C64: play begins on the same frame, and over
  700 frames the steps of play are never one apart. Most pictures are the
  same in every pixel on stages 1, 5 and 9. On stages 3, 4, 6 and 8 they
  part company after a while, because `move_background` and the rival look at
  `frame_count`, and a step that ends near a frame's edge reads it one higher
  on one side than on the other.

## What the port showed

- An actor below the picture looks for the ground past the end of the
  table of screen rows (`find_ground`). The next bytes are the lines of the
  sprites' splits, so the ground is read from anywhere in memory, the chips
  included.
- The longest bar of colours on the title runs past its table and takes its
  last colours from the code of `set_colour_bars`, `$3B4D`-`$3B58`.
- `show_title` calls `dissolve_wait` where it means to write there, so the
  letters always dissolve in at one step a frame. `show_ending` does write
  there, a `BIT`, and nothing writes the call back, so after an ending the
  title's letters appear at once.
- The name of stage 9, SKY CITY 009, is printed from column 0. The other
  eight start at columns 11 to 16, which centres them (`stage_name_1` to
  `stage_name_9`).
- The name of a stage stays for 255 frames, about five seconds, unless fire
  is pressed: the wait of 100 goes into A, and `wait_fire_or_frames` counts X.

## Live tests

- Both endings, with `rival_state` 4, `$0A` and waiting, from the last row of stage 9.
- The version message with six, four and two keys.
- `+` on the title: `filter_base` went from `$B7` to `$BB` and the figure showed.
- Car and motorbike over the same 100 frames at full speed: same rows, 197 against 207 on the speedometer.
- Protection against a stingray craft, the mine dropper and a stone: spin without, destroyed with.
- A jump onto the mine dropper: destroyed.
- The sixth can: ENERGY flashes and the fuel goes from 4 to 20.
- The barrier's bug in ordinary play, in the kit's simulator with nothing but joystick input: on stage 2 the car takes the B capsule of the saucer at row `$9D90` and is destroyed by the stone at row `$9D63` with 38 steps of protection left (`test_rides.js`).
- The start of all nine stages, by setting `stage_number` at a stage's end.

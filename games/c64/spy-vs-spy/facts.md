# Spy vs Spy — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

First Star Software's North American disk, 1984: the image's directory is
`"spy vs spy" m4`, eight files (`orientation.md`). No version string is
stored. The program carries leftovers of its own making, which show how it
was built:

- **The assembler's symbol table.** `$BEC4`-`$BFEF` holds 28 entries of a
  symbol table, each a length byte (`$80` + length), the name and an
  address. They name the computer player's fighting and steering code:
  `ASWNGINT` `$A27B`, `AUTOSWNG` `$A29E`, `HOMECMBT` `$A2B6`, `UNHOMCMB`
  `$A30F` (moving away from the other spy) with `UNHOMIQ2` `$A323` and
  `UNHOMIQ1` `$A32A`, which are the IQ 2 and IQ 1 branches of that routine,
  and `MOVEHOME` `$A38D` (steering to the target). A second fragment at
  `$254D`-`$2561` (`ERASH` `$90C1`, `DGT0` `$90CB`, `DGT1`) has addresses
  from an earlier build. The routine at `$BFF0` overwrites the table's last
  entries: it was put into spare room at the end of the file later.
- **Stale code.** `$2DAC`-`$2DFF` is an old copy of `trail_step`
  (`$8AAC` onwards), saved with the file after the level tables.
- **A recording switch.** `$6603` (0 on the disk) is copied into the
  options screen's `lda #$00` at `$9FFF`, whose value becomes `demo_mode`
  `$CFF7`. At 1 every game would record both joysticks into the demo
  tables (`$67B0`), the way the attract demo's moves were presumably made.
- **A debug trace.** The computer player writes step numbers 2-$0E into
  `$D024` (`computer_player` `$9A67` and on), a colour register that
  multicolour bitmap mode does not show, and random numbers into two bitmap
  bytes of the white spy's monitor frame, `$4020` (`$A549`) and `$4030`
  (`$9CB1`). They are written when the computer turns at random, at a
  place it cannot get past: in five one-player games of 5,000 to 20,000
  frames on the kit's model neither byte changed.

## Memory layout

`$01` = `$35` in play (BASIC and KERNAL out, I/O in); video bank 1.

| Thing | Where |
|---|---|
| Zero page variables (per spy, X = 0 white, 1 black) | `$02`-`$FC` |
| Game variables | `$0200`-`$02C3` |
| Pre-shift tables (built) | `$0400`-`$05FF`, `$F200`-`$F5FF`, `$FC00`-`$FDFF` (`build_tables` `$8CAC`) |
| Room object maps, one per monitor (built) | `$0600`-`$07FF` |
| Tables, shapes, text, sound, level layouts (file `S6`) | `$0900`-`$2DFF` |
| Backdrop copies of the two room pictures (built) | `$2E00`-`$3FFF` |
| Play screen bitmap (file `S2`, rooms drawn into it) | `$4000`-`$5F3F` |
| Screen matrix (built by `draw_screen_colours` `$85F7`) | `$6000`-`$63E7` |
| Sprites `$90`-`$97` (built) | `$6400`-`$65FF` |
| Program (file `S4`) | `$6600`-`$AB75` |
| Spy shapes and tables (file `S4`) | `$AB76`-`$BFEF` |
| Late fix | `$BFF0`-`$BFF6` |
| Attract demo's recorded moves (file `S5`) | `$C000`-`$CFF4` |
| Demo counters | `$CFF5`-`$CFFF` |
| Room records, 41 bytes each (built per game) | `$E000`-`$E5C3` |
| Mirror, shape-facing, mask and line tables (built) | `$E800`-`$EEFF` |
| Trails, visited lists, route search, computer's task stack | `$EF00`-`$F1FF` |
| Airport picture, packed (file `S3`) | `$F700`-`$FBC3` |
| The 6510's vectors: NMI `$8FA5`, reset `$8F98`, IRQ `$8FA6` | `$FFFA`-`$FFFF` |

Code `$6600`-`$AB75` and `$BFF0`: 17,784 bytes; data 24,493 bytes tracked
(`coverage.py`, 100 % explained). The recorded code map (`codemap.json`)
found 16,555 bytes executed in play, every one inside a code block; what
did not run is untaken branches and start-up code that ran before the
record was cleared.

## Timing

- **NTSC only.** `wait_ntsc_sync` (`$8E38`) waits for eleven raster
  interrupts in a row with interrupts off, giving up after 1,536 polls of
  `$D019` (about 18,400 cycles). An NTSC frame (17,095 cycles) fits, a PAL
  frame (19,656) does not, so on PAL the routine restarts for ever. *Live*:
  a PAL boot hangs there; an NTSC boot plays. The game never reads the
  KERNAL's PAL flag `$02A6`.
- Two raster interrupts per frame, at lines `$32` and `$96`
  (`raster_lines` `$1C5C`); `irq_half` `$35` says which half is being
  drawn. *Live*: a recorded frame showed the background colour written at
  lines 51 and 151 (`frame.py capture`).
- **The clocks.** `tick_clock` (`$9362`) counts each spy's clock down
  once a frame, in BCD: `$8F` hundredths from 99 to 0, `$91` seconds,
  `$93` minutes (white; `$90`, `$92`, `$94` black). A clock second is
  100 frames, 1.67 s on a 60 Hz machine, so level 1's "7 minutes" last
  11 min 40 s of real time. *Live*: in 600 frames with no penalty a clock
  lost 6 seconds; `tick_clock` ran 1,200 times and the interrupt 1,200
  times.
- The main loop serves one spy per pass (`next_spy` `$674E`), alternating;
  *live*: 342 passes in 600 frames. A pass with nothing drawn waits about
  9,000 cycles (`end_of_turn` `$70FC`).
- Time penalties go into `$95,x` and are paid one second every ten frames
  with a beep (effect `$11`).

## Controls

- Joystick port 2 drives the white spy, port 1 the black (`read_controls`
  `$94A1`, into `$0285`/`$0286`). Control byte: bits 0-3 up, down, left,
  right (0 = pressed), bit 4 fire.
- F5 restarts at the options screen; RUN/STOP pauses, stopping both clocks,
  until it is pressed again; S toggles the music (`music_off` `$0263`).
  *Live*: S flipped `$0263` 0 → 1 → 0; RUN/STOP set `$025D`/`$025E` to 0
  and back to 1.
- Fire pressed twice with nothing in reach opens the trapulator (`$81,x`
  counts the presses, `$68E7`); the stick moves its arrow, fire chooses.
- In a shared room, fire with a change of stick direction swings the club
  (`spy_move` `$6BEA`, `club_in_reach` `$6CF1`).
- Options screen: up and down choose the line, left and right change the
  value, fire starts (`options_loop` `$A00B`).
- `read_controls` runs on every raster interrupt, twice a frame, and is the
  only code that touches CIA 1's ports; the game never sets their direction
  registers. It ends each call with `$DC00` = `$7F`, keyboard row 7
  selected, and the next call reads port 1 (`$DC01`) before selecting
  another row, so row 7's first five keys read as the black spy's stick:
  1 up, ← down, CTRL left, 2 right, SPACE fire. SPACE therefore starts a
  game from the options screen (either stick, `$A01E`) and ends the attract
  demo. In a one-player game the black spy's moves come from the computer
  (`$6811`), so the keys do nothing there.
- Each key is tested by comparing its whole row with one value: F5 row 0
  with `$BF`, RUN/STOP row 7 with `$7F` (not in the demo), S row 1 with
  `$DF`, counted once per press through `$0284`. Another key held in the
  row, or anything held on the port-1 stick, which pulls down the same
  column lines, makes the key do nothing; the port-2 stick does not.
- These two are traced and run in the kit's 6502 simulator on the listing's
  bytes, with CIA 1 modelled (`test_controls.js`, which also holds the
  Controls tab's port); they were not tried in the emulator.

## Graphics

- Multicolour bitmap at `$4000`, screen matrix `$6000` (`setup_video`
  `$8548`). The bitmap file `S2` holds the monitors, trapulators and
  panels; the game draws the two room views (nine character rows of 200
  bytes each) into it.
- A room is drawn into a backdrop copy (`draw_room` `$8199`): the walls and
  floor unpacked from a run-length stream (`unpack_rows` `$8476`: a zero
  byte is followed by a count of zeros), then each door and piece of
  furniture as an object shape (`draw_shape` `$7C7E`, 52 shapes at
  `$09B3`-`$0AEA`). The backdrop is copied to the screen, and the spies are
  drawn over it.
- The spies are not sprites: they are drawn into the bitmap from 65 shape
  strips (`$AB76`, `$B9E8`/`$BA2A`) through 69 frame headers (`$B710`/
  `$B755`), shifted to any pixel by pre-shift tables and masked so the room
  shows through (`draw_strip_line` `$794C`). Shapes face one way and are
  mirrored in place when a spy turns (`mirror_shape` `$865B`); every new
  game turns them back (`new_game` `$6627`, `$BAF0`). Erasing a spy copies
  the backdrop back over its old box (`restore_box` `$7A03`).
- Perspective: a point across the room appears at column `$39` plus or
  minus a value that shrinks with depth (26 tables of 25 bytes,
  `$1E41`-`$20CA`).
- Sprites are used for the trapulator arrow (`place_arrow` `$9142`), the
  small object in a spy's hand (`place_spy_sprite` `$90A4`), and the
  aeroplane at the airport (`place_plane_sprites` `$91BC`, seven sprites).
- When the spies share a room, the monitor of the spy who arrived goes off:
  its picture is wiped in widening steps and its background turns red
  (`monitor_off` `$7D6A`).
- Text uses a five-line font one character cell wide (`$1A2E`), screen
  codes with two of the game's own: `"` draws a colon and `&` the letter F.
- **The frames in use.** A frame header (`$B710`/`$B755`) is four bytes,
  the width in pixels, the strip count, the top's offset from the spy's
  line and the facing its shapes must be in, then two bytes a strip: its
  rows less one, then its shape (shape 0 is a gap). The twelve walking
  lists (`$B6B0`/`$B6BC`, six frames each) are three pictures there and
  back, 1, 2, 3, 3, 2, 1; climbing uses the walking-away pictures. Frames
  47-60 are frames 33-46 mirrored. Frame 0 is a copy of frame 5 and is
  drawn once, on the white spy's first turn of a game, before it has a
  frame of its own; frames 63 and 64 are never drawn. *Live and traced*:
  `test_graphics.js` matches every frame, at seven places across, against
  `draw_spy_shape` on the kit's 6502, and a random game of 16,000 frames
  on the kit's machine drew frame 0 once and 63 and 64 never.
- **A walking step.** The next frame of a walk is drawn on each of the
  spy's turns; on the kit's model of a PAL machine the median step took
  55,852 cycles, about 56 ms, of which 5,113 were the interrupts'.
- **A trap going off** (`spy_action_start` `$69C2`, `spy_action_step`
  `$6A4E`): the spy is copied into the backdrop (`bake_spy` `$7ABA`), and
  after 13 of its turns each of eight steps draws a shape from
  `action_frames` (`$0973` + type × 8) with `draw_shape`, three turns
  apart; the gun on its string adds offsets (`$0983`, `$098B`). The
  bucket then runs nine steps of four turns (`$B582`, frames 5 or 17,
  61, 62), and every type ends in the angel (`spy_sinking` `$6959`): the
  action's count goes down each turn, and past zero it restarts at 1 and
  the spy rises a line; the frame is `$B560` plus the count's bit 0. A
  trap leaves the count at 1, the bucket at 3. *Live*: each type forced on
  the white spy drew its eight shapes on turns 13, 16, ... 34 and an angel
  matching that rule turn for turn (`test_graphics.js`).
- **The plane's take-off** (`plane_takeoff` `$885D`): 255 engine steps,
  then 160 steps of two pixels, climbing a line every fourth step past
  across `$4B`. Each step waits 18 units of `delay` once the step count
  `$04` is below 100, and (count − 100) / 2 + 18 before that, so the
  plane speeds up.

## Mechanics

- **The five items are dealt in order.** `build_embassy` goes through the rooms
  from 0 up and gives each empty piece of furniture the next item, by the
  level's chance, one to a room, and starts again when it runs out of rooms. So
  the briefcase is always in the lowest-numbered of the five rooms, then
  passport, money, key and plans. In 1,000 embassies a level built by the port,
  that held in all, and the briefcase was in room 0, where both spies start,
  in 83 % on level 1, 48 % on level 2, 28 % on level 3 and 15 to 18 % on the rest.
- Every door of level 8 (35) is the only way between its two rooms' sides, as are
  30 of level 7's 34; on level 4, 2 of 34.

### The embassy

- Eight levels (`option_max` `$16FF`), each a fixed layout of rooms with
  six door links each, left, right, back, front and the two openings
  between floors (`$29BC`-`$2DAB`, `$BCE1`-`$BEC3`): 6, 13, 20, 33, 35,
  36, 34 and 36 rooms (`level_rooms` `$BC91`). What is random each game
  (`build_embassy` `$7EF8`): the exit room, one of four per level
  (`exit_choices` `$BCC1`); each room's colour (`room_colours` `$BBF8`);
  where each door sits on its wall; the furniture, up to one piece per wall
  from that wall's types, with a remedy in some types (`furniture_contents`
  `$0900`); and where the five items go.
- The five items, briefcase, passport, money, key and plans, each go into a
  random empty piece of furniture, one item per room, with the level's
  chance (`item_chance` `$BCA9`: 8 in 32 on level 1, falling to 2). *Live*:
  at the start of a level 1 game the items were in rooms 0, 1, 3, 4 and 5,
  the exit in room 2.
- Remedies are placed by furniture type: the fire bucket in types 2 and 4
  (left wall), the wire cutters in 6 and 8 (right wall), the scissors in
  `$0B` and the umbrella in `$0E` (back wall). No item goes into a piece
  holding a remedy.
- Rooms are records of 41 bytes at `$E000` (`room_rec_lo`/`hi` `$BC18`/
  `$BC3C`); the layout is documented at `rec_furn_count` `$BBAB`.
- With "hide airport till end" set (the default, shown as Y), the exit door
  is a wall (`$FF`) until a briefcase holds all four items; then
  `check_full_briefcase` (`$7494`) writes the exit room's number into the
  door slot.

### Searching, traps and remedies

- A spy within reach of an object flashes its room white and hears effect 6
  (`search_target` `$70B7`, `flash_room` `$906C`). Fire searches it
  (`look_ahead` `$7111`, `search_furniture` `$7310`, `search_door`
  `$725A`).
- Trap objects: 4 bomb and 5 spring (hidden in furniture), 6 water bucket
  and 8 gun with string (set on a door), 7 the gun before its string is
  tied (`button_objects` `$14C2`; `tie_string` `$97F5`). The time bomb is no
  object: choosing it lights a 200-pass fuse in the spy's room
  (`trapulator` `$98E6`, `$0228`/`$022A`). The fuse counts down on its
  owner's passes; while it reads 1, a spy in its room is blown up (action
  type 0, as the bomb: `$68CC`), and the next pass takes it to 0 with no
  explosion (`spy_out_of_time_or_hit` `$687A`). *Live*, on the kit's model
  (PAL raster, the NTSC check skipped): set on the white spy's turn, it went
  off 198 of its turns later, in 10.4-11.1 million cycles (10.2-10.9 s at the
  NTSC clock; 52,500-56,100 cycles a turn, idle, walking or with the
  computer playing); set in a room neither spy was in, it never went off.
  *Live* in VICE v4.0.0, NTSC, from `work/play.vsf` with the computer's
  spy switched off (`$0288` = 0) and both sticks still: 12,052,400 cycles
  from lighting to `$68CC`, 11.8 s at 1,022,727 Hz, while both clocks
  lost 7 seconds (6:26 to 6:19, 6:53 to 6:46).
  While a fuse burns in a spy's room the bomb ticks, effects 18 and 19 in
  turn, when the fuse's low two bits are both set.
- A trap's remedy is the trap number less 4 for furniture (bomb → fire
  bucket 0, spring → wire cutters 1) and 2 or 3 for doors (bucket →
  umbrella, gun → scissors).
- **Trap limit.** A spy is refused a trap once its count `$85,x` exceeds
  twice the level's rooms less one (`$9949`): 11 traps on level 1. The
  options screen shows twice the room count, 12 (`options_loop` `$A0DD`).
  *Live*: with the count poked to 10 the trapulator handed over the bomb;
  with 11 it refused. Time bombs are not counted, but are refused too once
  the count is past the limit.

### Floors

- Slots 4 and 5 are the openings between floors, paired by
  `rec_door_opposite` `$BBD4`. Slot 4 is the ladder and slot 5 the hole: in
  all 13 pairs of levels 3, 5, 6, 7 and 8, slot 4 is in a room whose map
  code has bit 7 clear and leads to one where it is set, and slot 5 leads
  back; `spy_climb_step` (`$6E51`) moves a spy on slot 4 up the screen
  (height below `$F2`) into the linked room with `$0226` = 1, and one on
  slot 5 down (height `$18` or more) with `$0226` = 0. `draw_room`
  (`$8199`) marks slot 4 as a block 2 across and 1 deep, slot 5 as 8 by 6.
  *Live* in VICE, NTSC, level 3, the computer's spy: it stepped onto slot 4
  in room 3 (floor 0, a ladder against the back wall), climbed to height
  −14 and came out in room 13 on floor 1 (`$6EA6`); then onto slot 5 in
  room 13 (a rug in the floor), sank to height 23 and came out at the top
  of the ladder in room 3 on floor 0 (`$6ED2`). The labels are
  `rec_link_up` (`$BBC0`, slot 4) and `rec_link_down` (`$BBC1`, slot 5).

### Scoring

`score_event` (`$8937`), causes and their tables (`$1D23`, `$1D2B`,
`$1D33`):

| Cause | Event | Points | Time |
|---|---|---|---|
| 0 | win a fight | +80 | |
| 1 | set a trap | +30 | −10 s |
| 2 | take the other spy's item | +60 | |
| 3 | use a remedy | +40 | −10 s |
| 4 | caught by a trap or the airport guard | −80 | −20 s |
| 5 | lose a fight | −20 | −10 s |
| 6 | look at the map | −70 | −15 s |
| 7 | take a club hit | | −3 s |

A sprung door trap is scored twice: `look_ahead` scores it as a trap
(`$71F6`, cause 4) and runs on into the code for a disarmed one
(`$7208`-`$721F`, cause 3), so the spy is down 40 points and 30 seconds,
against 80 and 20 for furniture (`search_furniture` `$7310`).
The points match the manual. *Live*: choosing the map took 70 off the
white spy's score (BCD `$80` → `$10`) and queued 15 seconds. The score is
four BCD digits (`$02BB`/`$02BD`), held at 9999 and shown as 0 below zero.
At the airport the winner gets 7 points per second left (`final_score`
`$89AE`), and the rank is the thousands digit: 0-999 A KNEE HIGH SPY up to
9000 and more GRAND MASTER SPY (`airport_scene` `$8722`, strings 20-29).
*Live*: the computer's spy escaped with 2045 and was ranked AVERAGE GUY SPY.

### Fights and deaths

- Ten club hits (`$020E,x`) knock a spy out (`spy_walk` `$6B3D`: causes 5
  and 0). A knocked-out or trapped spy lies stunned for `$90` passes
  (`$0246`), then gets up in room 0 (room 1 if the other spy is there)
  (`spy_state_checks` `$6822`).
- A spy whose clock runs out shows OUT OF TIME..ITS ALL OVER and plays no
  further (`spy_falling` `$6959`, `$0261`); the game ends when both have
  finished (`main_loop` `$66DC`).

### The computer player

`computer_player` (`$9A67`) plays the black spy in a one-player game by
writing a joystick byte. It keeps a stack of tasks, chooses goals from what
each spy holds and how many items the briefcase has (`cpu_choose_goal`
`$A847`: entry `$1B3E`[the black spy's holding] + `$1B41`[the white's] +
`$1B44`[items in the briefcase] of the 45-byte table `$1B49`, a holding
being 0 for nothing or any other object, 1 the briefcase, 2 an item:
`cpu_goal_own` weighs the computer's own holding and `cpu_goal_other` the
white spy's), and plans routes through the embassy with a breadth-first search
over the rooms (`route_search` `$A9EF`, `route_to_waypoints` `$AB03`). It
reads the item tables `$0210`/`$0215` and the trap bytes in the room
records directly: it knows where every item and trap is. The IQ setting
decides how far ahead it checks its route for traps (`cpu_check_route`
`$9D01`, IQ − 1 waypoints, skipped three times in four below IQ 3), how
often it thinks of fleeing a fight (`cpu_flee` `$A30F`) and how fast it
swings (`iq_swing_rate` `$1B1E`). One new plan in eight, while the
briefcase holds fewer than four items, is to look at the map
(`cpu_new_plan` `$A746`): it opens the trapulator, presses the sixth
button, waits 40 turns and closes it, at the usual 70 points and 15
seconds, and nothing reads the map. *Live*, on the kit's NTSC model: 18 of
145 plans in six one-player games of 20,000 frames, each followed by the
map. The attract demo does not use the computer player: both
demo spies replay recorded moves (`$C000`-`$CFF4`).

- **Hiding the briefcase.** Goal 3 of the table is a trip to the middle of
  its own room with the task's flag set (`cpu_goal_here` `$A90A`), and a
  task of that kind presses fire until its hands are empty, which puts an
  item into a piece of the room's furniture (`drop_object`). So with three
  items packed and the white spy holding the fourth, it hides the briefcase,
  and the next choice, with empty hands, is to chase. *Live* on the port, at
  every IQ, three seeds each: it hides the briefcase, beats a white spy who
  stands still, fetches it and escapes.
- **A trap in its way.** `cpu_check_route` gives three weights, added into
  `cpu_trap_choice`. The items' weight (0 or 9) changes nothing, because the
  table's two halves are the same. The way round: 0 when there is none, 3
  when `$02A1` less the waypoints left is under 8, else 6. The remedy: 0
  none, 1 when the search for it took fewer than 3 rounds, 2 further. Any
  short way round is taken (1); otherwise a near remedy is fetched (3), and
  otherwise it walks into the trap (2).
- **The subtraction** (`$9DDA`-`$9DE5`) is unsigned. `$02A1` is the detour's
  doors less one and the waypoints are the route's doors plus one, so a
  detour D doors long against a route of d gives D - d - 2: 0 for one two
  doors longer, which counts as short, and 254 or 255 for one just as long or
  one door longer, which count as the longest. Such a trap is then walked into when the remedy is
  far off. *Live*: staged on the port both ways (`test_stage.js`), and met
  twice in six games on level 4 at IQ 5.
- **Its own traps.** `cpu_maybe_trap` sets none below IQ 3: the look ahead
  for traps, skipped three times in four, leaves `$029B` set, which
  `cpu_maybe_trap` takes for a reason not to. In 1,200 one-player games on
  the port, 30 at each level and IQ with the white spy left standing (seeds
  1 to 30), it set none in the 480 at IQ 1 and 2. On level 8 at IQ 3 to 5 it
  set 16.3 a game and was caught by 8.0, and its clock ran out in 14 of the
  90. In twelve games looked at trap by trap it was caught 45 times, each by
  a door's trap it had seen and chosen to walk into. The middle times, in
  seconds, IQ 1 to 5: level 1 75, 66, 68, 63, 62; 2 90, 83, 89, 84, 82; 3
  92, 91, 103, 98, 96; 4 137, 134, 265, 271, 262; 5 183, 164, 210, 213,
  202; 6 97, 91, 122, 119, 118; 7 170, 160, 192, 222, 216; 8 243, 232, 712,
  738, 684. In lockstep with the game's own code for 25,000 frames of level
  8, at IQ 3 and at IQ 5 with the white spy moving at random, it set 11 traps
  and was caught 4 and 3 times.

### The attract demo

Left alone, the options screen gives way to a demo (`options_loop`
`$A00B`) at level 5, two spies, IQ 2, airport shown (`options_done`
`$A123`), with the random numbers seeded with a constant (`seed_random`
`$8DD6`) so the embassy matches the recording. Fire or F5 ends it. *Live*:
the demo started with level 4 (level 5), two players, IQ 2, hide flag 1.

### The airport

At the exit door with the full briefcase (`door_or_ladder` `$6F40`) the
spy escapes (`escape_to_airport` `$86BB`): both clocks stop, the winner's
monitor shows the airport picture (`$F700`), the spy walks to the plane by
itself and the plane takes off to a rising engine note on voice 1
(`plane_takeoff` `$885D`). *Live*: seen at the end of a level 1 game.

## Data tables

The tables are labelled and described in the listing; the main ones:
level layouts and map lists (`$BC61`-`$BCB9`), room record offsets
(`$BBAB`-`$BBF2`), furniture types (`$0914`, `$0936`), object shapes
(`$09B3`-`$0AB7`), spy frames (`$B710`), animation sequences (`$B602`),
scoring (`$1D23`), text (`$170D`), sound effects (`$20CB`), music
(`$23DA`-`$241A`).

## Sound

- **Effects** on voice 1 (`play_sfx` `$9226`): 19 eight-byte records
  (`$2127`), each the voice's seven registers and a timing byte, with a
  priority (`$20F3`): a lower-priority effect is dropped, an equal or
  higher one cuts off the one playing and starts on that spy's next
  interrupt. The timing byte's high nibble picks the gate time (`$2107`)
  and its low nibble a length (`$2117`) that counts only once the gate has
  dropped, both once a frame on the upper half's interrupt. No effect
  changes its pitch. Each one's triggers are on `music.html`; nothing
  starts effect 5 (every store to `$67`/`$68`, and the tables `$096D` and
  `$B579`, were searched).
- **Music** on voices 2 and 3 (`play_music` `$954E`), on the lower half's
  interrupt: three bytes per note (pitch and octave, length, instrument),
  16 instruments of eight bytes (`$240A`), slides and vibrato, the two tunes
  looping (`$245A`, `$24D2`). Credited to Nick Scarim.
- **An older note format.** `$24B1`-`$24D1`, between the two tunes and read
  by neither, ends in the bass's last six notes (G3 C4 A1 A2 E3 A3) at four
  bytes a note: pitch, `$11`, 0, 0. The first is at `$24B6` = `$245A` + 23 × 4,
  so they lie where the bass's 24th to 29th notes would if the whole of it
  had been stored that way from where it starts.
- The filter is never used (`$D417` = 0); the volume fades at take-off.

### Hardware register census

Every absolute access in the code (`work/scripts/census.py` over the code
blocks). The music driver reaches voices 2 and 3 through pointers
(`$2402`/`$2404`), so they do not appear by address.

| Register | Use | Routines |
|---|---|---|
| `$D000`-`$D010` | sprite positions | `reset_play_state`, `place_spy_sprite`, `place_arrow`, `place_plane_sprites` |
| `$D011` | bitmap mode on, raster bit 8, frame sync | `setup_video`, `setup_vectors` |
| `$D012` | raster line; read once to seed the random numbers | `setup_vectors`, `irq_handler`, `seed_random` |
| `$D015` | sprite enable | `reset_play_state`, `irq_handler`, `place_*` |
| `$D016` | multicolour; scroll bit 0 shakes the screen | `setup_video`, `shake_screen` |
| `$D017`, `$D01B`, `$D01C`, `$D01D` | no expansion, sprites in front, multicolour | `reset_play_state` |
| `$D018` | screen `$6000`, bitmap `$4000` | `setup_video` |
| `$D019`, `$D01A` | raster interrupt acknowledge and enable | `irq_handler`, `setup_vectors`, `wait_ntsc_sync` |
| `$D020` | border blue; bumped by the PAL hang loop | `setup_video`, `wait_ntsc_sync` |
| `$D021` | background per half, white flash | `irq_handler`, `flash_room` |
| `$D024` | the computer player's debug trace, invisible | `computer_player` and its helpers |
| `$D025`, `$D026`, `$D027`-`$D02B` | sprite colours | `reset_play_state`, `airport_scene`, `place_*` |
| `$D400`-`$D406` | voice 1: effects, the plane's engine | `play_sfx`, `plane_takeoff` |
| `$D415`-`$D418` | filter off, volume (fade) | `reset_play_state`, `silence`, `plane_takeoff` |
| `$D800`-`$DBFF` | colour RAM | `draw_screen_colours`, `options_screen` |
| `$DC00`, `$DC01` | joysticks and keyboard rows | `read_controls` |
| `$DC0E` | CIA 1 timer A stopped | `setup_vectors` |
| `$DD00`, `$DD02` | video bank 1 | `setup_video` |

Never touched: the sprite collision registers `$D01E`/`$D01F` (the game
works out who is where itself) and the CIA timers beyond stopping one.

## Live tests

Run on VICE v3.13.2 (NTSC), 9 October 2026, scripts in `work/scripts/`.

- PAL hang and NTSC boot (`orientation.md`).
- Clock rate: 600 frames from `start.vsf`, checkpoints on `irq_handler`,
  `tick_clock` and `next_spy` (1,200, 1,200, 342 hits); a clock lost 6
  seconds (`t1.py`).
- Item and exit placement read at the start of a game (`t1.py`).
- S and RUN/STOP (`t1.py`).
- Trap limit, count poked to 10 and 11, stop on the hand-over at `$995F`
  and a checkpoint on the refusal (`t4.py`).
- Map penalty (`t5.py`).
- Attract demo settings after the options timeout (`t6.py`).
- Airport and ranking seen in play (`reference/airport-ranking.png`).

## Listing error rate

Two independent samples of the listing's comments, each checked comment by
comment against the code by an agent that wrote none of them
(`60-verify`); the population each time was every commented record, 617.

- **First sample**, seed 20261009, 60 comments: 12 wrong (20 %; 95 %
  Wilson interval 12-32 %). The errors were details, not what routines do:
  ten minor (a wrong caller, a block's size, ten interrupts where the code
  waits for eleven), and two major: the weight tables `$1B26`/`$1B29`
  swapped, and `$5D`/`$5F` read as climbing states where they are the
  clip edges of a side door's frame. All
  twelve were rewritten, and the whole listing was then audited by a fresh
  agent, which rewrote 83 more comments before it stopped at a usage
  limit; its changes were spot-checked against the code.
- **Second sample**, seed 20261010, 60 comments, drawn after those
  corrections: 2 wrong (3.3 %; 95 % Wilson interval 0.9-11.4 %).
  `furniture_rec_lo` `$0914` said the high bytes at `$0925` are all `$09`
  (type 0's is `$00`), and `plane_takeoff` `$885D` said the engine rises
  for 60 of 160 steps where it is 61. Both were rewritten, with the same
  error in the `$0925` record and a wrong note size in `play_music`
  `$954E` (three bytes, not two) found alongside.

## The Play tab's port

`play.html` is the game written again in JavaScript on the game's own
memory (`port/src`), with none of the game's code on the page. It is an
NTSC game on an NTSC machine: the kit's C64 has an `ntsc` option for it
(`kit/c64/machine.js`).

- **In step with the game.** `port/test/lockstep.js` runs it beside the
  game's code on the kit's C64 from the first instruction (`$6600`). At
  every checkpoint, the top of each pass and both ends of every busy wait,
  all of RAM is the same but the stack page, the processor port and 22
  scratch bytes, with colour RAM and the registers written to the video
  chip and the SID. The sessions: the options and the whole demonstration
  to its airport and round again; games for one and for two on all eight
  levels, at every IQ; F5, RUN/STOP and S; a game left alone until it goes
  back to the options; and forced ones, with traps and remedies in hand,
  trapped rooms, ladders and holes, the guard, escapes by either spy, from
  a room of his own and from a shared one, the last minutes, scores and
  penalties at their ends, the trap limit, time bombs and long fights.
- **The scratch bytes** hold a pointer or a register while a routine runs.
  `port/test/scratch.js` watches the game and finds none of them read
  before it is written again, but by the sum of zero page behind the
  random seed (`$8DE4`), whose bytes the test gives the port.
- **Rare branches** are held one routine at a time on 1,500 random states
  each (`port/test/routines.js`), 21 routines.
- **What neither reaches:** 111 of the listing's 8,245 instructions. Most
  are code nothing runs on this disk: the recording switch's (`$67B0`),
  two routines nothing calls (`$98AF`, `$A73A`), the RESTORE and reset
  vectors, the hang on a PAL machine (`$8E60`), and action types 3 and 5,
  which no trap gives. The two uncalled routines and the reset are not
  ported.
- **The start.** The listing's memory is a moment of play. Ten shapes had
  been mirrored by then (13-16 and 47-52: the black spy's side view and
  most of his club's), found by comparing it with the disk's file `S4`;
  the table that records it, `$EA00`, is not in the listing. The tests and
  the page turn those ten back, restore 55 bytes play writes over, and
  clear what the start-up builds. `$6600`-`$BFFF`, `$C000`-`$CFFF` and
  `$0900`-`$2DFF` are then the disk's files `S4`, `S5` and `S6`, byte for
  byte, which `test_play.js` holds by their checksums in `media.json`.
- **The pace.** Each routine costs its cycles on the game
  (`port/scripts/time-routines.js`). Over the demonstration's first 1,063
  frames the page makes 623 passes and the C64 625.
  Over a whole demonstration and a game for two of 16,000 frames the two
  are never more than 2 in 100 apart after the first minute.
- **The picture.** Of 306 of the demonstration's frames, 145 have a page
  frame within eight of them the same in every pixel, and 302 one within
  200 of the 94,848: a clock's digit, or a spy's step, a frame apart.
- **A width read from the processor port.** The computer's spy can plan a
  trip to an item somebody is carrying (seen in a forced session, with the
  item handed over by poke). Its place, `$80` plus the spy, is then taken
  for a piece of furniture, whose type can come out as 0; that type's
  record is at `$0000`, so the furniture's width is the byte at `$0001`,
  the processor port, `$35`.

## Open questions

- The bytes `$1BBF`-`$1BCE`, `$1430`-`$148A` and `$FBC4`-`$FBFF` are read
  by nothing found.

## Checks behind the pages

The demonstrations on How it works, Discoveries, Controls, Levels, Graphics
and Music play on the port (`port/page/stage.js`, `scenes.js`, `show.js`),
started in a scene of the page's own: rooms laid out in the game's records,
spies put in them, and the sticks moved. `test_stage.js` plays every scene in
node and holds what the page says happens in it; `pages-browser.js` drives
the pages in Chromium. The stage's fast picture is the same as the site's
model of the video chip in every pixel of 96 frames.

- The recorder (`record_switch` at 1): the two spies' sticks moved at random
  for 40 seconds in each of four games and played back by the demonstration
  gave the same stick, place, room and hands on every one of 5,400 turns.
- The club's reach is `club_reach` by depth and swing: 12, 12, 10, 10, 9, 8, 8
  at the head and 9, 9, 7, 7, 6, 6, 6 for a jab, from the back wall forwards.

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### graphics.html

- The cassette's own bytes, recorded in VICE with the picture up and drawn as the video chip draws them, with the border as the loader painted it in that one frame.

### mechanics.html

- The site's model of the video chip, which the stage's picture is held to, drew a frame of a two-player game recorded in the emulator (NTSC) with 94,840 of its 94,848 pixels the same.
- The scoring: checked against both routines in a 6502 simulator over 600,000 random events and 3,000 escapes, including scores below zero and above 9,900.
- Measured in the emulator: in 600 frames the interrupt ran 600 × 2 times and a spy's clock lost 6 seconds.

### discoveries.html

- Tested in the emulator on level 1: with the trap count set to 10 the trapulator handed over a bomb; with 11 it refused.
- Seen in the emulator: on PAL the load ends in that loop; on NTSC the same image plays.
- The time bomb row: timed in VICE on NTSC, and on the kit's model of the C64 (`kit/c64/machine.js`) from the listing, as the fuse note under "Searching, traps and remedies" says.

### levels.html

- The goal table, ported from `cpu_choose_goal` (`$A847`): `test_goal.js` runs the game's routine in the kit's 6502 simulator for 13 objects in each spy's hand and 0-4 items in the briefcase, 845 states, and each jumps to the choice the page shows.
- The ladders and holes: the level tables' links and map codes, read on the page; the climb's direction from `spy_climb_step` (`$6E51`), and seen in VICE on level 3 ("Floors", above).
- The route search, ported from `route_search` (`$A9EF`): checked against the game's own routine in a 6502 simulator, with every level built by the game itself: all 6,667 pairs of start and goal give the same rounds and the same route.
- The maps and the level table are drawn from the listing's own bytes on the page.

### music.html

- The port of `play_music` (`$954E`) is held against the game's own driver in a 6502 simulator by `test_music.js`: 20,000 frames, with the music switched off and on again with S, every register write the same and in the same order.
- The port of `play_sfx` (`$9226`) is held against the game's own routine by `test_sfx.js`: every effect alone, and every pair with the second asked for by either spy 1, 3 or 30 frames into the first, 2,185 runs of 400 frames, every register write and the player's five variables the same each frame. The table's figures are drawn on the page from the same bytes.

### controls.html

- The port of `read_controls` (`$94A1`) is held against the game's own routine in the kit's 6502 simulator by `test_controls.js`: 46,141 combinations of sticks, keys, demo and held-S states, from the bytes of the listing, with CIA 1 modelled as the C64 wires it, give the same bytes. Each claim on the page (the five row-7 keys as the black stick, SPACE ending the demo, the keys blocked by another key in their row or by the port-1 stick) is a case in that test.
- Not tried on a real machine or in the emulator: the disk image was not available when the page was made.

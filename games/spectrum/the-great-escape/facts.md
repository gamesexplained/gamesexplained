# The Great Escape — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Ocean's original 48K tape with the Speedlock 2 loader (TOSEC
  `Great Escape, The (1986)(Ocean)[SpeedLock 2].tzx`, SHA-256
  `b3dfd9f2...23fd9a`). The game is three Speedlock blocks moved 768
  bytes down to `$5B00`-`$FAE0` by the last block's `LDDR` at `$FDE1`,
  and that block's own 802 bytes at `$FC60`-`$FF81`, which hold the
  input routines at `$FE00`-`$FEF3` (`orientation.md`).
- The loader hands over at `$F068` (`JP $F163`, `start`). The listing is
  built from that moment (`work/entry.sna`); `$F06B`-`$FE8F` holds the
  menu, the key choice, the theme tune and the input routines there,
  and the game window's buffer in play.
- An untagged standard-speed copy in the same TOSEC set differs from it
  only in counters, the tune's place and the stack (29 bytes,
  `orientation.md`).

## Memory layout

| Thing | Where |
|---|---|
| The 218 supertiles of the map, 16 tile numbers each | `$5B00`-`$68A0` |
| The hero's room (`$68A0`), door, and the game's small variables | `$68A0`-`$6B79` |
| The beds of rooms 3 and 5, the ten room shapes, the rooms' table and definitions | `$6B79`-`$7095` |
| The 54 objects rooms are built from | `$7095`-`$7612` |
| The 26 characters, 7 bytes each | `$7612`-`$76C8` |
| The 16 items, 7 bytes each | `$76C8`-`$7738` |
| The 46 routes and the 78 places they lead to | `$7738`-`$791A` |
| Items' routines by number | `$7B16` |
| The messages' table and texts | `$7DCD`-`$7EFE` |
| The menu's static tiles in the snapshot; the reversed-byte table in play | `$7F00`-`$81C6` |
| The eight slots of characters on screen, 32 bytes each | `$8000`-`$8100` |
| The sprite's mask buffer, then the plotters' variables | `$8100`-`$8218` |
| 111 tile masks for scenery in front of sprites | `$8218`-`$8590` |
| The map's three banks of tiles | `$8590`-`$9768` |
| The rooms' tiles | `$9768`-`$9D78` |
| The main loop | `$9D78`; each pass starts at `$9D7B` |
| Counters: game counter `$A12F`, bell `$A130`, controls gone `$A13B`, morale `$A13C`, clock `$A13D`, flag height `$A140`, night `$A146` | `$A12F`-`$A147` |
| The timetable, 15 entries of tick and routine | `$A173`-`$A1A0` |
| The escape's lines and the font (37 characters) | `$A5CE`-`$A7C6` |
| The map, 54 supertiles across, row 0 | `$BCB8` |
| The 24 animations | `$CDF2` |
| The sets of sprites, then the people's pictures and masks | `$CE22`-`$DB9E` |
| Items' homes | `$CD6A` |
| Items' colours, pictures and masks | `$DD69`-`$E0D7` |
| The nine lockable doors' locks | `$F05D`-`$F066` |
| The window's buffer in play | `$F290`-`$FE8F` |
| The menu's routines, the theme tune's two voices and periods | `$F068`-`$FAE0` |
| The input routines: keys, Protek, Kempston, Fuller, Sinclair | `$FE00`-`$FEF3` |

`$FAE0`-`$FDDF` is the last 768 bytes as loaded, left behind by the move
down, and no instruction names it.

## Timing

- The game runs with interrupts disabled (`IFF1` and `IFF2` clear,
  `IM 1`), so the ROM's interrupt never runs and the game paces itself by
  its own loop (`orientation.md`). Indoors each pass is slowed by a delay
  loop (`indoor_delay`, `$A095`), about 106,000 T-states.
- The game counter at `$A12F` goes up by one each pass (`wave_flag`,
  `$A035`). The clock at `$A13D` goes on every 64th pass
  (`timed_event`, `$A1A0`), from 0 to 139 and round: a day is 140 ticks.
  From tick 100 it is night.
- *Live*, 3,600 passes of the main loop in idle play from
  `work/play-wake.sna` on the kit's Spectrum: a pass took a median of
  3.83 frames (10 % under 3.16, 10 % over 7.45, 1 % over 10.03, the
  longest 20.17), 4.43 on average.
- *Live*, a game left alone from TIME TO WAKE UP: the five new days came
  at passes 8,447, 17,421, 26,395, 35,369 and 44,343, 8,974 passes
  apart; the morale ran out at pass 44,344, frame 210,815 (about 70
  minutes at 50 frames a second): 4.75 frames a pass, and a day of
  about 42,700 frames, 14 minutes.

## Controls

- The menu (`menu_screen`, `$F4B7`) offers `1 KEYBOARD`, `2 KEMPSTON`,
  `3 SINCLAIR`, `4 PROTEK`; `0` selects. Its table of input routines at
  `$F43D` holds `$FE00`, `$FE7E`, `$FECD`, `$FE47`; the chosen one is
  copied to `$F075`, where `read_controls` calls it.
- The keyboard routine (`$FE00`) reads the five keys the player chose,
  stored at `$F06B` as half-row and bit. Protek (`$FE47`) reads 5, 8, 7,
  6 and 0; Sinclair (`$FECD`) 6, 7, 9, 8 and 0; Kempston (`$FE7E`) port
  `$1F`.
- A Fuller routine at `$FEA3` reads port `$7F` (`LD BC,$007F`;
  `IN A,(C)`). Nothing refers to it and the menu never offers it.
- Fire with a direction (`$7AC9`): up picks up, down drops the first
  item, left uses the first item held and right the second.
- CAPS SHIFT and SPACE together (`check_break`, `$9DE5`) ask whether to
  start again; Y starts a new game (`reset_game`, `$B75A`).

## Graphics

- The screen is drawn once (`start`, `$F163`): a frame, the flagpole and
  the score panel from 79 static tiles (`$7F00`, placed by the runs at
  `$F076`). After that only the game window (23 cells by 16 rows at
  `$5847`), the flag, the bell, the score, the hands and the message line
  change.
- The window is built in a buffer at `$F290` (24 bytes a line) and
  copied to the screen 23 bytes a line for 128 lines by `blit_window`
  (`$EED3`), which pops the screen addresses from a table at `$EDD3`
  with the stack pointer.
- Outdoors the window shows 7 by 5 supertiles of the map (`$A7C9`), each
  4 by 4 tiles from one of three banks by its number (`plot_tile`).
  Indoors a room is built from its definition: a shape, boxes of
  furniture, pieces of scenery that hide sprites, and objects
  (`setup_room`, `expand_object`).
- People are drawn with masks (`plot_sprite_16`, `plot_sprite_24`,
  `$E102`); scenery in front hides them through 111 tile masks
  (`mask_sprite`, `$8218`). Mirroring uses the table of reversed bytes
  built at `$7F00` once the game starts.
- The window is white on black by day, bright blue outdoors and cyan
  indoors at night, red in the tunnels with the torch held, and blue
  with the room's tiles wiped without it (`$AB6B`).
- *Live*, the screen at TIME TO WAKE UP drawn by the kit's
  `Spectrum.screenPixels` from `work/play-wake.sna` against ZEsarUX's
  picture of that moment (`kit/spectrum/frame.py compare`, border 48):
  0 of 101,376 pixels differ.

## Mechanics

- **Timetable** (`$A173`): 0 new day (morale down 25, `$A1D3`), 8 wake
  up (`$A1E7`), 12 Red Cross parcel (`$A228`), 16 and 74 walk to roll
  call (`$A1F0`), 20 and 78 roll call (`$EF9A`), 21 breakfast (`$A1F9`),
  36 breakfast over (`$A202`), 46 exercise (`$A206`, which unlocks the
  two gates to the exercise yard, doors 0 and 1, by writing `$0100` to
  `$F05D`), 64 exercise over (`$A215`), 79 bed (`$A219`, `$8180` locks
  them), 98 guards back, 100 lights out (`$A1C3`), 130 guards out.
- **Morale** (`$A13C`, 0 to `$70`): a first pick-up +5 morale and +5
  points (`reward_small`, `$7B73`); putting on the uniform, opening the
  parcel, poisoning the food, using the shovel, a key at its door, the
  papers and a bribe taken +10 and +50 points (`reward_big`); each room
  entered +1 point (`$6917`). A new day −25, the searchlight −10
  (`$AEB3`), solitary −35 (`$CBEE`), an item found by a guard −5
  (`$CD3D`). Below 2 (`check_morale`, `$9DCF`) MORALE IS ZERO, `$A13B`
  set, and only `reset_game` clears it.
- **Escape** (`escaped`, `$A51C`): crossing the map's edge clears the
  screen for WELL DONE / YOU HAVE ESCAPED / FROM THE CAMP. The two items
  held are summed as bits (`$A5A3`): compass 1, papers 2, purse 4,
  uniform 8. A sum of 3 or 5 is the way home (the border and a new game,
  `$B75A`); 8 or more, shot as a spy; anything else, recaptured and sent
  to solitary (`$CB98`), with TOTALLY UNPREPARED for nothing useful,
  TOTALLY LOST without the compass, DUE TO LACK OF PAPERS for the
  compass alone. The papers at the main gate (`$EFCB`) need the
  uniform worn, and it is worn only while held (dropping it, `$7B8B`,
  restores the prisoner's sprite set), so beyond the gate the hero
  holds the papers and the uniform, a sum of 10. An escape scores
  nothing: `reset_game` clears the score.
- **Guards' sight** (`notice_hero`, `$CC37`): the hero in the uniform
  (sprite set `$CEA6` in `$8015`) fools all but the commandant; a guard
  following a decoy (flags 4) sees nothing. Indoors a guard sees the
  whole room. Outdoors he sees along a strip two squares wide (across
  equal to his or one more, in byte arithmetic) ahead of him: strictly
  ahead facing 0 or 1, ahead or level facing 2 or 3. Seen with the flag
  red, the alarm (bell 0, every guard near the ground chases); green,
  the guard comes to him.
- **Parcels** (`$A228`): at tick 12, if the parcel (item 12) is out of
  play, the first of the purse, the wire cutters, the bribe and the
  compass (`$A25F`) that is out of play goes into it and it is put in
  room 20 (`$A259`). Those four start out of play (room `$FF` in their
  records at `$76C8`) and have home `$3F` (`$CD6A`): found by a guard,
  they leave play. So the compass, which every way home needs, comes in
  the fourth parcel at the earliest, on the fourth morning; a bribe
  taken before then (`$B107`, its room set to `$3F`) is offered again
  first.
- **Random numbers** (`random`, `$CB85`): the low four bits of the next
  byte of `$9000`-`$90FF` (tile pictures), the pointer at `$C41A`
  stepping its low byte. Only `route_target` (`$C651`) uses them, for
  route `$FF`, which wanders among a group of eight places by the low
  three bits. Of the 256 bytes, the low three bits are 0 to 7 in 66, 1,
  13, 40, 44, 16, 37 and 39 of them.
- **The menu, once a load**: in play the window's buffer
  (`$F290`-`$FE8F`) lies over the menu, its tune, the key choice and the
  input routines at `$FE00`, `$FE47` and `$FE7E`; the chosen routine
  runs from its copy at `$F075`. `reset_game` (`$B75A`) starts a new game
  in the hut with the same controls.
- **Wake-up** (`wake_up`, `$A2C1`): writes object 9, an empty bed, to
  seven addresses read from the six-entry table at `$6B79`; the seventh
  is `$1A42` (the first two bytes of the room shapes at `$6B85`), in
  the ROM.

### Bugs reached in play

Each was reached from the joystick alone and seen on the game's own code
(`kit/spectrum/machine.js`), 31 December 2026.

- An item left in the cell (room 24): the commandant (route 36) sees it
  (`look_around`, `stray_item`), `alarm` sets him chasing the hero (flags
  1), and he stops at (46, 44) beside the table, the hero at (58, 42). His
  route's end (`$C84C`), which frees the hero, never comes, so `$A13A`
  stays set. All 27 captures with the green key left there ended so.
  Planted by hand, 15 of the 16 items do it; the parcel is passed over.
- BREAK and Y in the cell: `reset_people` leaves the commandant's record
  and route. At his route's end the hero is given route 37 (doors 24, 23
  and 10). With Y 404 passes after the capture the new game's hero goes
  from room 3 to 22, 21 and out by pass 142; with other timings he is
  often in solitary again by pass 800 to 950, the controls untouched.
- The blue wire: `$81BD` (the light on the hero) is never set to `$FF` at
  the start, and the first `hero_in_light` makes it `$1F`. If the hero has
  not been indoors since tick 100, `night_lights` takes him as caught and
  moves the light at `$AE76`, (0, 0) on the first day, towards him without
  the test that it is in range. `searchlight_plot` trims it rightly only
  within 16 columns left or 25 right of the window, else it colours cells
  of the frame. With `$81BD` set to `$FF` at the start of the same play,
  the frame stays yellow.

### Corner cases

Each was run in lockstep or read from the code, and none was shown in
play reached by input alone.

- A key used again at its door, already open, pays again (`use_key`,
  `$B4B8`): `nearest_door` masks off the locked bit and never tests it.
  Lockstep, scenario `red-key-door-22`: six uses, morale to 112.
- The lockpick at an open door spends 255 passes picking it.
- The uniform put on again pays again (`use_uniform`, `$B3F3`).
- Cutting the wire ends facing direction 0 (`$9ED3`, an AND).
- `searchlight_plot` (`$AED9`) tests the column, not the clipped flag:
  a clipped light whose row address lands in column 0 loses that row on
  the window's top line (lockstep from `day-05501` with random input).
- `bump` (`$B0A9`): a stove or the crate pushed facing direction 2 goes
  to the end of its slide at once.
- `queue_message` (`$7D15`) can queue the same message twice running,
  since not every caller sets C.
- `nearest_door` reads the zero byte at `$F066` as an eighth lock
  indoors, door 0, which no room lists, so it never matches.
- Map row 0 (`$BCB8`) lies at the end of the tile bank; the window would
  show it at map row 0 to 3. Whether the hero can get there was not
  tested.
- `$DD79`, `$E0D7`, `$E0FC`, `$F545` and `$FAE0`-`$FDDF` are bytes no
  instruction names.
- The hero can never stand in rooms 6, 26 and 27: no door in the table at
  `$78D6` leads to 26 or 27, and room 6's outside door is at place 0, 0,
  off the camp (`test_maps.js`).

## Data tables

- Messages: the table at `$7DCD` (17 entries) and three more at
  `$F026`-`$F05D` (HE TAKES THE BRIBE, AND ACTS AS DECOY, ANOTHER DAY
  DAWNS). Text is glyph numbers ending `$FF`: 0 to 9, A to N, P to Z,
  space, full stop. The font has no O; the messages use 0.
- Rooms (`$6BAD`), objects (`$7095`), characters (`$7612`), items
  (`$76C8`), routes (`$7738`), places (`$783A`), animations (`$CDF2`),
  sets of sprites (`$CE22` on) and items' pictures (`$DD7D`), each
  described at its address in the listing.

## Sound

- One beep routine (`$A11D`) makes every effect: B half-cycles of the
  speaker with a delay of C turns, each half-cycle 16C + 33 T-states.
  The bell (`ring_bell`, `$A09E`) uses B `$25`, C `$30`, on alternate
  calls; a pick-up `$30`,`$30` (`$7B84`); a drop `$30`,`$40` (`$7BA8`);
  someone appearing indoors `$20`,`$40` then `$20`,`$30` (`$C57C`); a
  door `$20`,`$30` (`$CB0C`).
- The theme tune (`$F4B7`) plays only on the menu: two voices of 640
  notes each (`$F546`, `$F7C7`), periods from a table of 76 at `$FA48`,
  both voices counted down in one loop of 24 × 255 turns that flips the
  speaker for either. Between notes the menu reads the keys and moves the
  flag: 219 T-states on odd counts, about 5,460 while the flag moves and
  5,358 when it is still.

## The listing's error rate

- Sample `sample-1986`: seed 1986, 60 of the 609 block comments, one
  stratum, checked by `claude-opus-5-5` briefed cold
  (`kit/skills/core/60-verify/checker.md`). 8 were wrong: one wholly
  (the morale flag's two pictures at `$DA29` called unused, when
  `wave_flag` draws both) and seven in a detail (the event's C at
  `$A1A0`, the words zeroed at `$A491`, the light's pointer at `$AE3F`,
  `nearest_door` said to look for a locked door at `$B4D0`, a routine
  name at `$B837`, the masks' lengths at `$D485`, the plotted range at
  `$E420`). All eight were corrected. 13.3 % wrong, 95 % interval 6.9 %
  to 24.2 % (Wilson).

## Live tests

- The frame: the screen at TIME TO WAKE UP against ZEsarUX's picture,
  0 of 101,376 pixels different (above).
- Idle play from `work/play-wake.sna` on `kit/spectrum/machine.js`, no
  key pressed, six days: morale 112, 87, 62, 37, 12, 0 at the start and
  each new day; score 2, 9, 17, 25, 33, 41; the parcel arrived at tick
  12 of the first day (pass 243) holding the purse, in room 20, and no
  other came; MORALE IS ZERO at pass 44,344.
- One day of idle play: 2,250 places chosen by wanderers, by place in
  the group 582, 9, 114, 346, 385, 138, 332, 344; `wake_up` at pass
  8,958 wrote to `$6C8A`, `$6C8D`, `$6C90`, `$6CE6`, `$6CE9`, `$6CEC`
  and `$1A42`.
- The port in lockstep with the game (`port/test`): 33 forced scenarios
  identical (`force.js`: eight escapes, BREAK three ways, morale zero,
  papers with and without the uniform, the bribe, the uniform, the
  parcel outdoors and in, food and poison for the dogs, the keys and the
  lockpick at five doors, the cutters both ways, the shovel, the tunnels
  with and without the torch, the yard at night); 30 moments of play,
  18 from idle play and 12 with random keys, each run 600 passes with
  random keys, identical (`cover.js`); from the hand-over through the
  menu into play, 2,000 passes in 11,603 frames, identical
  (`start.js`).
- The Play page's machine against the game (`port/test/t-page.js`): the
  same memory after 4,000 frames, on the whole listing and on what the
  page carries (13,220 bytes of code blanked); passes begin within
  1.2 % of the game's time from the 20th on, from the hand-over and
  from seven moments of play.
- The How it works page's widgets against the game's routines on the
  kit's Z80 (`test_index.js`): the 640 notes of the theme and the five
  beeps write the speaker as the game does; the escape's 289 pairs of
  hands give the game's screens byte for byte; 17,500 cases of a guard's
  sight agree with `notice_hero`.
- The pass timing above, over 3,600 passes.
- The papers at the main gate with the uniform held and worn, in
  lockstep from `day-04501` (the hero placed at the gate, the papers and
  the uniform put in his hands): `use_papers` and `reward_big` ran, and
  after 300 passes he held items 3 and 6 in sprite set `$CEA6`, outdoors
  at (856, 552).
- `POKE 41184,201` (`morale_down` made a `RET`): idle play for 18,000
  passes, morale 112 at both dawns (`cheats.md`).

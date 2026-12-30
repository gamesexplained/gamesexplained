# Where Time Stood Still — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

The game is one load cut into six parts by RAM bank (`orientation.md`,
"The parts"): `main` is what the CPU sees at the hand-over, banks 5, 2
and 0 at `$4000`, `$8000` and `$C000`, and each of banks 1, 3, 4, 6 and 7
is a part of its own at `$C000`. What is true of one part is in that
part's `parts/<id>/facts.md`, with that part's addresses. This file holds
what spans the parts, and names the part beside every address it gives:
"bank 3 `$FB7C`" is the routine at `$FB7C` with bank 3 paged in; an
address below `$C000` with no part named is `main`'s.

## Build

- Ocean's 128K release of 1988, from the TOSEC set (`orientation.md`).
  The loading screen reads DENTON DESIGNS' above the title and
  "MCMLXXXVIII" with Ocean's logo at the foot. Spectrum Computing names
  John Heap and Fred Gray as its creators.
- No version number, build date or credit was found in the program's
  texts; the control selection screen shows only the logo and the
  options (`$B0E0`).

## The machine and its banks

- The game needs a Spectrum 128: everything below `$C000` is the program
  and its buffers, and the five other banks are paged in at `$C000` as
  they are needed, by the entries at `$8C75`-`$8CB5`. `$8D1E` keeps the
  last value written to port `$7FFD`, and every paging keeps its screen
  and ROM bits.
- Bank 3 holds most of the game's logic and is paged in for most of a
  pass; bank 0 holds the status panel's code and Clive's sprites; banks
  1, 4, 6 and 7 hold data only. In the sessions recorded with
  `kit/spectrum/bankmap.py`, code ran at `$C000`-`$FFFF` from banks 3 and
  0 and from no other.
- Two screens: bank 5 (`$4000`) and bank 7. The view is drawn into the
  one not shown and the two swap at the end of a pass (`$9987`). Bank 7's
  first `$1B00` bytes are its screen; the rest holds the areas' scenery.
- The plateau is sixteen areas, four by four (bank 3 `$DB0B`). One is in
  memory at a time: `$87CF` unpacks its ground into bank 1 `$C000`
  (from bank 1 `$D000`), its scenery pieces into bank 4 `$C000` and the
  boxes the actors walk round into bank 3 `$C000` (from bank 7 `$DB00`
  and bank 6 `$C76A`), and its map of blocks into bank 0 `$C000`.

## Memory layout

| Thing | Where |
|---|---|
| Screen, and the loading screen at the hand-over | `$4000`-`$5AFF` (bank 5) |
| Menu and conversation window contents | `$5B00`-`$64A4` |
| The frame and panel as 768 cell numbers | `$6505`-`$6804` |
| The keys chosen and the input routine copied from the title | `$6805`-`$6857` |
| Area 8's scenery record | `$6859`-`$6902` |
| Shimmering light | `$6903`-`$69B3` |
| Records of 40 scenery shapes | `$69B4`-`$6FFF` |
| Sound driver and the tunes | `$7000`-`$7B67` |
| Scenery shape 56's record | `$7B68`-`$7B7C` |
| Conversation messages, names and exclamations | `$7B7D`-`$7FE2` |
| Bit-reversal and sprite outline tables | `$8000`-`$82FF` |
| Eight actor records of 32 bytes | `$8300`-`$83FF` |
| Interrupt table (IM 2) | `$8400`-`$8500` |
| Start-up, main loop, areas, actors, the view, sprites, windows | `$8521`-`$AE0F` |
| View buffer, 152 rows of 28 bytes (the title's code before play) | `$AE10`-`$BEAF` |
| Interrupt and clock | `$BEBE`-`$BF30` |
| Stack | down from `$BFF0` |
| Area map, block definitions, panel tiles and code, Clive's sprites, starting values | bank 0 |
| Ground, animations; Jarret's, Dirk's and two kinds of creature's sprites | bank 1 |
| The game's logic and its tables | bank 3 |
| Scenery pieces and the characters they are drawn from | bank 4 |
| Gloria's and five kinds of creature's sprites, scenery objects, the objects' pictures | bank 6 |
| Second screen; each area's scenery record and map | bank 7 |

## Timing

- The interrupt (IM 2, I = `$84`, every entry `$BE`, so `$BEBE`) runs the
  clock (`$BEEF`) and a pass of the sound driver (`$7000`).
- The main loop (`$86A2`) makes one pass for each view drawn, and a pass
  waits for the interrupt before it shows the view (`$9987`). *Live*:
  558 passes in 3,000 frames standing at the start of play, one pass in
  5.4 frames; 46 in 300 frames while walking, one in 6.5.
- The view is copied to the screen with interrupts off (`$963B`), which
  makes the CPU miss about one interrupt in five; the copy then calls the
  sound driver itself before it enables interrupts again. *Live*: in the
  same 3,000 frames the clock counted 2,441 interrupts, and 2,441
  interrupts plus 558 copies make 2,999 calls of the driver, so the music
  keeps time while the clock loses about a fifth. On the title screen
  the clock counted 1,000 in 1,000 frames.
- A day is `$3000` (12,288) of the clock's ticks (`$BEEF`), so about
  15,000 frames, five minutes of play. The hour is the count's high byte
  halved; day breaks at the sixth hour and night falls at the twentieth,
  when the view's colour changes over two passes (`$8C47`).
- The party's needs change every 32 passes (bank 3 `$D603`).
- The calendar's day is `$8D14` and its month `$8D15`, which bank 3 also
  uses as the altar ceremony's count (bank 0 `$F465`, bank 3 `$FEC8`). Play
  starts on MAY 1 with `$8D15` at `$FF`, so the month after May is May
  again. *Live*, below.

## Controls

- The control selection screen (`$AE10`) offers keys the player defines
  (`$AFEC`), Kempston, Sinclair (Interface 2) and cursor; the routine for
  the choice is copied to `$6811` and called once a pass (`$8B81`). A
  fifth routine, for a joystick on port `$7F` (`$B622`), is offered by no
  option.
- The eight directions fold onto four walks (`$8D3B`): up and up-left
  walk north, right and up-right east, down and down-right south, left and
  down-left west, as the manual's figure shows. With fire they are runs;
  fire alone shoots the way the leader faces (bank 1's animations `$10`
  to `$13`, which end in bank 3 `$C75A`).
- SPACE opens the menus (`$8B8A`); while a menu is open the controls
  move its pointer (bank 3 `$CA49`). CAPS SHIFT would reset the machine
  through `$BEE0`, which no code calls.

## Graphics

- The view is 28 characters by 18 (`$9630`), built from a map of 64 by
  32 blocks in bank 0, each block 4 by 4 characters drawn from bank 4's
  `$CD40` (`$9A6D`, `$9C10`). Each area has a split, a block number
  that `$87CF` writes into the CP at `$9C12` (from the first byte of
  the area's list, bank 0 `$E8A3`): a block numbered over it takes its
  definition 256 further on and its characters' base from bank 0
  `$E864` rather than `$E840`. The splits run from `$2B` (area 0) to `$86` (area 5).
  *Tested*: `test_maps.js` runs `$87CF` for each of the 14 areas that
  have scenery and then the game's `$A012` on the kit's Z80, and the
  pages' renderer gives the same 4,256 bytes of view buffer as `$A012`
  at 15 places, the start of play among them. It scrolls a pixel row at a time up and down
  and half a character across, following the leader's animation
  (`$98FF`).
- Area 14's packed grid runs on past `$FFFF` into the ROM, which is
  ROM 0 while the game runs (it writes `$7FFD` from `$8D1E`, whose bit
  4 is always clear). The `$FF` at `$FFFF` takes its count and block
  from `$0000` and `$0001` (243 blocks of `$01` from row 25, column
  36), and `$0002`-`$00AA` are the grid's last 169 blocks, so the bottom
  of the area's map is the ROM's program read as blocks (`$8B15`). The
  +2's ROM 0 differs at `$009B` and `$00A0`, two of those blocks. The
  mask of type `$2D`'s sixth frame (bank 1 `$FFBD`) also runs on past
  `$FFFF`: its last two bytes are the ROM's `$0000` and `$0001`. The
  pages carry these 171 bytes in `rom-excerpt.json`, which names the
  ROM. *Tested*: `test_maps.js` and `test_cast.js` run the game's code
  with them, and the port stays in step with the game through area 14
  (`port/test/lockstep.js`, from `s1-kempston-00150`, seed 3).
- Actors and objects are sprites 16 or 24 pixels wide, drawn back to
  front (`$A6F4`, `$A802`) with a visibility mask cut by the scenery pieces
  that stand in front of them (`$A879`, bank 4 `$C000`). Each class of
  actor has its frames in one bank (bank 3 `$EAC8`): Jarret, Dirk and two
  creatures in bank 1, Gloria and five kinds of creature in bank 6, Clive
  and one kind of creature in bank 0.
- The status panel is drawn from tiles in bank 0 (`$F2AB`).

## Mechanics

- The party is four records, Jarret, Gloria, Dirk and Clive (bank 3
  `$EB05`); `$8D0A` is the leader. Up to eight actors are in play at once
  (`$8300`), drawn from 46 records of the plateau's people and creatures
  as they come near the view (bank 3 `$DC0B`).
- Each character has eight need bytes (bank 3 `$D5C3`): strength, energy,
  water, food, ammunition and patience among them. They fall as the party
  walks and rise as it rests (`$D603`); each character has limits that
  decide when he or she complains, must rest, or leaves the party
  (`$D5E3`, `$D70A`).
- The score is the percentage of the game done, five digits from `$8D04`
  with two after the point (bank 3 `$E4A0`). It goes up for a kill (bank
  3 `$C7B6`), the tribe's welcome and a gift to it (`$FCF0`), feeding actor
  `$2D` the ham (`$FE01`), a capture (`$FE5B`), the jewel on the altar
  (`$FEC8`), Clive hauled up the rope (`$E576`) and the dynamite in its
  place (`$FBED`).
- At the end (bank 3 `$E910`, ground `$73`, the mountain pass in area 3)
  each of the four characters, the leader among them, who is in play in a
  state of 7 or less (`$FB7C`) adds a bonus to the score: a quarter of what the whole
  percent lacks of 100, counted from 60 when the score is below 60. The
  score itself stays as it is, so a party of four that arrives with less
  than 60 % ends with 40 more, and 100 needs 60 or more first. The end
  screen shows the score's first three digits.
- Ground `$72` is the jetty by the canoes in area 5 (main `$937F`): only a
  strip of it, across `$0209` to `$0210`, bears a character; the rest of
  the cell is water. Ground `$75` and `$76` are the bridge in area 14,
  where Clive falls through the plank of `$75` (bank 3 `$E609`).
- Nine zones start events when the leader stands in them (bank 3
  `$FB1E`): the tribe's welcome, actor `$2D`, the capture, the altar, the
  dynamite's place and three rivers. In a river's zone the leader cannot
  walk towards its middle line (`$FCBD`).
- Actor `$2D`, the arm on the cliff path in area 5, holds the leader at the
  across that `$FFCE` gives for its frame: 748 to 758 for frames 0 to 5,
  inside zone 1, and 724 for frames 6 and 7, below the path's ledge.
  So a grab ends with the leader dropped about 13 levels, and a drop of
  seven or more kills the leader (main `$9199`, state 8); played on the
  Play tab's port, the throw came at count `$E9`, so the count never
  reaches `$7B` while he is held. After the ham the count runs down from
  `$7A` while the leader is in zones 1 and 2, and leaving them resets it
  to 0, so the next time he enters zone 1 the arm grabs him again: on the
  port, a leader walking back down after the ham was thrown to his death.
- A search of every area's ground by the leader's rules (main `$9104`)
  finds the cliff path past actor `$2D` on every way from the crash site
  to the pass, and the ramp in area 7 past records `$2B` and `$2C` too;
  from the top of the path, nothing leads back to area 8, the village or
  the crash site except that path. The route was walked on the port with
  the creatures held off: the bridge, the swamp maze, the path with the
  ham dropped in zone 2 (10%), areas 1, 6, 10 and 11, the dynamite lit and
  placed in zone 5 (10% at the blast), and the pass.
- After the blast the rocks `$2B` and `$2C` roll down the ramp on route
  `$17`; on the port they killed a leader standing on the ramp below
  them. The fuse burnt 109 passes from lighting to the blast.
- The end screen's PITY ABOUT line leaves out a captive in area 2 (state
  0, `$E4BE`), and the captive adds no bonus: on the port, Jarret reached
  the pass alone with 25% while Gloria was the captive, and the end read
  PITY ABOUT DIRK CLIVE and 35%.
- Jarret, never fed or watered and walking, died on the third day of play
  on the port (pass 8,198), twice (`$D6DD`).
- Records not in play walk their routes: twice a pass the game takes the
  next of the 46 in turn and, when it is not an actor, moves it a step
  (bank 3 `$E187`). Routes are numbered
  1 to 35; a record with route 0 has none (`$F561`). Forty records start
  on a route.
- The classes' frames show which creature each type is: `$10`-`$13` a
  tentacle, `$14`-`$17` a pteranodon (the only list with the carrying
  flight, event 6 at `$F26E`), `$18`-`$1B` a tyrannosaur, `$28`-`$2C`
  rolling rocks and `$2D` an arm reaching out of a rock (`test_cast.js`).

## Data tables

- Areas: bank 1 `$D000` (ground), bank 7 `$DB00` (scenery records and
  maps), bank 6 `$C76A` (scenery objects), bank 0 `$E8A3` (block lists).
- People and creatures: bank 3 `$EB05` (46 records), `$EAC8` (twelve
  classes), `$ED68` and `$EDB0` (routes); starting values bank 0 `$FE05`.
- Objects: bank 3 `$ECD8` (17 objects and three more records), `$F866`
  (use handlers), bank 6 `$F1B1` (their pictures).
- Messages: `$7B7D` (37), in the game's alphabet: 0 to 9, A to N and P to
  Z, the zero standing for O (`$AEEB`).

## Sound

- The AY driver (`$7000`) plays tunes as chains of numbered sections
  (`$70BF`): a request in `$7002` starts one. 14 is the title and in-game
  music, and loops; 4 turns the music off and leaves sound effects, which
  bank 3 requests through each channel's byte at `$7006`, `$701F` and
  `$7038`.
- A second tune of 192 steps (sections 1 to 3, `$7117`) is complete in
  the driver and is never requested: no instruction writes 1 to `$7002`.
  Section 3 flips the transposition (`$7992`) between 0 and 1 and plays
  section 2 again, so the tune alternates a semitone up and back.
- The second tune is Parry's "Jerusalem": Aaron (`air`) knew it by ear
  on 17 October 2026, and channel B's first eight notes rise 4, 3, 2 and
  3 semitones and fall 3, 2 and 2 ("And did those feet in ancient time").
  Channel A's notes take their vibrato row from their top four bits
  (`$75BD` into `$7015`); the rows at `$7995` are 16 offsets in
  quarter-semitones, and rows `$20`, `$40` and `$60` cycle 0, 4 and 7
  semitones, 0, 3 and 7, and 0, 3 and 6 (major, minor and diminished
  chords), with 94, 88 and 12 of channel A's notes in the first 3,845
  calls. Channels B and C use row `$70` (1, 0, 48, 0: an octave one call
  in four), channel B after a delay of 10 calls. 26 of channel B's notes
  in those calls slide, a quarter-semitone a call (`$761C`).
- The title music climbs a semitone after its first time round: section
  23 (`$72DF`) sets `$7992` from the top three bits of its step count, 0
  for its first 32 steps and 1 for its last 32, and leaves it at 1;
  section 26 (`$7339`) goes back to 14 without clearing it, and only a
  new request clears it (`$708B`), so sections 15 to 21 play a semitone
  higher every time after the first.
- *Live*: the AY's registers read once a frame in ZEsarUX 13.0
  (`get-io-ports`) matched the driver run on the kit's Z80 in 3,949 of
  3,950 frames of tune 14 from the hand-over, with one slip of the
  emulator's frame step (frame 800), and in 3,949 of 3,950 frames with 1
  poked into `$7002` at frame 50. The last hundred frames of the first
  recording are the second time round's section 15, a semitone up.
- The driver is called 50.02 times a second on a 128 (70,908 T-states a
  frame) and the AY runs at half the CPU's clock, 1.7734 MHz, so a tone
  period P sounds at 110,840/P Hz, 433.0 Hz for 256. *Live*: ZEsarUX played period 256 at
  430.7 Hz (`kit/spectrum/test_ay.js` holds `site/lib/ay.js` to it).

## The listing's error rate

The listing's comments were written by one agent (`claude-opus-5-5[1m]`)
and checked by another model that wrote none of them: `gpt-6-astra`,
through OpenAI's Codex CLI, at high reasoning effort.

- Sample, seed 20261017, 60 comments drawn from the 610 of `main` and
  bank 3, the parts annotated by then (31 from `main`, 29 from bank 3);
  the four data banks' comments were written after the draw and are not
  in it. The checker marked 16 wrong in a detail, one wrong and one
  doubtful. Settled against the code, all 17 held and the doubtful one
  was a unit left unsaid (`near_leader`, bank 3 `$E2B4`, made explicit).
  One more of the 60 was wrong and passed: `main` `$6DB4` called the
  scenery shapes' records unnamed bytes, which bank 4's word table names.
  That makes 18 wrong, 30 % (Wilson 95 % interval 19.9–42.5 %), and a
  lower bound, since a checker misses some.
- What was wrong: amounts and ranges stated without the adjustment the
  code makes (the scroll steps' rows, which `$9693` and `$96D9` make one
  more or fewer; the watch's hour, 0 to 23 made 1 to 12; the bottle's
  search for water along one row), the first of several where the code
  takes the last (`next_shot`), a pointer's offset (`object_screen`,
  `use_item`), a test that never fails (`grabber_ai`'s second type test,
  so types `$1C` to `$27` all make effect 5), a route said to be unused
  that a new leader can take (route 0), and one wrong in its main claim:
  `drop_on_icon` (bank 3 `$CC78`) handles an object dropped on the bag's
  icon, not on a portrait.
- All 18 were corrected, with the comments that said the same thing:
  every scroll step, `fetch_object`, `state_fetch`, `routes`, the bag's
  flag in `menu_vars`, `main` `$6858` and `$7B68` (area 8's scenery
  record and shape 56's), and the same claims in `features.md` and the
  parts' facts.
- The rate means about one comment in three or four may be wrong in a
  detail. An audit of every comment is recommended (`TODO.md`).
- Reading the special ground's dispatch again (main `$9157`): the cell
  less `$72` picks the routine, so the table's first word, `$937F`, is the
  jetty's (`$72`), which the listing had taken for unread bytes, and every
  routine after it serves the cell one higher than its comment said. 25
  comments were corrected: the table, `ground_allows`, the fourteen
  routines and their labels, the swamp's counter at `$A03F`, the four of
  bank 1's ground and bank 3's `$E609`, `$E910` and `$FA02`. `$E910`'s also
  said the score is raised to 60; only the bonus counts from 60. The Play
  tab's port had no routine for the jetty, and stopped on it; it has one,
  held to the game's code in `port/test/t-actor.js`.

## Live tests

- The clock and the main loop, from `work/play-start.sna`: 3,000 frames
  standing still gave 558 passes (`$8D1C`) and 2,441 ticks (`$BF2A`); 300
  frames walking right gave 46 passes and 253 ticks. Control: 1,000
  frames on the title screen from `work/entry.sna` gave 1,000 ticks.
- From the hand-over to play: the control selection screen, 4 and 0 to
  choose cursor, Y to confirm, and play starts at the wreck with the four
  characters, 000·00 and MAY 1 on the panel.
- SPACE in play opens menu 1 over the view; a portrait opens menu 2.
- The calendar, from `work/play-start.sna` with the day (`$8D14`) poked
  to 31 and the clock (`$BF2A`) to `$2FF0`: within 100 frames the panel
  showed MAY 1, the day was 1 and the month (`$8D15`) 0 (`work/calendar_test.py`).

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- The page turn is bank 0's `$F465`, written again here and held to the game's own code by `test_calendar.js`.
- In ZEsarUX, from the start of play with the day set to 31 and the clock to just before midnight, the panel turned to MAY 1 and the month byte `$8D15` was 0.

### graphics.html

- Drawn by this page from the frame lists and pictures in banks 0, 1 and 6; `test_cast.js` runs the game's own drawing (`$A6F8` to `$A6F4`) on the kit's Z80 for every frame of every class, plain and mirrored, at four pixel positions across and on every row of a character row, and the screen it leaves is the same as this page's, byte for byte.

### index.html

- The control selection screen, and the start of play beside the wreck, in ZEsarUX 13.0.
- The table "The manual, the reviews and the code" rests on the listing: the limits and complaints (bank 3 `$D5E3`, `$D69A`); the plank that drops Clive alone (main `$92A6`, bank 3 `$E609`); the arm (bank 3 `$FE17`) and the deadly drop (main `$9199`); the types a shot never harms (bank 3 `$C7B6`) and the hits the big beasts take (`$C208`); Dirk's translation (bank 3 `$FD95`); the bonus at the pass (bank 3 `$E910`, `$FB7C`); the effects for a pteranodon, a rolling rock and a tentacle (bank 3 `$DE52`, `$D6C4`, `$F1FC`); the clock and the night (main `$BEEF`, `$8C47`); and the bugs on discoveries.html. The rate of views is the live test above (558 passes in 3,000 frames standing, 46 in 300 walking), and the game's size is the tape's blocks in `orientation.md` (22,183 + 5 × 16,384 + 9,472 = 113,575 bytes).

### how-it-works.html

- Every byte is the same as the view the game builds in its buffer at `$AE10`, both in ZEsarUX at the start of play and in `test_maps.js`, which runs the game's own drawing (`$A012`).
- In ZEsarUX, standing still at the start of play, the clock counted 2,441 in 3,000 frames.

### sound.html

- The recordings are the game's own sound driver (`$7000`) run on the kit's Z80 from the listing, one call at a time as the interrupt makes them, 50 calls a second, and played here through a model of the 128K's sound chip.
- `test_music.js` makes them again from the listing and holds the page to them.
- In ZEsarUX 13.0 the chip's registers followed the recording frame for frame through 79 seconds of the title tune and of the second tune.

### levels.html

- `test_routes.js` runs both routines from the listings for every place drawn, and the zone search ($FB9E) at 10,989 places, and the page agrees with every one.
- Each map is what the game's own area loader (`$87CF`) leaves in bank 0, run on the kit's Z80 from the listings.
- `test_maps.js` runs the game's own view drawing (`$A012`) at the start of play and at a place in every area, and holds this drawing to it byte for byte.
- The loader's map for area 13 is the same as the one in memory at the start of play in the emulator.

### play.html

- Each routine alone: Sixteen test files take each routine at the moments the game itself calls it, in 148 saved moments of play, some with registers and variables changed at random.
- The port's routine and the game's own, on the kit's Z80, run from the same machine, and every byte of the eight banks, the paging, the AY's registers and the writes to the chips must come out the same..
- The whole program in lockstep: The port's program runs beside the game's, pass by pass: from the loader's hand-over through the control selection and 1,500 passes of play, and from each of the 148 moments for 400 passes, with the stick, fire and the menus played at random.
- Every byte of the eight banks, the paging, the border and the AY was the same at every stop, but for the stack and the two bytes where the sound driver keeps the stack pointer..
- Area 14 and the ROM: Area 14's map and the mask of one frame of the arm that reaches out of a rock run on past the end of memory into the 128's ROM.
- The page carries those 171 bytes of ROM 0 and nothing else of it, and the port reads them where the game does.
- The lockstep runs through area 14..
- The page's memory: The page carries the game's memory as the loader leaves it.
- Of the main memory's 12,863 bytes of instructions, all but 1,068 are set to zero: 858 the game rewrites and reads as variables, and 210 it reads as data, the start-up code that becomes the sprites' visibility mask and tune 18's code, which tune 17 plays as notes.
- Bank 3 is carried whole, its code included, because the game's random numbers are bank 3's bytes read one after another.
- The page's machine on that memory and on the whole memory ran the same, frame for frame, from the hand-over for 2,100 frames and from 37 of the moments for 600 frames each, with input at random..
- The pace: The port executes no instructions, so the page charges each stretch of the main loop, each routine, and each byte, row and character it copies or draws the T-states they cost the game, fitted on 22,798 passes timed on the kit's model of the 128: from the hand-over and from the moments, with walks and runs that drag the windows and scroll the view.
- On 14,799 passes it was not fitted on, four in five come within 1.1 % of the game's time.
- From 25 other moments, with the same walks, runs and shots on both for 30 seconds, the page takes within 4 % of the game's time for the same passes, 1.6 % less on average, and from the hand-over it reaches play within 2.2 % of the game's time..

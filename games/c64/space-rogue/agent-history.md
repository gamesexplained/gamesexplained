# Space Rogue — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 14-15 October 2026, orient

- Two clean boots out of two froze at "Old or New Game?" with the raster
  interrupt dead. The interrupt's raster compare routine reads `$D011`,
  keeps the beam's current bit 8 and writes it back with the new line, so
  a compare written while the beam is below line 255 aims past the bottom
  of the PAL frame and never matches. Clearing bit 7 of `$D011` from the
  monitor brings it back each time; `work/scripts/sr.py` (`unstall`) does
  it whenever the interrupt counter `$3D` stops moving.
- The loader is the KERNAL's own LOAD, wrapped at `$1765`; a checkpoint on
  its `JSR $FFD5` at `$177A` logged every load with its name and
  destination (`work/loads.jsonl`), which gave the overlay map.
- Flying the docking by screenshots did not work: after lining up with
  A/D/W and S the ship flew through the starbase's open frame without a
  collision. The docking routine `$7094` was found from the `SEG1` name in
  the file name table (`$07EE`, loaded by `$1507`, called from `$70B0`),
  and called directly from the top of the flight loop (`$3102`). The same
  trick with the base number set to 9 gave the ending, and the base's
  tile-action handler `$AAD6` gave Hive!.
- A first try to catch the intro's entry compared the 16 bytes at `$6800`
  on every stop there and missed it; a checkpoint on the title's own
  `JMP $6800` after its `INTRO` load (`$2F71`) caught it.

## 15 October 2026, annotating the title, the intro and the ending

- The hang noted at orient was first put down to the interrupt's raster
  setup. That routine clears bit 8 correctly (`setup_irq`, `AND #$7F`);
  the bit is set afterwards by `bitmap_mode`'s `LDA $D011 / ORA #$20 /
  STA $D011`, which writes the beam's line bit 8 into the compare.
- `parts/title/work/prompt.vsf` was described as the "Old or New Game?"
  prompt. It is the title's lift-off, mid-climb: the prompt belongs to
  `INTRO`, which the title loads only after a key. `orientation.md` is
  corrected.
- The title, the intro and the ending carry the same library at three
  addresses (the title without the wipes and scrolls); a relocation-aware
  compare mapped the intro's
  annotations onto the other two, which were then reworded for each.
- The second sound in the effect player, silent in the intro and the
  ending, is the title's engine roar: the title sets its mask and raises
  its target note at every step of the lift-off.


## 15 October 2026, verify

- Writing facts.md found the flight keys read for the C128: `key_flight_mode`
  was put down to the C128's HELP key, which gives nothing on a C64;
  `key_chars` shows that F7 gives `$1F`, the code beside CTRL-E, and F1
  gives ESC. The same reading found that the speed comes from the
  joystick in port 1, the steering and fire from port 2.
- The Codex sample marked 9 of 60 wrong. The pause routine had been read
  as counting down from its caller's A, from the loop alone; the
  `clear_key` call above the loop sets A to `$FF`, so every pause is the
  same. The zero-page bytes the model drawer uses had been named for it
  alone; listing every routine that touches each one showed 18 shared
  with the beam, HELM, QUERY, the AI and the station.
- `random_upto` (`$A298`) is inclusive, so a call with 100 gives 101
  outcomes; three comments had counted 100.

## 15 October 2026, minisite and retrospective

- The chart drawer's port, checked against the engine in the simulator,
  drew every tile with its halves swapped: the comments had each tile's
  two pixel bytes the wrong way round (`facts.md`, "The listing's error
  rate", gives the right addresses). The encounter port showed that `pick_ship` takes any
  of a class's four entries one time in four, not always one from the
  player's rank. Both were corrected in four parts' listings.
- The HIVE! mound port first disagreed with the game once in 91 cases:
  `random_upto` returns with the carry set when the number equals its
  limit, and the `ADC` after it has no `CLC`, so the longest wait is 92.
- `frame.py compare` found 13,852 pixels wrong in a frame of the walk
  through a base. `vice_vicii_get_state` gave zeros and line 0 while the
  game ran with `$01` = `$34`; `frame.py` and `screen.py` now read the
  chip through the io bank, and the recapture matches to the pixel.
- The first live test of the star field after a wrong answer ran from
  `intro-prompt.vsf`, which holds the title's lift-off, not the prompt;
  the run from the intro's `entry.vsf` then sat in the KERNAL's serial
  routine because side 2 was in the drive. With `work/side1.g64`
  attached it reached the question, and "zz" gave a grey border.
- The screen after the wrong answer differed from a fresh unpack outside
  the typed text too: the routine stops where the damaged stream ends
  and keeps the earlier picture past it. The page's port lays the second
  unpack over the first, as the game does.
- The Ja-Karn paragraph first said each map names up to two gates; the
  `$5630` records allow four. Rewritten from the records.

## 15 October 2026, ships, combat and flight

- Asked for a ship browser and a breakdown of the combat, the minds of
  the computer ships, the player's flight and the use of three
  dimensions. The model drawer was ported first and held to the engine's
  own `draw_model` (`test_ships.js`); the two models built into `MAIN`
  decoded as zeros until `decode` took memory by address.
- Reading the minds against the code corrected six comments and facts
  lines: `ship_ai` runs every 17th call, not 16th; a circling ship keeps
  its target 67.5 degrees off, not 90; the Hunter takes the Imperium's
  standing, not none; only pirates and Manchi pay for a kill; the
  distances are logarithms, about 333, 400 and 2,500 units. Two more
  came out while writing the copy: `beam_hit` passes A, not X, so a beam
  counts one step of the shields less, as a plasma torpedo does, and
  `turn_ship`'s step is in 1024ths of a turn, measured on the engine.
- The first fight recorded, a Cruiser and a Hunter against a Corsair and
  a Dart, ended with both survivors flying more than 2,500 units away and
  removed by `frame_update` with no ship destroyed. Ten more line-ups
  were run; the Manchi ones attacked the Sunracer, and two stopped when
  `END` was loaded for its destruction. The Imperium against a Wasp and a
  Vulture, 2,000 passes, kills both Manchi and leaves the player alive,
  and is the one on the page.
- The recording's first hooks read the wrong registers: `fill_slot` has
  the type in `$94`, not X, and the tactic changes were counted on the
  pass after the one that made them. Both showed as failures of the
  test's own checks before the page was written.

## 15 October 2026, Ships and combat

- Asked to give the ships and the 3D a page of their own and to let the
  reader build a fight. Encounters, Ships, Combat and Flight moved to
  `ships.html`; the recorded fight gave way to a builder whose fights
  the page runs on the engine's own loop, in a 6502 of its own (`sr-sim`)
  held to `kit/c64/cpu6502.js` opcode by opcode.
- The bytes a fight reads were found by running about 520 random
  line-ups with every byte unknown and noting each first read; the page
  embeds the labelled blocks they fall in. The second display buffer,
  `$4000`-`$63FF`, is in no listing and only the beam's drawing reads
  it, so the page starts it empty and the test fills it with random
  bytes for the kit's fights.
- The builder first took ten ships. `create_object` has five slots for
  ships and missiles together, so the sixth and later were never made;
  seen in a browser run, where the legend listed five.
- With the Manchi box ticked, the page's fights left the Sunracer alone:
  the set-up counted `$0731` as written even when it kept the snapshot's
  `$FE`, so the measuring runs never saw it read, and the page, which
  does not carry it, had 0 there. The page now sets `$FE` itself, and a fight's end counts enemies of the Sunracer,
  so a Manchi ship on its own fights until the Sunracer is destroyed.
- The ship viewer and the fight's 3D view first drew every ship upside
  down: they put a model's +y at the bottom of the screen, where the
  model's top is its +y side (the Sunracer's hull stands on its wings at
  y = 0). Both now put +y up; Aaron saw it first.

## 15 October 2026, Play

- Aaron asked for the whole game, playable. The first Play tab ran the
  game's own code: every file of both sides and the 256 sectors of side
  2 that no file holds, on a model of the C64 with a stand-in for the
  KERNAL routines the game calls (the listings' `JSR $FF..` gave the
  list: `SETLFS`, `SETNAM`, `LOAD`, `SAVE`, `OPEN`, `CLOSE`, `CHKIN`,
  `CHRIN`, `CLALL`, `READST` and `SETMSG`). Matched against the
  listings, about 40 % of what that page carried was in none of them:
  most base and sector maps, most ship models, the packed cockpit,
  navigation and landing pictures, and 231 of the 256 conversation
  sectors. Aaron ruled that a Play tab is always a port; the page was
  dropped, and its runner became the game a port is checked against
  (`kit/c64/c64run.js`).
- The model hung at "Old or New Game?" exactly as VICE did:
  `bitmap_mode`'s raster hang (Discoveries). The runner's `rasterFix`
  clears the compare's bit 8, as the orient run did by hand; it fires
  again in the ending.
- The cockpit first drew with its border and panels missing: the game
  draws bitmaps in bank 3 over `$D000`-`$D02E`, and `C64.videoMemory`
  logged those writes as writes to the video chip. It now logs RAM under
  the chips as `$20000` plus the address, and `renderFrame` draws it as
  memory; the cockpit then matched `reference/cockpit.png` outside the
  3D view.
- A new game on the runner goes from the story to `SEG0` and `PIT.PAC`
  with no base loaded, as `init_game` says (flight facts), where
  `orientation.md` step 7 and `features.md` describe a walk-around
  start aboard the derelict. Not settled; left for a run in VICE.

## The Play port (15-16 October 2026)

- One agent, at Aaron's choice. Every routine of the listing was ported
  to `port/src`, one function per label, and checked twice: alone
  against the game's code on random states from saved moments, and in
  the main loop's lockstep. The title, the intro and the ending became
  programs of their own on a shared screens library, each run beside the
  game to its jump to the next program.
- The page's machine first ran busy views at half the game's passes.
  `draw_frame` adds the frames the drawing took, read from the
  interrupt's count, and the main loop skips drawing while that lag
  lasts (`frame_skip3`); the page ran the interrupts only after a
  stretch, so the count never included the drawing and nothing was ever
  skipped. The page now moves its clock on by the stretch's cost so far
  before such a read; every scene timed is within 2 % of the game.
- The page carries the code files with their instructions zeroed, and
  the port first stopped on them: the game keeps state in its own
  instructions (rewritten operands, patched stores, empty hooks it
  checks). `pack-data.js` keeps every instruction byte the port's source
  names, 3,157 bytes, and `t-page.js` runs the page's machine on that
  disk beside the whole one; a delta search over the blanked bytes found
  the last ones, operands read through a helper the first pattern missed.
- Fights were not in the first timing data, and one ran 6 % fast on the
  page; timing the eight fight moments and fitting again brought it
  within 2 %.

## Native resolution and smooth motion on the Play tab (16 October 2026)

- Asked for both together, as Mercenary has them, for the 3D view only.
  `port/page/modern.js` reads the game's numbers at every pass, drawn or
  skipped, and works the view out again with the game's rules; it never
  writes the game's memory, and `test_play.js` runs two machines side by
  side to hold it to that.
- The first native drawings put the wrong faces in front on every model
  that is not a ship. The game decides a face's side in the model's own
  frame (the camera brought into it), not in the camera's; working it out
  that way brought the polygons to 99.7 % of the game's.
- Pacing the smooth view by the game's flips stalled it about a frame at
  every picture, because a pass's numbers exist only once its drawing
  starts, after the flip before it. It is paced by the passes' own times
  instead, a little behind the newest: 44 ms later than the C64's picture
  on average over the test's 23,100 frames.
- The outside views move the camera only at passes the game draws; the
  page places it for the passes in between as `update_camera` would.
- Painted in the C64's pixels at a pass the game drew, the smooth view is
  the game's picture to the pixel, except in the first three passes
  after a saved moment is restored, where a dust dot can sit a row off.
  The cause was not found; the page never restores a moment.

## Combat's starting places (16 October 2026)

- The fights on Ships and combat started each faction as a group on a
  ring 700 units ahead of the Sunracer, a layout of the page's own, and
  Aaron saw the ships fight their way out of the picture. The game
  places an encounter's ships with `place_object` (`$167F`), within
  eight times each type's radius of the Sunracer, and the page now calls
  it. Over 40 random fights the ships' median distance from the
  Sunracer fell from about 850 units to about 300.
- Starting close, a lone Wasp attacking the Sunracer can circle it for
  thousands of passes without lining up a shot (a fighter fires only
  with its target near the nose): in five tries it outlasted the 6,000
  passes twice. A lone Vulture, which fires any way, destroyed it in
  600 to 1,100 passes each time, so the page's claim moved to the
  Vulture.
- The camera framed every track, missiles too, from a set multiple of
  the box's size, so a missile that missed dragged the ships into a
  corner, and with the ships close the set distance cut them off. It
  now frames the ships alone and backs off just far enough to keep the
  box's corners on the canvas.

## Fast CPU in space (2 November 2026)

- Aaron asked for the Fast CPU worked out on Mercenary's Play tab for the
  3D flight only, the stations and walking left as they are. The game
  plans its own pace: `frame_skip3` allows three frames a pass and
  leaves the drawing out until it is back to that, so Fast CPU follows
  the C64 by the cost model, held to three frames a pass (`most: 3`).
  On the cost model the C64 made 12.4 to 16.5 passes a second in nine
  moments of flight and 8.1 to 10.3 in eight fights; Fast CPU made 16.7
  in all of them.
- The beat is line 60 of every frame, just after the interrupt at line
  50 scans the keys. The first try showed the frame as the frame record
  left it, which would show the old buffer above line 60; the game
  splits nothing within a frame, so the page renders the screen as it
  stands after the refresh's last pass.
- Three plug-in points joined `site/lib/fast-cpu.js`: `parts` for a share
  worked out in the game's logarithms (a ship's turning angle, the chase
  camera's lag), `keep` for what the game works out once a pass from
  where things stood (whether a ship turns, a cruising ship's thrust
  toward its wanted velocity), and `shown`/`again` for a drawing made for
  one pass. Without `shown`, the player's beam, drawn on the buffer on
  show, would have been flipped away in the same pass and never seen.
- The first version moved each object by its share in the plug-in point
  itself and left out the game's `vec_add_lin`. The runtime's cost model
  charges a stretch for the routines called in it, so with Fast CPU off
  the clock was 463 cycles short of main's page after the first passes
  of flight, and from there the play differed. The share now goes
  through `vec_add_lin` and `vec_sub_lin` behind an argument the game
  never passes, and 2,400 frames of play from power-on give main's memory
  and clock at every frame.
- The moments in this container's `work/states` are not the ones the
  page's figures for Native resolution and Smooth motion came from:
  `test_play.js` gives 2,654 passes drawn in 23,100 frames on main's page
  and on this one alike, where the page says 2,686, and the C64's passes
  a second differ too (8.1 to 10.3 in a fight here, 8.4 to 11.1 on the
  page). The page keeps its Native resolution figures, and the Fast CPU
  table gives the C64's from these moments; Fast CPU made 16.7 in all
  23.
- `test_fast.js` first counted a moving object as standing still on 148
  of 899 checks: it looked once a refresh, and a 60 Hz refresh runs no
  pass one time in six. It now looks after every pass.
- The once-a-pass listing over all of memory found mostly the renderers'
  scratch, from the cockpit's ship display drawn every seventh pass, so
  it lists what a save keeps, $0403-$0801, as Castle Master's does.

## Smooth motion taken out (2 November 2026)

- Aaron asked for Smooth motion to go once Fast CPU was in, as on
  Mercenary's Play tab. Out went its button and text, the poses between
  passes in `port/page/modern.js` (the history of passes, the camera
  placed for skipped passes, the turns between orientations), the second
  copy of the port that painted a pose in the C64's pixels, and
  `test_play.js`'s checks of the smooth view. Native resolution keeps
  what it draws from: each drawn pass captured as `build_draw_list`
  starts, and every pass still numbered, since the number seeds the
  sparks it draws at random. The view Native resolution draws at every
  frame of 1,500 frames of flight and 1,500 with Fast CPU was the same
  before and after, and `test_play.js` gave the same counts.

## The Overview (19 December 2026)

- `index.html` became the Overview and the old first page moved to
  `how-it-works.html`, with redirects for its eleven section ids. The
  tests that read the old page, the Maps tab's link to HIVE! and this
  folder's `facts.md` now name `how-it-works.html`.
- The magazine scans were found by grepping each issue's text layer on
  archive.org, and every figure was then read off the page image. In
  Zzap!64 58, QuestBusters, Computer Gaming World 66, Commodore User 75
  and The Games Machine of June 1990, leaf n shows printed page n + 1;
  in Compute!'s Gazette 82 and RUN 76 it shows page n - 1 (leaf 79 is
  page 78, leaf 17 is page 16). Zzap!64's pages 35 and 43 carry no
  printed number and were placed by the issue's rule. TTLG's article
  on the history of Ultima Underworld (`ttlg.com/articles/uw2.asp`) and
  an AtariAge thread on editing the C64 version's saved games answered
  403, so neither was read.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.

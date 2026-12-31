# Buggy Boy — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 17 December 2026, the first run (claude-opus-5-5, kit 0.0.394)

- The contributor's image is a G64 of Elite's protected original
  (Para-Protect). VICE v4.0.0's defaults ran the drive's processor and the
  autostart reached the title in about 40 seconds of warp; no `vicerc`
  was needed. The contributor asked for PAL; VICE was already PAL.
- The hand-over was found by watching stores to `$FFFE` (the game's own
  set-up writes it at `$0913`) and then by an execute checkpoint on
  `$0800`, armed before the autostart: the loader jumps there with `SP` at
  `$FF`. `work/entry.vsf` is that stop.
- A first guess called `$0942` a "two second" wait; it counts passes of a
  loop that runs while the raster's low byte reads 0, so its time is not a
  count of frames. Corrected before the first export.
- The code map came from one session started on `work/entry.vsf` with the
  disk detached (to prove the game never loads again): the title left alone
  for a minute, each course raced for 30 seconds with random steering and
  gear changes, RETURN to abandon each, then a game run out of time. The
  first dump left out 1,032 instructions under BASIC's ROM (`$B000` and
  up); `dump --under-rom` keeps them. The game banks every ROM out.
- 80 routines that the session never ran are reached only through the
  object start and update tables (`$16E1`, `$1737`), the lane table
  (`$2153`), the sound tables (`$CA5C`, `$CA7F`) and the course graphics
  table (`$F6C7`); they were disassembled from those tables.
- `$241B` was first named as the water's update routine; it raises the
  hill (`$02B7` feeds `$8003`), and `$F576` is the water's. Renamed.
- The courses' data lives in the RAM under the I/O chips and the KERNAL
  (`$D000-$EC88`) and is swapped into `$E095` by `$ED40` at each start; the
  entry snapshot holds it as loaded (West in place). `coverage.include`
  gives `$D000-$DFFF` back to the count.

Annotations were written in batches as plain files (`work/ann/*.txt`) and
sent with `r2000.py --apply`; the files are the quickest way to rebuild a
session's comments if the project is lost.

## Checking, pages and review

- The sample check (seed 1217, 60 comments) ran on claude-opus-5-5: the
  model first chosen for checking needed usage credits the account did
  not have. 20 comments were wrong; all were corrected with the comments
  that said the same thing (`facts.md`, "Error rate").
- `$0720` was first described as a routine the game never calls. A
  search for writes to `$0774` found `$F2AF`, which sets it at the end of
  the fifth leg: it flashes GOAL! in large letters. It is drawn on How it
  works, "finish".
- The keyboard test was first written as "column 1 and 7, with SPACE".
  Live, SPACE did nothing; RUN/STOP paused and RETURN ended the race.
  The comments now name the keyboard's lines PB7 and PB1.
- The bonus quirk (`$F4C6` adds A+1 tens) was found by the checker
  running the routine on the kit's 6502 and confirmed with a second run.
- A web search in the retrospective found that Mark Cooksey wrote the
  ZX Spectrum version's music (Spectrum Computing) and that the High
  Voltage SID Collection files the C64 tunes under Dave Thomas. The
  Overview says so; who wrote the C64 music stays open.
- The reader review (17 December 2026) found the How it works, Levels
  and Graphics widgets empty on the built site: the pages never loaded
  `c64.js`, `cpu6502.js` and `sid.js`, and `#bb-frame` was a `div`.
  `pages-browser.js` now fails on any blank canvas.
- The same review found that the 13 colour bands are the kerbs' stripes,
  not the grass: the bytes read are red (2) and white (1), the grass is
  `$F019`. Every page, comment and note said grass; all corrected. The
  live speed test was first written as LO; its figures fit HI only.
- Listing every writer of `score_tens_to_add` found a write in
  `irq_ground_stripes` (`$119C`): ten points each time the stripes swap,
  points for distance that no note had.
- The reader (claude-opus-5-5) wrote `work/reports/reader-review.md`;
  how each finding was settled is in `reader-review-settled.md` beside
  it. Drawings it asked for that were left are listed in `TODO.md`.
- Follow-up, 18 December 2026, on the contributor's question how the road
  bends and the tunnels work. Running `bend_rows_right` in a model showed
  the step shrinks down the road (6 pairs of pixels on the far row, 0 on
  the bottom one); the comment had said the opposite. Running
  `race_start` from the listing's bytes on the site's 6502 gave the play
  snapshot's line tables and bitmap byte for byte, so the How it works
  widget runs the game's own bend, steering and road routines.
- Watching each "tunnel" type live overturned the labels. Types $28/$29,
  named tunnel and dark tunnel, drew water with two bridges (North leg 1:
  the buggy splashed between them). Type $17 was a big wall on one side.
  The tunnel was the code named for hills: type $13 ("hill rising") drew
  a wall with a black mouth over the horizon, type $14 ("crest") the dark
  inside and the window of daylight (Offroad leg 1, record 39); type $25
  is the same with the sky left lit (North leg 3). The routine named
  `draw_tunnel_or_bridge` is stepped by the ramp, type $16 (East leg 1).
  The C64-Wiki's lap notes matched every placement. 66 labels and 96
  comments were renamed (`work/ann/fix7.txt`); the Levels names, the
  Overview's "hills on Offroad" and `facts.md` were corrected.
- `steer_from_stick`'s "slower in a tunnel" was the double bridge's row;
  the turn rate and `buggy_anim_rate` (from the speed, (32 - road speed)
  / 4 + 3 frames a step) went on a new Controls tab. The stick left alone
  holds the speed (77 km/h for three seconds, live). The tunes and
  effects moved to a Music tab at the contributor's request, with
  redirects from the old sections.
- The contributor saw that Graphics drew the crash pairs side by side. In
  a live crash the game stacks them, the second sprite 16 or 21 lines
  above the first (`crash_sequence`); the drawing now places them so.
- 21 December 2026: the contributor asked for the Overview to be checked
  against the Overview guidance of that day. The reviews had been taken
  from text copies; Zzap!64 issue 32, The Games Machine issue 2 and
  Commodore User issue 51 were read off archive.org's scans instead, which
  added the reviewers and two claims to test (a stage of 75 seconds, a
  buggy that steers itself through a bend). The arcade section had rested
  on Wikipedia; it now cites Akagi's list and Computer and Video Games,
  and Buggy Boy Junior, for which Wikipedia gives no source, came off.
  Zzap!64 issue 59's page could not be found in the scan's page order, so
  the re-release sentence came off too. "Where the history meets the
  code" became a table of six claims, and a section credits three ports
  and reconstructions made by others in 2026.

## The Play tab (24 December 2026)

chunkypixel asked for a Play tab, on `claude-opus-5-6`. The port was
written from the listing alone, since the disk image was not at hand: the
listing holds the memory as the loader hands it over (`$0800`).

**What the lockstep found in the port.** Bytes the race's interrupts and
the main program share were read once where the game reads them twice, so
an interrupt between the two went unseen; they now go through the
lockstep's shared reads. The carry of a score past 99,990 went to `$466D`
where the game's index wraps to `$476D`. The road drawer's `X` register
kept a pattern's number where a branch skips the load of the row
(`$29E4`), which a port written with named variables cannot reproduce by
accident.

**An interrupt that never returns.** A race ends in its first interrupt
(`$11C5` jumps to `$BF7E`), leaving the main program inside a row. The
harness tells the machine as for a stack reset, lets the drawing's own
bytes differ at the next checkpoint and makes them equal.

**What it corrected in the notes.** Twenty-eight comments: most on object
type $1B, taken for a thing that rides with a structure and found to be
the arcade's other vehicle; the hills' wrap; the starting gear (LO, where
a run in VICE had been read as HI); and "hills" left in three places after
the tunnels were renamed. No points are given for time in the air or on
two wheels.

**The reader review** (`75-review`, on `claude-opus-5-6`, the Play tab and
the sections changed with it) found four errors, all fixed: the other
vehicle's speed (about 100 km/h, first given as 128, from the shown speed
over 8 where the game reads a table), the advice on when to change gear,
two unfilled lines in `facts.md`, and how many vehicles a course has. It
also found four leads no page had. Three are on the pages: Offroad's
smaller bonuses, the vehicle's drift to the left past limits it can never
equal, and its five unused frames. The fourth, a REST TIME of 20 or more
printing a character that is no digit, stays in `facts.md`, because no
fair race was seen to finish with that much. The example on Discoveries
that had 20 units left now has 10.

**A page fault the browser check found.** A tap of fire was held two
frames, and in HI below 90 the engine looks at the stick once in four, so
some taps changed no gear. Up, down and fire are now held five. Before
that fix one run also ended with a tap of P unseen, whose cause was not
found; 33 phone runs after it passed, half of them on a loaded machine.

## The other pages (31 December 2026)

chunkypixel asked for the pages other than Overview and Play to be brought
up to the `70-minisite` guidance, on `claude-opus-5-6`. The sliders,
numbers and emulator frames became races: the Play tab's port, begun at any
step of any leg, drawn whole or cropped, with the reader's hand on the
stick.

**Seeing the things settled what they are.** Drawn from the game's own
graphics on every course, the listing's "small tree" and "tall tree" were
lamps on poles, its "tree" a fallen fir, its posts a stump and a lamppost,
and its "log across the road" a wall over the left side. Drawn over the
picture, the "left edge" of the road was its right kerb: the four line
tables and the seven lanes were named the wrong way round. "Water" ($15)
was the end of water and "bridge" ($0E) its start. 44 labels and 84
comments were corrected, and the port's names with them, which changes
`play.html`'s code and not what it does. `test_play.js` passes on it.

**Findings.** The crash at walking pace, the roll past a checkpoint on TIME
0, the walls a jump clears, and the joystick in port 1 are new on
Discoveries. The first checkpoint's 70 units, the bends counted
without their end marker and the engine's pulse wave correct older notes. The other buggy's jump from
one side to the other needs an empty road, so it is told on Graphics with
the drift and is no Discoveries section.

**The reader review** (`75-review`, on `claude-opus-5-6`) found six claims the
code contradicts, among them which tunes silence the engine, which gates
the bonus screen counts and which routine draws the water; all are fixed.
It also found the best new bug on the pages, the points a gate loses to a
flag behind it, which is now a Discoveries section with a widget and a test,
and the post that costs 10 km/h. Discoveries 09 got its pictures and a sea,
the Graphics section on the screen went (How it works has it), and the
clock's table and the keyboard were made to work on a phone. Kept as they
were: the same race with keys on Controls and Discoveries, since each page
explains it alone.

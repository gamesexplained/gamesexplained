# R-Type — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The run

One session of claude-opus-5-5, in a hosted cloud container with no
display, on 15 December 2026, to Platinum, with a tab comparing the C64
version's code. The tape is two sides: SpeedLock 4 on side 1, the
game's own turbo loader for the eight levels on side 2. The kit's 48K
machine (`kit/spectrum/machine.js`) played the whole tape, and
`scripts/route.js` reaches every level from it, so each level became a
part with its own snapshot.

The port came before most of the listing's comments: one JavaScript
function for each routine, checked alone against the game's routine,
then run in lockstep on every level. Two things in the game needed the
kit's lockstep to grow: each level's code loads over the last, so an
`LD A,R` address or a read hook counts only while that instruction is
there; and the random walk after a boss reads memory the game's stack
passes through, so the port reads it as the game did. The lockstep found
boss_killed clearing 512 bytes past the map in the port. The listing's
comments were then written from the port's, which is why the play step
corrected none.

## The sample

A second session of the same model, briefed cold, checked 65 comments
(seed 1215) and found 10 wrong in a detail. The commonest kind was a
count off by one or a timing described the wrong way (aliens moved on
odd passes, when they move every other pass and are drawn every pass).
Each was corrected wherever the listing said the same. One doubt was
measured and did not hold: the random walk after a boss stays in the ROM.

## The pages

The scroll race on the C64 version tab first timed the Spectrum with
Pape's figure of 4 or 5 frames a pass; the measured run from level 1's
start to the boss's stop took 3.78 frames a pass, so the race plays the
measured steps, frame for frame. The C64's figure comes from its code
(a pixel every second frame), not a measurement.

The lives counter's disguise (`facts.md`, Mechanics) turned up while the
cheats were being written: the obvious poke address, $7AA0, appears in
none of the three routines that change or test it.

## The reader review

One reader, claude-opus-5-5 as a subagent that wrote none of the pages,
read every tab at 1280 and 390 pixels wide (report in
`work/reports/reader-review.md`). It found 23 weaknesses. What became of
each:

- P1, the Play tab never started: an apostrophe in a single-quoted
  string stopped the page's controller script from parsing, and
  `test_play.js` runs only the port's blocks. Fixed in the template and
  the page; `pages-browser.js` now starts the game on every build.
- H1 sound: each effect named by what starts it in play (the level-only
  ones traced to their callers and to level 2's attack-table commands);
  the caption says which numbers are tunes; the heading now states what
  the paragraph shows (the caller picks the note length).
- H2 tiles: opens on tile 11. H3 stepper: the move is decoded in the
  caption, and the text says some types step every other pass.
- H4 attack-table example, H5 power-up pictures: left for the Gold pass;
  the Levels strip already places every attack entry, and the carrier's
  pictures are now labelled on Graphics.
- H6 and C2 random numbers: the refresh register is now the second
  source on both pages and in `facts.md`; the test wording is gone; one
  pass figure, 3.78, everywhere.
- H7 playfield: the legend and text say what $DC up and $FA are; the
  caption explains why a shot's mark is a character right of its picture
  (the screen is a pass behind the map); "goes" is "is removed".
- D1: the test wording is gone; the red-pixel map kept as it is (the
  tile pair below it shows the loss large). D2: the C64 link added; no
  picture of kind 6 (the power-up's own picture is the carrier's, now on
  Graphics). D3: the leftover code named. D4: the end message now rises
  at the game's pace. D5: the sentence rewritten. D6: each path flies a
  step a pass over its route, opening on the longest.
- L1: restart points marked on the strip and given in the table. L2: the
  black gaps are left to the Overview's claim (a switch is Gold work).
  L3: the boss sentence, the crash rule and the tile counts fixed.
- G1: each card gives the type's hit points, whether it fires and its
  score, from its record. G2: left as it is: the caption says the level's
  own code draws those pictures by number. G3: the engine's sheet is
  grouped and labelled from the sprite data's comments.
- C1: the caption explains 6,316 against 13,262. O1: the tour names
  Discoveries and C64 version; the 156 mark is named.
- Leads: the 128K line is on How it works; the rest of the reader's
  missing findings are in `TODO.md`.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.

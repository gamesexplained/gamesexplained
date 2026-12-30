# Powerball — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 13 to 14 December 2026, Opus 5.5, for air (Platinum)

The contributor asked for a Platinum run and remembered reaching a
place near the end of the game that could not be passed. That memory
set the first question: what stops the ball, and is it a bug.

**Media and orientation.** TOSEC has three dumps. The raw tape was used;
a second tape holds the same game block, and the program file differs
in 14 bytes because it was saved after play (`orientation.md`). The game
is one Novaload block, `$1000`-`$3FFE`, started at `$1677`, with no title
screen, so orientation was short.

**Coverage.** The block was annotated to 100 % in one agent. The panel
screen at `$2000`-`$27E7` holds code and tables in the cells that never
show, which made the first map of the memory look like a screen with
garbage in it; reading the split's rows (`irq_handler`) settled which
cells show.

**The ending.** With the cheat on and right held from a level 9 start
(`work/lv9-start.p4emu`), the ball stopped at column 26 with `level_cols`
at 239. The ball's picture is two characters high, as high as the
tunnel, which made the stop look like a collision bug at first. Reading
`bounce_ball` showed the box is three characters high, so the tunnel
needs three free rows. Four GAME OVERs with continues moved the map four
characters, and the level ended with its bonus at 243 columns, with the
ball still outside. An early draft of the Overview said the four shifts
carry the ball through; a self-check against the run corrected it.
Strassen's own comments (2024) explained the shift as his fix after
Mastertronic's testers got stuck. Past the map, the game reads its
events and code as blocks; `check_map_end` reads the wrong two bytes
and, even fixed, would have aimed 908 bytes past the map's end.

**Sample.** Seed 1214, 60 of 361 comments, an Opus 5.5 checker that
wrote none of them: 5 wrong in a detail, all corrected with the comments
that repeated them (`facts.md`). Over the mark; audit recommended.

**Play.** The whole game was ported to JavaScript in `port/src`, run in
lockstep with the game's code on the kit's C16 for nine sessions of
20,000 frames, one from each level and one past the map's end. The level
picker first credited its pokes to Plus/4 World; Plus/4 World gives only
the unlimited-balls poke, so the credit was removed from the page and
the code comments.

**The other tabs.** `reference/power.js` runs the game's own routines on
the kit's 6502 for the pages: the bounce, the sounds, each level's
screens and objects, and the shapes. `test_power.js` holds it to the
Machine. The sound tests took three tries. The jingle's recording first
ran on into the beep after it. Then a test from a fresh start showed
that `resume_play`'s beep at a level's start never sounds, because the
ball's first bounce takes voice 1 before the beep begins; the page had a
button for it, which became the level's-end beep. After a lost ball the
beep lasts three frames before the bounce cuts it, and the test now ends
at the bounce's first write.

**Reader review (75-review).** One reader, `claude-opus-5-5`, read every
tab at 1280 and 390 pixels and used every control
(`work/reports/reader-review.md`). What changed:

- The tunnel widget's GAME OVER buttons drew the map without the ball.
  Each state now draws the ball and its box against the red brick, and
  the last says the level ends with the ball outside. The Overview's
  sentence that four GAME OVERs carry the ball through was corrected.
- The end-of-map check's aim (`$3FF0`, 908 bytes past the map) was added
  to Discoveries and to the leads; the opcode and events sentences were
  rewritten; the heading now says the game reads past its map.
- The nine-levels table lost its address columns, its level 6 window
  now reaches the END sign, and "support" for nine levels was dropped.
- The missile pictures were outlined; the claim that the pair shows only
  on level 8 was checked against the events and kept to "level 8 is one
  place".
- Levels: drops are marked where they fall, the closest pairs of one kind
  are named, and each table column and key carries the object's picture.
- How it works: a timeline of the jingle alone and with bounces on one
  frame axis; the notes named; the 2,916 coincidence explained; the
  subtitle limited to the map; the beep sentences and "wide pixels"
  clarified.
- Overview: the Purple Turtles sentence, the inlay's "then" marked
  [sic], and the fill's cell given without a second numbering.
- Play: the caption's panels swapped, the Plus/4 World credit removed.
- facts.md: the empty error-rate heading filled, the `resume_play`
  entry corrected in place, and the shared `$7B`, the 76-frame first
  unit, the jingle at frame 60, fire first at GAME OVER, the fill's
  cell, the landing search and the `$3FF0` aim added.

What was left, and why:

- A drawn keyboard grid for the cheat keys: a sentence now explains the
  grid; a picture would give a minor point a whole widget.
- Drawing the leftover routines: their pictures would be the same as the
  ones the game uses, so the text says what each does instead.
- The block numbers at 390 pixels: the outlines and colours carry the
  point; the numbers are for wide screens.
- The BASIC line `0 SYS5751` and the monitor save in Strassen's notes:
  loader details, kept off the pages.
- What follows the tenth level: not traced; in `TODO.md`.
- The banner went when the tier was set.

## 14 December 2026, Opus 5.5: Skip to the tunnel

Aaron asked for a skip on the Play tab to the place with the tunnel. A
poke that starts the map part way into level 9 would also have to move
`level_cols`, which `scroll_in_screen` zeroes at every level's start, so
the skip plays the level instead. A search held the stick from one
bounce to the next and searched depth first on the game's own code,
from saved states of the kit's C16. A beam that kept the furthest states
stalled where a meanie drops in as the screen scrolls; the depth-first
search with states met before skipped got past it in seconds. A first
target, level_cols 232, left the ball on the platform before the
staircase, where right held stops it against the second step at 236, not
in the tunnel's mouth; the run now ends at 239.

## 29 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.

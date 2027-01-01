# Vermin — agent history

How the understanding of this game developed. Reference files state what
is true now; this file is the story.

## 1 January 2027: orient, annotate, coverage

- The kit's machine ran MT-03 at once. Lighting one cell bit at a time
  gave the map of the 67 shapes.
- A player with perfect hands, written by putting the man under each mole,
  avoided the 999 wrap at first: it compared scores and saw 0 as a loss of
  999 points. Compared modulo 1,000 it went past it.
- The helper that starts a game returned before the program had cleared
  the score, so the first tests of the wrap and of the stretched step set
  a score that was then wiped. Half a second's run after the button is let
  go fixed it, and both tests were run again.
- A script that runs each comment's figure caught four lengths that had
  been worked out by hand and were wrong, before the sample.

## 1 January 2027: the sample

- The sample of 60 (seed 20270101) went to claude-fable-5-2. It found 5
  wrong in a detail: the looks at the buttons in a tick are 7 and 5, not 6
  and 4; the two ways through escape_tune's count differ by a cycle;
  check_strike runs after every set_step_length, not only at a new step;
  the test pad alone also starts a game from the clock; and draw_picture
  sends the H1 half first. Outside the sample it saw that the man's places
  0 and 1 were the wrong way round in the drawing code's names, which was
  the worst mistake in the listing. Each was run on the machine
  (`work/tools/settle.js`) and corrected.

## 1 January 2027: the pages

- The run built no Play tab: a playable copy of a Nintendo game was left
  out by choice, and the contributor agreed. In its place the pages show
  films: the real program recorded as it runs, its pictures and sounds, from
  button presses alone.
- The player with perfect hands wrote into memory, which proves nothing
  about what a person can do. A second one that only presses Left and
  Right went past 999 in both games without a miss when its presses were
  20 ms long, and lost its third miss at 917 to 973 with 40 ms.
- Sweeping the stretched step over ten scores, instead of the one where it
  was found, showed it at 700 to 899 points as well.
- The page's digits were written from a common shape of the 7, and the
  chip's 7 has the upper left bar too. A picture of 997 that did not read
  back as 997 showed it, and test_rules.js now draws every digit.
- There is no Levels tab: every game is the same garden.

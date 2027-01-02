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

## 1 January 2027: the reader review

- claude-fable-5-2 read the five pages at 1100 px and at 390 px with
  touch. Its main finding held: Discoveries said the middle mole comes
  only from a pick of hole 1, and a busy hole 5 or 2 leads there as well
  (1,587 of 2,789 came from a pick of 1, 807 of 5, 395 of 2; its figures
  counted again on the chip).
- Also fixed: "step" meant two things in the section on the late move, and
  a second film now shows the count running on to 49; the test contact
  has a film and the Game A it starts; a guess about the unused click is
  gone; the power-on screen and the setting of the time have a film; the
  Overview says how a game starts; the charts' words are larger on a
  phone; every arm and hammer on the Graphics tab has a name of its own;
  an escaped mole in the first demonstration walks home.
- Changed from its wording: it counted the rows of Game A's and Game B's
  busiest waves as 6 and 12 moles. On the chip's own order it is 7 and 13,
  because the last mole of the wave before joins on.
- Left: the 67 shapes keep their plain list, with no picker beside it.

## 2 January 2027: the audit

- Three fresh checkers (claude-fable-5-2), one after another, read all 326
  comments and the claims in facts.md. 51 comments changed, and seven
  labels, such as copy_three_rows, which copies one row.
- One finding reached a page. How it works said that while one button is
  held the other does nothing. With both held the man stands still, and
  as one is let go he steps towards the other. Tried by presses in seven
  orders before the page was changed.
- The first wave is 9 moles in Game A and 3 in Game B. The page had the
  numbers the program stores, 10 and 4, which are one more.
- The counts of 20,000 moles had come from a helper that wrote the man's
  place into memory. They were made again by button presses alone.
- A new sample of 60 after the audit found 3 wrong in a detail. One of
  them, on button_flags, was wording the audit itself had written.

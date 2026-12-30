# Flagman — agent history

How the understanding of this game developed. Reference files state what
is true now; this file is the story.

## 21 December 2026: orient, annotate, coverage

- The kit's machine ran FL-02 at once with MAME's wiring (R3 the buttons
  1-4, R4 Time, Game B, Game A, the pad on beta). Lighting one cell bit at
  a time through draw_screen gave the segment map in a few minutes; MAME's
  SVG has 41 shapes, among them a leftmost digit that is only a "1" and a
  colon.
- The first guess at Game A, that the sequence came from a seed and was
  built again each round, was wrong: a watch of the cells showed the
  "unused" rows 1-3 being read through a computed jump, and get_flag
  turned out to store two flags a cell. Mapping get_flag over every
  position from 0 to 99 showed positions 60-99 reading the cells of 0-39
  through a table; add_flag writes nothing there.
- A first player that pressed the recorded flags missed at random. Two
  causes, both in the player: a flag drawn for an instant before the real
  one, and presses made while a tone played, which the program does not
  read. Pressing only once the program is back in its input loop fixed
  both, and the player then played rounds of 100 flags.
- A long run seemed to stall at 20 points; it was the player again, not
  the game.
- Coverage came to every instruction but one fall-through and the page
  ends, once the phases lost each game on purpose, held and bounced the
  buttons inside the debounce, and loaded a saved game at 20 to set the
  score to 58 and 98.

## 22 December 2026: the sample, the port, the pages

- The sample of 60 (seed 20261221) went to claude-fable-5-2. It found 7
  wrong in a detail: two comments named routines that do not exist, one
  had the LAX rule the wrong way round, one counted 13 columns where
  there are 12, one said show_best is entered with the tens in A, one
  said clear_row starts at column 12 for every row, and the mode cell's
  note had bit 2 and bit 3 too narrow. All held; each was corrected with
  the other comments that said the same, and a search for names in the
  comments that match no label found six more, corrected too. The checker
  also found that Game B's tone after a right press is chosen by the
  button's bit; it went into the listing and Discoveries.
- The port was written routine by routine on Ball's pattern and passed
  its first lockstep session at once; the sessions after it found only
  faults in the scripted players (a player that held its button through
  score_100's reset of the held bit, a hold option that let go too soon).
- Writing Discoveries, the claim that holding a button stops only Game B
  was tested on the port: Game A's bars stop too. The page and the notes
  were corrected before the review.
- A reference picture of the fanfare showed the bars not changing: the
  comments had said three bars run out. score_100 sets the count after it
  draws, and nothing draws it again; the comments now say so.
- test_speed.js first compared the port and the chip to the cycle and
  failed by up to 109: the port is looked at between its blocks and the
  chip between instructions, and a clock second falls in different bars.
  It now compares the middle bars, the shortest of them, within 2 cycles,
  and leaves exact time to the lockstep.

## 22 December 2026: the reader review

- claude-fable-5-2 read the five tabs at 1100 px and at 390 px with
  touch, in the Mac's Chrome (Playwright is not installed here). Its main
  finding held: the Play tab ran the port from checkpoint to checkpoint,
  and Game A's show has none, so a person never saw the flags to copy.
  The page now runs the port a block at a time (runFor) and draws as it
  goes.
- Its other findings were fixed: the flag raised after a game stays up
  after release, and the redrawn bars then count the minutes to the clock
  (checked on the chip); the fanfare button plays for 2.5 s; How it works
  01 no longer lights a box, and its round count is right; the miss alarm
  has a player; holding Game A or Game B for the best score is on a page;
  Game B's note bug is told with the flags numbered one way; Discoveries
  07 lost its guess and explains latches and the empty pages $18-$1C;
  MAME's "only works after power-on" is set against the code.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.

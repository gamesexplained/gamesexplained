# Ball — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 16 December 2026: orient, features, the annotation

- Ball's driver block has no R rows: its last row of buttons is wired to
  ground (MAME's `inp_fixed_last`), so the server's buttons are
  `GND.K1` to `GND.K4`, and right and left are alpha and beta, active
  low. It booted at the first try.
- Sources: the Super Mario Wiki, Wikipedia and Nintendo's Iwata Asks on
  the Club Nintendo reproduction, read with curl because the fetch tool
  refused the interview's certificate. The interview's "we made the
  game's judgment a little loose" became the first thing to look for in
  the code.
- The segment map came from flipping cell bits before a whole drawing
  (from draw_screen's start to after_draw). Stopping part way, before
  the second write_row, showed H1 and H2 mixed. The ball ladders on
  pages $04-$07 then gave every place of every arc.
- A first reading of LB was wrong: LB 0 to LB 3 reach column 0, not 8
  (`gnw-reference`, "LB x sets ... bit 3 also set if either is"), so
  LB 1 is $10, the inner ball, not $18.
- Pages $1B and $1C, which a first coverage run never reached, are the
  Invincibility pad's copies of the catch tests, reached by a TR after
  COMCB; a run with the pad held at power on reached them.
- The first coverage run's test for a game over read pad_flags bit 2,
  which after_draw clears straight after a CRUSH, so a game at 5,000
  points seemed never to end. Testing for a ball in a CRUSH place fixed
  it.

## 16 December 2026: the sample, the port and the pages

- The sample (seed 20261216, claude-fable-5-2) found 8 of 60 with a
  wrong detail. The one that mattered: step_due's comment said the pass
  count "meets the period on the way", and the checker showed that with
  the period at 15 a catch jumps the count from 14 to 16, so the step
  waits until 31. A test on the chip confirmed it (2,583 against 5,578
  cycles), and it became the first Discoveries section. Two other
  findings were pitches measured from the first edge to the last, which
  the routines' cycle counts give exactly.
- `IDIV`: the kit's reference said it clears the low 9 bits; the time's
  setting repeated a held button exactly every quarter second, which only
  fits MAME's code (`m_div &= 0x3f`). The reference is corrected.
- The port (`port/ball.js`) was written routine by routine from the
  listing and agreed with the chip in lockstep at the first run. The
  lockstep needed an input for a grounded row of buttons (`always`),
  and a `check` hook so the test compares the screen as well.
- The pages carry the port's files through `port_pages.py`. The catch
  widget first counted passes for its slider, which reset at every step;
  it now counts time, and agrees with the chip: caught at 0.70 s, too
  late at 0.75 s.

## 16 December 2026: the reader review

- claude-fable-5-2 read the five tabs at 1100 and 390 pixels
  (`work/reports/reader-review.md`). What changed: Discoveries 04 now
  compares the games in catches, where both have the same speeds, and
  the How it works chart says Game B's line lies under Game A's; the
  period-15 bug gives one set of figures, the count's path and how
  narrow the window is; "on the real unit" became the program's speed,
  since MAME's model of a chip not decapped sets it; the kit's history
  and the tests' narration left the Discoveries tab; turn_ball is shown
  as a table; the trail opens at 390 points and says which shapes are
  one ball, without the guess at why; the catch demo gives its timeline;
  even_out says why a pass must take the same time; the wrap past 9999
  sends Game A back to its slow start (checked on the port); the Play
  tab mentions the best score, and How it works a press ignored while
  the other button is held.
- Left: "87 bytes" stays (56 at $06C0-$06F7 and 31 at $0700-$071E; the
  reader added the listing's records, which include the filler); the
  interview's smaller claims stay on the Overview with their page links.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.

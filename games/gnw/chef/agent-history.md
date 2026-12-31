# Chef — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 3 December 2026: orient, features, the first annotation

- The unit at first never left the power-on screen. power_on waits at
  $03D0 while beta reads low, and Chef's driver block names no B port;
  MAME's SM510 core reads an unconnected B as 1 (`sm510base.cpp`,
  `m_read_b(*this, 1)`). Wiring beta "low" with no button fixed it.
  Alpha, the Infinite Lives pad, is active low and also waits at $03CA.
- Chef shares no code with Fire, Parachute, Octopus or Popeye: an 8-byte
  search over the four ROMs matched at most 12 bytes, on page $1C.
- The segment map came from flipping each cell bit before the drawing
  and comparing two full drawings (one drawing copies H1 and then builds
  H2, so stopping after one showed both halves alike). MAME's SVG draws
  all 72 segments.
- First readings that were wrong and were fixed before they reached a
  note: the best scores' rows (Game A is $20-$22, not $30-$32), the
  columns' order (column ($2A) 1 is column 3 and 2 is column 2), and
  which way the carry runs at timekeep's $04F8 (minute_flag runs once a
  minute, not once a second).

## 3 December 2026: the coverage run, the sample, the port and the pages

- A look-ahead player (`work/tools/auto.js`, on copies of the chip)
  reached 999 in Game A with no miss, and with it every instruction but
  the pages' last bytes, power on's two waits, a score equal to the best
  and a few paths around Time held. Four notes still said "never ran"
  from the first, random run; the sample's checker found one, and the
  rest were found by checking every such phrase against the last run.
- The sample (seed 20261203, claude-fable-5-2) found 6 of 60 wrong; all
  are corrected, with the beliefs behind them searched for elsewhere.
- The port was written routine by routine from the listing in three
  files (`work/pages/port_head.js`, `port_p0.js`, `port_p1.js`). Its
  first lockstep run agreed for 19,077 checkpoints, 143 s of the chip,
  and parted at a TG: the port counted the instruction's cycle before
  reading the 1 Hz flag. With TG, DTA, IDIV and ATR applied before their
  cycle, every session has passed since. Writing it found show_end's test
  of the alarm's setting read the wrong way round in the notes.
- The segment extractor from Fire found 11 of 72 segments in Chef's SVG,
  whose titles sit on paths and whose layers are translated; it now takes
  both.
- The kit's server now reads an unwired alpha or beta as 1, as MAME
  does, so Chef boots without a dummy button on beta.

## 3 December 2026: the reader review

The reader (claude-fable-5-2, `work/reports/reader-review.md`) found
eleven weaknesses and four leads missing from the list. Fixed: the
Discoveries tab now has figures from the replay for the landing, the
start's three chefs and the held sausage, the coin flip's eight answers
with what a yes and a no do, and the speed curve; the cat's rule (a no
holds the fork out, five answers in eight) is on How it works 01 and 10;
the captions name the fish, which is what falls in the recording; the
replay's readout names food 1 where Game A passes food 4 over; the
speed widget gives seconds; the alarm's kettle and steam are drawn and
the steam's half second stated; the demo's fallen food is described in
How it works 15; the heading counts seven buttons; routines are linked
to the Source tab, and Discoveries sections have anchors; Graphics keeps
its screen in view on a phone; the Play tab's sentence on the computer
player is rewritten. Of the missing leads, the demo's cat at every step
and the alarm's 12:00 PM are now on How it works, and the demo's catch
without the extra wait is in `facts.md`. Left: How it works 07's food
names stay "like a sausage" and "like a shrimp", since no source names
them.

## 30 December 2026: the Sound tab

The sound section moved from `index.html` to a `sound.html` of its own,
with the text and the players unchanged. Links to the old addresses are
redirected in `game.json`.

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

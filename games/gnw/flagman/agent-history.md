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

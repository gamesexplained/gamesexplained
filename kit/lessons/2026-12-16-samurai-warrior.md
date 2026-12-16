## 0.0.392 · 2026-12-16 · Samurai Warrior (Commodore 64) · air with Claude

- To make a game routine run in a test (an event given, a counter
  printed), stop the machine at a pass of the main loop, save the
  registers, call the routine and put the registers back. Samurai
  Warrior's first try pushed a return address and jumped instead. The
  main loop resumed with A changed at its pass check, its frame count
  read as a large number, and it ran many passes in one frame. The test
  then showed the atonement following the child's thanks, and a
  Discoveries section was drafted on that. With the registers kept, the
  thanks cut the atonement short, the opposite.
- An explanation of a bug is checked by a second case that it predicts.
  Samurai Warrior's first stream takes the last karma with no game over,
  and the page said the order to atone is lost because Usagi listens for
  nothing while his stream script runs. That predicts the same for a ryo
  taken at 1 karma, whose script also runs while he listens for nothing.
  Given at 1 karma, the ryo ended the game. The test is made at the
  figure's next step: the ryo's script ends in the step it starts, and
  the stream's holds a pose first.
- A value in a table of starting values can be replaced before it is
  ever seen. Samurai Warrior's table of each kind of figure's health gives
  Usagi 6, and the page said so; the code that starts a game sets 9, and
  the screen shows nine blocks. Read such a value live at the moment the
  page describes, not from the table.

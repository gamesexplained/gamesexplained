# The Great Escape — TODO

Tier: **platinum**. Coverage 100 %; the Play tab is the whole game,
ported and run in lockstep (`facts.md`, live tests).

## For Gold (a human pass)

- Every section of How it works, Discoveries, Map and Graphics read and
  edited by a person; `copy` is `agent-draft`.

## Recommended

- An audit of the listing: the sample of 60 found 8 wrong (13.3 %, 95 %
  interval 6.9 % to 24.2 %), all corrected, most in a detail such as a
  routine's name or a range. An audit on another proven model would
  find the rest of that kind.

## Leads not on the pages

Each needs play reached by input alone before it can be a Discovery
(`facts.md`, corner cases):

- A key used again at its open door pays +10 morale and 50 points each
  time; the uniform put on again pays again.
- The lockpick at an open door spends 255 passes.
- A clipped searchlight loses its top row in column 0 (`$AED9`): seen in
  lockstep with random input; needs a picture.
- A stove or crate pushed facing direction 2 jumps to the end of its
  slide (`$B0A9`).
- Map row 0 is bytes of the tile bank: can the hero get there?
- David Thomas's graphic glitches (front-facing guards drawn two bytes
  off; a dog frame 15 lines against 13): candidates for a note on the
  Graphics tab.

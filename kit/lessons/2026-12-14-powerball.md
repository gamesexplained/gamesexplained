## 0.0.381 · 2026-12-14 · Powerball (Commodore 16) · air with Claude

- A gap that looks wide enough for the player is measured against the
  box the collision code tests, not the picture. Powerball's ball is
  drawn two characters high, exactly as high as the tunnel at the end of
  its last level, so the place where every player stuck looked like a
  collision bug. `bounce_ball` tests the cells around a box three
  characters high, so the tunnel can never be entered. Reading which
  cells the collision routine tests, and drawing that box on the page
  beside the picture, settled it.
- A designer's account of how a fix behaves is a claim to test to its
  end. Strassen wrote that each GAME OVER moves the map on "so eventually
  you can get past a screen". Four continues at the tunnel did end the
  level, but by the column count reaching its end while the ball stayed
  outside: the ball never went through. A first draft of the page
  repeated the designer's reading; running the four continues and
  watching the ball corrected it.

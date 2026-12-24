## 0.0.412 · 2026-12-23 · Pitfall II: Lost Caverns (Commodore 64) · chunkypixel with Claude

- **A routine called inside a loop can change the loop's index.** The
  game's loop over its five bands of creatures calls the routine that
  starts a change of screen when the rat pushes Harry off it, and that
  routine loads X with the screen's column and leaves it one higher. The
  loop's DEX then goes on from the new column, not from the band it was
  on, so for that frame some bands move twice and one takes the rat's
  shape. A port that keeps its loop index in a variable of its own runs
  every band once, and reads as right. When porting a loop that calls a
  routine, list the registers the routine leaves changed and carry any
  the loop counts with into the port. The routine-by-routine test, run
  on states with the rat at the edge, showed it at once; the whole-game
  lockstep met it only after thousands of passes.

## 0.0.415 · 2026-12-24 · Buggy Boy (Commodore 64), Play · chunkypixel with Claude

- **A branch that skips a load leaves the register with its last use.** The
  road drawer jumps past the `LDX` that fetches the row, and goes on with
  a pattern's number in `X`. A port written with named variables reads the
  right row and draws a different edge. Where two paths join, check what
  each register holds on both before giving it a name.
- **Look for the interrupt that never returns.** Buggy Boy ends a race from
  inside its raster interrupt and leaves the main program half way down a
  row. Lockstep cannot match the bytes of the row under way. List what the
  drawing writes, let only those differ at the next checkpoint, make them
  equal, and go on.
- **Name an object from what it does, by running it.** The other vehicle
  had been annotated as part of a structure, its place across the road
  taken for a height. The port had to move it, and that settled it.

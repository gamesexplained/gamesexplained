## 0.0.377 · 12 December 2026 · The Great Escape (ZX Spectrum) · air with Claude

- A random number routine that reads its numbers from the program's own
  bytes (code, tiles, a table) is not uniform. Count the values its
  callers actually use, the bits they keep, over the bytes it reads,
  before calling any choice random. Here the low three bits of the 256
  tile bytes it reads gave one value once and another 66 times, so one
  place in eight of every group was almost never chosen.
- For every routine that pays points or morale, find what stops it
  paying twice. Here a key used again at its door, already open, and the
  uniform put on again after dropping it, each paid the full reward
  again, because the routines test where the hero is and not whether the
  step was taken.
- Build a forced moment for a lockstep scenario the way the game's own
  code builds it. A scenario that wrote the uniform's sprite set without
  putting the uniform in the hero's hands tested a state play never
  reaches (the game ties wearing to holding), and so hid what the hero
  holds after the gate: the papers and the uniform, a sum the escape
  routine punishes. Set a state through the routine that sets it in
  play, or set every byte that routine sets.

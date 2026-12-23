## 0.0.413 · 2026-12-23 · Uridium (Commodore 64), Play · chunkypixel with Claude

- **Compare a port's memory at every checkpoint, and not only at the main
  loop.** Uridium's bonus chamber runs for hundreds of frames between two
  passes of its play loop. The port's countdown there never moved, and the
  comparison at the next pass came after the screen and the counters had
  been written over. Compared at each checkpoint (the lockstep's
  `compare()`, called from `timing`), it stopped on the first wrong byte.
- **A byte's new value is what the array holds, and not what the
  expression gives.** In JavaScript `++M[a]` on a byte of 255 gives 256,
  and `const c = M[a] = x - y` keeps a negative number. Both read as right
  and fail once in 256. Read the byte back.
- **Count a rate from the moment the loop starts.** A count of 382 passes in
  400 frames, taken from a snapshot of the launch before play, had been
  written up as a game that drops frames.

## 0.0.415 · 2026-12-24 · Hunter's Moon (Commodore 64), Play · chunkypixel with Claude

- **Record which bytes the interrupt writes and the main program reads before
  porting either.** Hunter's Moon flies the ship in its interrupt and builds
  the world in its main loop. One run of the game with the reads and writes of
  each kept apart listed the fifty or so bytes they share, and the port read
  them through `irqByte` from its first line. The title and most of a game
  were in step at the second attempt.
- **Follow the register a loop counts in through every routine it calls.** A
  routine here draws a digit and leaves X changed, and two loops that call it
  go on from the new X, over the bytes after their tables. Read routine by
  routine, each one looks right. It came out only when the lockstep forced
  hits on a bonus round, which random play had never reached.
- **Count a handler's cycles one by one where its writes race the beam.** This
  game sets a panel's sprites seven lines before they show. Charged its mean
  cost, the page wrote them 30 cycles late and showed two of the eight, with
  every byte of memory in step.

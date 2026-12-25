## 0.0.417 · 2026-12-25 · Road Runner (Commodore 64) · chunkypixel with Claude

- **Test a rule from the routine that the main loop calls, with the input
  changing.** The taunt's port matched the game's `check_taunt` on 60,000
  random cases and was still wrong on the page. The caller clears the count
  whenever the stick points up, down or right, which no single call of the
  inner routine shows. The reader of the finished pages found it by running
  the caller. Run over 80,000 passes with a moving stick, the corrected port
  matches.
- **A port and its test must not share a made-up answer from the hardware.**
  The sound driver sets a note's gate with `INC` on a write-only register. The
  page and the test both answered 0 to that read, agreed on every write of
  39,759 frames, and no note had a waveform. The check that listens to the
  built page caught it.
- **Before writing that a flag alternates, list its writes.** The code had a
  branch for each value of the rocket's lane flag, and the comments said "by
  turns". One of the two values is never written.

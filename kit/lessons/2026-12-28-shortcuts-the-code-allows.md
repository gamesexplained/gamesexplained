## 0.0.422 · 2026-12-28 · Doctor Who and the Mines of Terror, Rambo: First Blood Part II (both Commodore 64) · Aaron Bell with Claude

- **An ending can ask for less than the game says.** Doctor Who's exit by
  the TARDIS tests where he stands and that his hands are empty, and never
  whether the mission is done. The TARDIS that lands him passes both tests,
  so the game can be finished about six seconds after it starts. The listing
  was complete and every comment on the way was right, but nobody had asked
  what the ending needs. The exit stores a number that another routine acts
  on, so a search for calls to the ending does not find it.
- **Left and right together is an input too.** Rambo looks up his walking
  pictures by the stick's value in a table of 11 entries, and both
  directions make 12, so he is drawn with the wrong pictures. The scroll
  takes a request each way and carries out only the left one, so the map
  rushes past at more than four times his walking speed.
- **A script for the short table was not worth keeping.** A search of 535
  Commodore 64 listings for a stick value that indexes a table of fewer than
  16 entries took 13 seconds and flagged five places. Rambo's was the only
  real one.

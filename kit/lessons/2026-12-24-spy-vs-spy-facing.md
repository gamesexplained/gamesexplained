## 0.0.415 · 2026-12-24 · Spy vs Spy (Commodore 64), Play and Graphics · chunkypixel with Claude

- **Lockstep can't see a wrong start.** Both sides began from the same
  memory, built from the listing, so a white spy who walked backwards was
  identical on both for 400,000 frames. The player who reported it saw it
  at once. Hold the starting memory to something from outside the run: the
  checksums `media.json` keeps of the disk's files.
- **An address the listing leaves out reads as zero.** The test asked the
  game's table of facings (`$EA00`) which shapes play had mirrored. The
  listing has no record there, and `loadListing` gives zeros for what it
  has not, so all 66 shapes were turned where ten should have been. The
  Graphics tab had the opposite fault from the same cause: it took none of
  them as turned, and drew the black spy walking backwards.

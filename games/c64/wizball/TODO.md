# Wizball — TODO

Tier: Gold (100 % of 60,134 tracked bytes explained; facts, features,
listing and minisite built; copy `human-edited`: the steward, `air`, read the
Overview, How it works, Discoveries, Levels and Graphics tabs in December
2026 and the pages were changed from those notes).

## For Diamond

A Play tab that is the whole game: every routine ported to JavaScript and
run in lockstep with the game's own code, with `test_play.js` beside the
page (`kit/skills/core/70-minisite/play.md`).

## Open questions

- What the twelve bytes the initialisation copies to `$001D` are for;
  nothing traced calls them.
- The 16 bytes at `$0B32`-`$0B41`, the frame list at `$3C47` and sprite
  blocks `$4A`, `$4B`, `$63`, `$64` and `$7F`: nothing found refers to them.
- The one pixel on line 239 where the rebuilt frame differs from the
  emulator's (section 01).
- Whether the pipe copy's one-byte offset (`$831D`) shows in the tube
  sequence, and whether the finished level scrolls past in colour.
- Which of the special droplets the thresholds (`$A763`) make most often in
  a real game.

- Galway's driver source against the game's code (`$45B0`-`$5524`): the
  handler addresses drift by up to three bytes, so the revisions differ.
  Assemble `wizball.asm` and compare instruction by instruction with an
  image in `work/`; the routines at `$5AFF` and `$5F2E` are still to
  compare too.
- Why the source lists the bonus-stage bass tune at 200 Hz while the game
  plays it once a frame, and where tune K, End Of Bonus Level, would have
  played.

## Ideas for the page

- A Play tab: the Wizball's movement is ported and checked; the aliens'
  movement modes, the scenery bounce and the landscape scroll would make a
  playable level 1.
- A stepper for the watchdog: one frame of `$85` through the NMI, the
  bands and the check.
- The sound effects: the 26 records at `$3C5F` in a player of their own.

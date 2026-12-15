# R-Type — TODO

Tier: **Platinum**. Coverage is 100 % of the nine parts (123,218 bytes),
every item on the tape is answered in `media.json`, the listing's sample
is recorded, the minisite is built and reviewed, and the Play tab is the
whole game ported to JavaScript, held to the game's code by
`test_play.js` and the lockstep tests in `port/test/`.

## For Gold (and so Diamond)

- A human pass over every section of the Overview, How it works,
  Discoveries, Levels, Graphics and C64 version, and the Play tab's
  text: rewrite what reads as stock, cut what is dull, add what the run
  missed. `copy` is `agent-draft` until then.

## Recommended

- **An audit of the whole listing.** The sample found 10 of 65 comments
  wrong in a detail (`facts.md`, "The listing's error rate"), over the
  kit's mark. All 10 are corrected, with every comment that said the
  same, but the rate says more are left (`kit/CHECKING.md`).

## Leads that stay open

- Level 4's eggs. Pape wrote that the code that removes them was lost
  from his backups and rewritten in a hurry, and that its detection "is
  just a little bit off". The level's egg routines (l4_unshow_egg,
  $F3A3, and the after-routines that call it) are ported and in
  lockstep, but nobody has compared where an egg is hit with where it is
  drawn.
- Level 1 types 9 and 21 skip their second path: move 7 marks its sound
  played by moving the path number on. No visible effect was checked.
- Level 1's attack table from checkpoint 2 has no end mark; an entry at
  $F6E4 is left over; level 5 has a second copy of an entry at $E33E.
  Whether play ever reaches past them is not checked.
- Alien bullets that meet scenery read a slot byte (alien_slot_full).
  Scenery hits were rare in play and none stopped a bullet.
- The dropped attract mode (Pape). The string sweep finds no demo text
  and coverage leaves no code unexplained; a demo kept as data only
  would not show in either.
- Pape's frame times (4 or 5 frames, 7 or 8 on level 7) are measured on
  level 1 only (3.78 frames a pass). Levels 2 to 8 are not timed.
- Pape's printed source. His book shows pages of the Spectrum source;
  setting a page beside the listing on the C64 version tab, or on Source
  code, is a maintainer's call.

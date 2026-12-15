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
- Alien bullets that meet a boss part drawn as scenery ($DC-$F9) are
  tested as if the mark were an alien's slot (alien_slot_full). Check it
  at a boss: ordinary scenery ($FF) removes a bullet outright.
- The dropped attract mode (Pape). The string sweep finds no demo text
  and coverage leaves no code unexplained; a demo kept as data only
  would not show in either.
- Pape's frame times (4 or 5 frames, 7 or 8 on level 7) are measured on
  level 1 only (3.78 frames a pass). Levels 2 to 8 are not timed.
- Level 1's types 9 and 21 fly the path at $F219 three times where
  their records list it four (l1_move_7 moves the path number on to mark
  its sound played); level 2's boss part (l2_move_7) and level 8
  (l8_move_6) do the same. A Discoveries candidate: the flight as listed
  beside the flight as flown.
- `silence` ($8CC5) asks for effect 0 on channel 3 and then twice on
  the first silent channel, which is channel 3 again, so channels 1 and
  2 play on when a life is lost or a game starts. How it sounds in play
  is not checked.
- The ring laser's helper writes the pass counter plus $20 through BC
  ($9C3E) into the ROM, where it changes nothing. What the value was for
  is open.
- A shot alien can fly a path read from the ROM (alien_step_91a5); what
  the player sees is not checked.
- Level 8's boss is ended by the level's own routine at the tenth hit on
  the eye; no page tells it beyond the C64 version tab.
- How it works: one attack-table entry shown byte by byte, and the
  power-ups' pictures in their table (reader review).
- Pape's printed source. His book shows pages of the Spectrum source;
  setting a page beside the listing on the C64 version tab, or on Source
  code, is a maintainer's call.

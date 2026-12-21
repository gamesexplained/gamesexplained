# The Goonies — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Gold: Euan's pass over every tab on 8 November 2026 (copy
`human-edited`, steward unorig). Next is Platinum, which needs a Play tab.

## For Platinum

- A Play tab: every routine ported to JavaScript and run in lockstep with
  the game's own code (`kit/skills/core/70-minisite/play.md`), with a
  scene picker (`$12BC`) and an infinite-lives cheat (`$0BDA`-`$0BDC`).

## Open questions

- Scene 8: whether the wiki's fixed roles for the two Goonies come from
  the second Goonie's taller shapes (49-56, `$9D63`) against the scene's
  rectangles (`features.md`).
- Which tune, if any, is the film's song ("The Goonies 'R' Good
  Enough"): listen to the four on the Music tab.
- The start-up check at `$0800`: what comparing `$CF79` with `$CF99`
  was meant to catch.
- Where sounds 0, 8 and 19 are started: no `jsr start_sound` with those
  numbers was found; look for a sound number taken from a table or a
  variable.
- Why the L key turns a joystick a quarter turn.

## Ideas

- The U.S. Gold disk (`work/goonies-usgold.g64`) is a different build:
  2,144 of the 2,247 bytes at `$C029`-`$C8EF` differ, where this build
  keeps its tunes; the image's name calls its music new. Comparing the two builds' scene
  code would show what else changed.
- A frame rebuilt from memory: the scene pictures come from disk and are
  not in the listing, so it would need the packed pictures as data.

From the reader review of 21 December 2026 (left for a later pass):

- Kind 7 (Maps #map, Controls #joystick, Gameplay #jump): the pages call it a bar to hang from (up holds on, gravity stops, left or right jumps off); facts.md and the code at `$0E31` say only that it stops sideways movement at a ceiling. Trace it, record it in facts.md, and make the three pages match. Left as written because the Gold copy may rest on play.
- Gameplay #jump: "eighteen instructions that start a death" is in no note; record the search in facts.md, then give "no fall kills a Goonie" its own paragraph or a Discoveries entry, with the jump arc drawn.
- Gameplay #scenes: scene 5's two bones work in opposite ways (`s5_bones` `$E0B7`); name scene 3's vent that does not count and say an open vent's jet kills (`s3_vents` `$8E53`).
- Source comment at `$0000` (`cpu_port_ddr`) gives the start-up check a purpose that facts.md calls unknown; correct the comment or settle the question.
- Discoveries #small: say what each unused routine would have done, name the code that `$CF08`-`$CF78` copies, and show `unused_7F63` (166 bytes).
- Controls #keys: draw the turned stick and a Goonie walking the way the game reads it.
- Graphics #shapes: name each shape's owner in its caption (bird, Mama Fratelli...).
- F5: record in facts.md that `handle_keys` has no case for it.
- Music #effects: "plays on voice 3" with every voice free; say which voice `start_sound` tries first.

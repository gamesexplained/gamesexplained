# IO — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 21 December 2026, Opus 5.5, Silver run

- The G64 is a freezer backup. The loader shows a picture, then the
  frozen memory streams from tracks 19-29 EORed with `$D5`; the stub at
  `$09D0` resumes at `$6000`. Snapshots `entry.vsf` (hand-over) and
  `play-level1.vsf` (carrier launch).
- Annotated to 100 % in passes kept in `/mnt/project-files/io/ann/`.
- Wrong turn: `$D800`-`$DFFF` was first called sprites. Rendering the
  map after event `$FF` needed a second charset, and that is what it is:
  the guardian's characters, with sprite pointers `$7B`-`$7D` borrowing
  a few cells.
- Wrong turn: user labels at `$D000`, `$D400`, `$D800` and `$DC00` (the
  starts of the level graphics under I/O) made the listing print
  `sta level1_guardian_chars_80` for `sta $DC00`. The labels moved to the
  first byte each block's data actually uses; `symbols_export.py` then
  needed `--force` because labels disappeared.
- Zzap!64 says the mission starts again after level 4. A forced jump to
  game_won from the interrupt left the stack wrong; a checkpoint at
  `$61D6` with `$044A` = 0 and `$0453` = 3 reached the ending properly,
  and fire there ends the game.
- Sample 2112 (65 comments, independent Opus checker): 12 wrong, mostly
  swapped pairs (ship frames, jaw open/shut) and counts (16 pages, not
  15). All fixed with their neighbours.
- `site/lib/memmap.js` was removed upstream (#1302) after The Last V8's
  about-layout, which this one was copied from; its block was removed.
- Reader review (Opus 5.5, independent): 35 findings and 5 leads. Fixed
  the About tab's coverage and stale slot, a colour-only passage, a wrong
  smart-bomb rule, missing guardian rules (skull's smart bomb, level 3's
  volleys, level 4's firing rate), the carrier's path, unlinked names and
  test talk on the pages; enemies now drawn in the Gameplay table and
  shared shapes named on Graphics. Left: map event marks, animation,
  drawings of unused events and the shot glyph (TODO.md); three site-wide
  points for a maintainer. Settlement in `work/reports/`.

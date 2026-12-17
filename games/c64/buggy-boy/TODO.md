# Buggy Boy — TODO

The game is at Silver once the reader review is settled. Gold needs a
human pass over every section of copy (`AGENTS.md`, "Definition of done").

## Recommended: an audit of the listing

The sample of 60 comments (seed 1217) found 20 wrong: 33 %, with an
interval of 23 % to 46 %, over the mark. All 20 were corrected, with the
other comments that said the same thing, but the rate the sample found
holds across the rest of the listing. An audit of every comment, then a
second sample, is the next step (`kit/skills/core/60-verify`,
`kit/CHECKING.md`). The wrong comments were most often numbering slips
(an effect's number taken for a tune's), swapped pairs (near and far,
splash and wall) and sprite-byte arithmetic.

## Leads still open

- The arcade's second buggy: object type $1B (`start_type_1B`,
  `update_type_1B`, frames at `$A500` and `$A800`) looks like it. Trace
  how `update_type_1B` moves it, and watch one live (Levels lists where
  each course has them).
- Drawing improvements the reader review asked for and this run left:
  a C64 keyboard picture for the pause and abandon keys, the flag panel
  turning round, the road edge drawn both ways for
  `build_row_bend_unused`, the hill's recoloured cells, a section each
  for water, bridges and tunnels, a per-leg strip on Levels in place of
  the long tables, each course's own trees on the sprite sheet, the
  frame's regions marked on How it works 03.
- Points for air time and for driving on two wheels (arcade): none found
  in `jump_sequence` or the tip routines.
- Banked bends (C64-Wiki): no routine named for them.

## Questions for the contributor

- Who wrote the music? The C64-Wiki, the High Voltage SID Collection and
  Wikipedia disagree, and the game names nobody.
- Is there a scan of the C64 instructions? `links.manual` is empty, and
  the instructions would show whether the pause key and the abort key
  were documented.

## Ideas for follow-ups

- A Play tab: the road drawer (`$289C`) and the perspective table
  (`$913C`) are small enough to port.
- A Levels view that drives along a leg, placing each object at its
  distance.

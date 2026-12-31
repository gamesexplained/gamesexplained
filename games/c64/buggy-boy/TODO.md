# Buggy Boy — TODO

Platinum: a Silver whose Play tab is the whole game, held in step with
the game's own code (`test_play.js`). Diamond needs Gold too, a human
pass over every section of copy (`AGENTS.md`, "Definition of done").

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

- The Play tab's sound, by someone who knows the C64's: its writes to the
  chip were compared with the game's, and nobody has listened.
- Banked bends (C64-Wiki): none found; a bend moves only the road's far end (`bend_rows_right`).

- The bonus screen with 20 units of TIME or more left (`facts.md`): forced
  only, since a fair race that fast was never seen.
- The Overview says the first checkpoint gives 60 units; it gives 70
  (`facts.md`, "Timing"). Left for a pass over that page.

## Questions for the contributor

- Who wrote the music? The C64-Wiki, the High Voltage SID Collection and
  Wikipedia disagree, and the game names nobody.
- Is there a scan of the C64 instructions? `links.manual` is empty, and
  the instructions would show whether the pause key and the abort key
  were documented.

## Ideas for follow-ups

- A leg picker on the Play tab, to start at any leg of a course.

# Potty Pigeon — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: 100 % coverage, facts verified, the reader review settled, and
the Play tab a full port held to the game's code in lockstep
(`test_play.js`). Next is Diamond, which needs Gold: a person's pass
over every section of every tab, recorded in `game.json` (`copy`,
`steward`).

## Recommended

- An audit of the listing's comments (`kit/CHECKING.md`). The sample of
  60 found 9 wrong (15 %), all fixed, which is over the mark.

## Open questions

- What the unused sprite frames were drawn for: the snail (`$C9-$CA`),
  the man with a handcart (`$CB-$CD`) and the coin that turns into a 100
  points sign (`$ED-$F2`). A web search on 15 December 2026 found nothing
  on them.
- `$0DF2`, one byte of a house tile, differs between Cosmi's disk and the
  crack of Gremlin's release. Gremlin's own disk or tape would say which
  one changed it.
- Which voice the twelve notes at `$90B3` were written for.
- Gremlin's own 1984 release, as sold, for the Play tab's "as Gremlin's
  release plays it" switch to be checked against it rather than against
  a crack.

## Ideas

- A Play tab option that runs the attract mode, so the title tune's
  faster pace there can be heard beside the title's.

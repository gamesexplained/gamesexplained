# Sabre Wulf — TODO

Tier: **Platinum**. Coverage is 100 %, the listing's sample is recorded, the minisite is built and
reviewed, and the Play tab is the whole game ported to JavaScript, held to the game's code by
`test_play.js` and the lockstep tests in `port/test/`.

## For Gold (and so Diamond)

- A human pass over every section of How it works, Discoveries, Map and Graphics, and the Play
  tab's text: rewrite what reads as stock, cut what is dull, add what the run missed. `copy` is
  `agent-draft` until then.

## Recommended

- **An audit of the whole listing.** The sample found 16 of 65 comments wrong in a detail
  (`facts.md`, "The listing's error rate"), over the kit's mark of 2 in 60. All 16 are corrected,
  but the rate says more are left (`kit/CHECKING.md`).

## Leads that stay open

- The Spectrum 128's paging port: each keyboard read writes the half-row's byte to port `$FD`
  first, and two of those writes reach a 128's paging port (`features.md`, open questions;
  `facts.md`, "On a Spectrum 128"). The tape loads only in 48K mode, where the paging is locked,
  so ordinary play never meets it.
- Which of the inlay's creature names belongs to which picture: the code gives no names.
- The wolf's speed after it is held back can wrap from +$60 to $80 (`$A964`), which would turn a
  wolf running right into one running left. Not shown reachable in play.
- Whether every room can be entered, and so whether the game-over share can reach 100 %
  (`$9CC6`).
- The inlay's "temples": no graphic reads as a temple (`features.md`).

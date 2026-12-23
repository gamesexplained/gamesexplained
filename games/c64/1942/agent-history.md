# 1942 — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 23 December 2026: tools, boot, first snapshots

- vice-mcp v4.0.0 installed from the release; eight Ubuntu libraries
  unpacked into `tools/vice-libs` as `kit/c64/INSTALL.md` says.
- Fire was first tried on port 2, then port 1; port 2 starts the game. The
  route in `orientation.md` was then run again with port 2 alone.
- Web page fetches failed at first with an account usage limit. They worked
  a few hours later, and the sources in `features.md` were read then.
- `work/entry.vsf`, the hand-over at `$0A50`, is what the listing is made
  from. The older snapshots were taken in play.

## 23 December 2026: annotation, sample, pages

- A dispatch table was first read with its two bytes the wrong way round,
  which gave nonsense entry points. The interrupt chain gave the right order.
- The pause key seemed dead at first. It had been pressed during GET READY,
  when the game does not read it.
- The bug of the big bomber was found in the wave port: the port fired more
  often than the game until it copied the game's use of the Y register. The
  effect was then measured on the game's own code, with and without Y kept.
- The checker's sample (seed 19420, claude-opus-5-6) found 9 wrong details in
  85 comments. All nine were corrected.
- Three mistakes of the author reached a draft of the pages and were caught
  by going back to the code or the pictures. The wide gun was said to end
  with the stage; it lasts until a life is lost. The sprites at `$7B40` were
  called soldiers with rifles from a small contact sheet; drawn large, they
  are ninjas. Six stages were said to have a jungle; eight have.
- The first theory about `WILFA` and `KOKOTONI` was a cracker's greeting.
  Three Elite games carry the words, and Elite sold Kokotoni Wilf in 1984.
  The two sectors without a file then turned out to be the start program and
  directory of a Ghosts 'n Goblins disk.

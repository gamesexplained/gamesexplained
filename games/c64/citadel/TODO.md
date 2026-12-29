# Citadel — TODO

Tier: Platinum. Every byte is accounted for, the facts are verified, the
pages' demos are held to the game's own code by tests, and the Play tab is
the whole game, ported and run in lockstep with it (`test_play.js`). The
copy is an agent's draft.

## Recommended: an audit of the listing

A sample of 60 comments (seed 2212) found 7 wrong, 11.7 % (95 % interval
5.8 % to 22.2 %), over the kit's mark of 2 in 60. The 7 were corrected.
The reader review led to one more wrong comment, on `aim_homer`, and the
Play tab's port to two, on `change_level` and `enter_level`.
An audit checks every comment and samples again
(`kit/skills/core/60-verify`).

## For Diamond

- A human pass through the pages, section by section.

## Open questions

- What the cut pod, type 4, was meant to be. The diary might say: parts
  in Zzap!64 issues 38 to 45, and from 48 on, were not read.
- What bytes 6 and 7 of each level's header were for.
- Whether the cassette release leaves the clock running when the game
  starts. It decides whether its empty hatches send Destroyers.
- No manual was found, so the features come from the title pages, the
  review, and the diary.

## Ideas

- On the Play tab two of the C64's keys pressed within a tenth of a second
  count as one. Fire keeps its presses in order, and the keys could too.
- A route through a city, or the whole game, recorded and played from a
  button on the Play tab (`kit/skills/core/65-inputs`).
- A `codemap.json` recording of play, which no run has made.

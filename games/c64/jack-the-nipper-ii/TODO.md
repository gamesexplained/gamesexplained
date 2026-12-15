# Jack the Nipper II: In Coconut Capers — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: 100 % coverage, the listing sampled (14 of 70 comments wrong,
a weighted 20 %, every one corrected), the whole minisite with its reader
review settled, and a Play tab that is the whole game ported and held in
lockstep by `test_play.js`. Diamond needs Gold: a human's pass over the
copy, section by section.

## Recommended

- A full audit of the listing's comments on a proven model
  (`kit/CHECKING.md`): the sample found 20 % wrong.

## Leads left on no page

- The checkpoint copy can tear when the frame's interrupt moves Jack in
  the middle of the copy (Play's notes). Show it happening in play
  before it gets a section.
- What the random number's dependence on the carry alone means for the
  natives' throws and the fliers' turns (Play's notes).
- How often the game holds a frame because the map decoder is behind
  (`buffer_not_ready`, `$876A`).
- Turning from standing takes four frames (`$02CA`).
- Pattern 11's notes could be drawn on How it works' piano roll.

## Reader review items left

- Graphics, "Jack's every move": the moves stay behind a selector, one
  at a time, now drawn in multicolour.
- Graphics, "The screen": the water, mud and flame characters are drawn
  still; animating them from `animate_charset` (`$B962`) is open.

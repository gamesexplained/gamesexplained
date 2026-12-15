# Ancipital — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: platinum. Coverage is 100 %, the listing was sampled (85 comments,
23 wrong and fixed), and the Play tab is the whole game, held in lockstep
by `test_play.js`. Gold needs a human's pass over the copy, section by
section; Diamond is Gold and Platinum both.

## Leads (not on the pages, each with why)

- A best game with no rooms done reads 100 % (`check_best_score`). Shown
  only with the score set by hand: a real game needs more than the
  10,600 points the title starts with and no room done, which is unlikely
  in normal play.
- A slot freed with life left comes back as type 0's after-life
  (`run_creatures`, `count_down_life`). Seen only when set up by hand.
- What a reset does on a real C64 (facts.md, Open questions). In VICE the
  game freezes after fire, as the reset cleared `$D01A`.
- Room 6's type 5 carries item 15 (`$8F` in `type_item`), the only
  creature in the game that does, and its spawn period is 0. Whether it
  ever appears, and what collecting it does, was not traced to the end.

## Ideas

- Mark the seven keys and five goats on the Map tab's room pictures as
  well as on the map.
- A Discoveries section on the rooms that borrow other Llamasoft games
  (SHEEP IN SPACE, METAGALACTIC ANCIPITAL, YAK'S RETURN), once someone
  who knows those games can say what each borrows.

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
  (`run_creatures`, `count_down_life`). Seen only when set up by hand so
  far; the conditions may be ordinary play.
- What a reset does on a real C64 (facts.md, Open questions). In VICE the
  game freezes after fire, as the reset cleared `$D01A`.
- Item `$8E` is on a type in 16 rooms and seems to let a creature appear
  once a visit (the listing's comment on `take_goat`). Trace what it does
  in play.
- Room 30: a slot freed with life left (the lead above) may happen in
  normal play there. Play the room to see whether it does.

## Ideas

- Run `old_packer` on an unpacked sprite set and show that it packs it
  back to the bytes the game stores.
- Some creatures are drawn in black and cannot be seen on the black
  room (the Map tab draws them on grey). Which rooms, and whether it is
  meant, would make a Discoveries section.
- Draw the manual's master map beside the Map tab's, with its shaded
  walls, so the three shaded locks show.

- Mark the seven keys and five goats on the Map tab's room pictures as
  well as on the map.
- A Discoveries section on the rooms that borrow other Llamasoft games
  (SHEEP IN SPACE, METAGALACTIC ANCIPITAL, YAK'S RETURN), once someone
  who knows those games can say what each borrows.

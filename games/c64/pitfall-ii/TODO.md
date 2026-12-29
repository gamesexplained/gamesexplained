# Pitfall II — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: Silver (coverage 100 %, 15,410 bytes of code and data; one
sample of the listing checked, 65 comments, 13 wrong, all corrected; the
minisite built and its reader review settled), and a Play tab that is
the whole game, ported routine by routine and held in lockstep with the
game's code, with `test_play.js` holding the published page.

**Recommended: a full audit of the listing.** The sample (seed 20261203)
found 13 of 65 comments wrong in a detail, 20 % (95 % interval 12 % to
31 %), well over the mark of 2 in 60. The wrong ones were corrected with
every comment that shared their belief, but at that rate the rest of the
397 comments likely hold more. An audit, then a fresh sample, is the next
step (`kit/skills/core/60-verify`).

Gold, and with it Diamond, needs a human to curate the copy, section by
section.

## Leads not on a page

- The rat throws Harry onto the next screen when it passes x $8D even
  when it is not touching him (`move_creatures`): read from the code,
  not tried in the emulator.
- The higher jump (`jump_arc_high`, 33 pixels) in column 4 below view
  row 7: not tried in the emulator.
- `latch_hits` stores the first band's collisions in `$93`, which is also
  `taken_bits` for map row 28; row 28 holds no item, so nothing shows.
- A straight fall in a band with a floor moves sideways only once every
  128 frames, where the manual promises drift (`features.md`, differs).
- When the rat pushes Harry off its screen, `move_creatures` goes on
  from band 2 instead of the rat's band (`go_right` leaves X at the new
  column, `facts.md`, "The port"): for that frame band 2 takes the rat's
  shape and the bands between move twice or not at all. Found by the
  port and held in its lockstep; not seen on the screen.

- Lemon64 lists a 9/10 from Computer and Video Games and a 3/5 from
  Your 64. Neither was found in the scans searched on 21 December 2026
  (C+VG issues 38 to 42, Your 64 issues 4 to 10), so neither is on the
  Overview. A scan of the right issue would put them back.

## Questions for a person

- Is tune 3, the balloon's, "Sobre las olas", as on the 2600?

## Ideas

- A replay of a route from the start to Quickclaw, one band below the
  start screen (`kit/skills/core/65-inputs`).
- A start at any cross for the Play tab: a picker that runs a game from
  F1 faster than real time, sets the cross as touching it would, and
  lets the game's own float carry Harry there.
- A stepper for Harry's jump and fall over a piece of the map, showing
  the arc table and the 100-point landing.

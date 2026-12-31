# ATF: Advanced Tactical Fighter — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: Diamond (31 December 2026): Gold and Platinum both. The Play tab
is the whole game, ported and held in lockstep. The steward, air, curated
the pages: `copy` is `human-edited`.

## Labels to carry into a control file

These labels were added to `symbols.json` by hand on 31 December 2026,
and `listing.json` was rebuilt with them. A control file kept from the
run needs them before its next export: `flight_loop`, `view_address`,
`kind_start`, `approach_lines`, `target_symbols`, `choose_target`,
`hit_noise`, `missile_noise`, `cannon_noise`, `enemy_extra_growth`,
`land_move_costs`, `sea_move_costs`, `land_force_cells`,
`sea_force_cells`, `land_force_picture_list`, `sea_force_picture_list`,
`tune_flags`, `tune_order`, `check_code`, `pilot_rating`,
`effects_asked`, `aircraft_left`.

## Leads that stay open

- A Maverick whose target lies more than 60 degrees off its course
  veers away (`features.md`; `$A454`, `$A514`), read in the code; what
  the player sees of it was not observed.
- `$8105` shows a picture's top lines when the top of the view cuts it
  (`facts.md`, Graphics). In 193 saved moments of play only the runway
  light was cut; a recording that flies an enemy aircraft or a missile
  out of the top of the view would show whether a player meets it.
- A war that gives the enemy the first base (about 1 in 500): the ATF
  starts at another base; not flown.

## Article ideas

- The war left alone is lost in a few turns: a chart of turns to defeat
  by rating, from the port's war turn.
- How much a sortie's length feeds both sides' growth (`$CDAA`).

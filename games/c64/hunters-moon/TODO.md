# Hunter's Moon — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: Silver. Coverage 100%, 1,039 comments; the sample over the mark
(7 of 60), so an audit is the next step for the listing.

- An audit of the listing's comments by a checker on another model.
- The ending's saucers and stars animate; their frame tables and rate
  (`end_mux`, `$12D3`) are not yet read, so the Graphics tab shows stills.
- The bonus rounds are drawn as their workers' starting cells; running
  them through the game's code, as the Levels tab does for the levels,
  needs the bonus round's delays (`$9D18`) handled.
- Gold: a Play tab, a port of the game checked in lockstep against it.
- Article ideas: the ship as four layered hi-res sprites; cities as the
  paths of turning workers.
- From the reader review: a picture for the steering widget and the
  shot table's bricks; what each enemy and level flag does, with the
  game's own enemy pictures (`$8617`); labels on the character sheet; the
  gates drawn as their 3 by 3 block; the bonus rounds with the ship and
  circling; the music driver's test player run on the page; the SID
  filter, never written, on no page.
- The `system_enemy` comment was corrected outside the disassembler;
  re-apply `$827C` from the annotation batch before the next export. The
  same goes for `$2B9D`, `$3CD3` and `$802E`, corrected after the PR's sound
  check: effect `$16` cuts a voice off and plays nothing.

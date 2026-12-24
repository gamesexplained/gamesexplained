# Hunter's Moon — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: Platinum. Coverage 100%, 1,039 comments, and a Play tab that is the
whole game, held in step with the game's own code (`test_play.js`). The
sample of the listing was over the mark (7 of 60), so an audit is the next
step for the listing. Diamond needs a person to curate the pages
(`kit/style.md`).

- An audit of the listing's comments by a checker on another model.
- The ending's saucers and stars animate; their frame tables and rate
  (`end_mux`, `$12D3`) are not yet read, so the Graphics tab shows stills.
- The bonus rounds are drawn as their workers' starting cells; running
  them through the game's code, as the Levels tab does for the levels,
  needs the bonus round's delays (`$9D18`) handled.
- The Play tab's sound, by someone who knows the C64's: its writes to the
  chip are the same as the game's, and nobody has listened to it.
- The Play tab has the game's own starts (levels 1, 5, 10 and 16). A picker
  for all 128 levels would have to set the starmap's cleared nodes as
  playing there leaves them (`play.md`, "A level picker").
- What the overrun after a hit on a bonus round (`facts.md`, "Bugs") does to
  a round as a player sees it, and whether it is worth a discovery.
- Article ideas: the ship as four layered hi-res sprites; cities as the
  paths of turning workers.
- From the reader review: a picture for the steering widget and the
  shot table's bricks; what each enemy and level flag does, with the
  game's own enemy pictures (`$8617`); labels on the character sheet; the
  gates drawn as their 3 by 3 block; the bonus rounds with the ship and
  circling; the music driver's test player run on the page; the SID
  filter, never written, on no page.
- Comments corrected in `symbols.json` and not in the disassembler's
  project, to be applied there before the next export: `$827C`, `$2B9D`,
  `$3CD3`, `$802E`, and the 21 the Play tab's port corrected or completed
  (`agent-history.md`, "The Play tab").

# Hunter's Moon — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: Platinum. Coverage 100%, 1,039 comments, and a Play tab that is the
whole game, held in step with the game's own code (`test_play.js`). The
sample of the listing was over the mark (7 of 60), so an audit is the next
step for the listing. Diamond needs a person to curate the pages
(`kit/style.md`).

- An audit of the listing's comments by a checker on another model.
- The Play tab's sound, by someone who knows the C64's: its writes to the
  chip are the same as the game's, and nobody has listened to it.
- The Play tab has the game's own starts (levels 1, 5, 10 and 16). A picker
  for all 128 levels would have to set the starmap's cleared nodes as
  playing there leaves them (`play.md`, "A level picker").
- What the overrun after a hit on a bonus round (`facts.md`, "Bugs") does to
  a round as a player sees it, and whether it is worth a discovery.
- The SID filter, which the game never writes, is on no page.
- The pages rewritten on 26 December 2026 (How it works, Discoveries, Controls,
  Music, Levels, Graphics) have not had their reader review (`75-review`).
- Comments corrected in `symbols.json` and not in the disassembler's
  project, to be applied there before the next export: `$827C`, `$2B9D`,
  `$3CD3`, `$802E`, and the 21 the Play tab's port corrected or completed
  (`agent-history.md`, "The Play tab").

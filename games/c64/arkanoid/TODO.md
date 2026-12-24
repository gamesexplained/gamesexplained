# Arkanoid — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: a Silver (100 % coverage, `facts.md`, every feature confirmed,
traced or explicitly open) with a Play tab that is the whole game, held
in step with the game's own code (`test_play.js`). Copy is `agent-draft`.

## For Diamond

A human pass over the pages, section by section (`kit/START.md`, curating
a Silver game), the Play tab's text among them.

## Worth doing

- Try a Neos mouse on port 1 (`$FE86`, the `TAX` that replaces the port
  index).
- Count Doh's hits live (23 by the code).
- Play the title's drums on the Music tab too. The Play tab does, through
  the live queue in `site/lib/sid.js` with its `digi` level; the Music
  tab's player leaves them out.
- The Play tab's sound, by someone who knows the C64's: its writes to the
  chip were compared with the game's, and nobody has listened.
- The game has no `media.json`, which the kit asks of a Silver since the
  October run.
- Watch the Graphics tab's animations against the emulator, and the
  black sprites 0 and 1 over the Vaus, which were read from the code.

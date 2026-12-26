# Impossible Mission — TODO

Tier: Platinum. For Diamond, a human curates the pages section by section
(`AGENTS.md`, "Definition of done"); set `steward` to your login when the
pass begins.

Open questions (`facts.md`):

- The clock poke in `cheats.md` (`$D3`/`$D4`) is a candidate that
  was not tried live.
- Does the hang when the agent dies as a search begins (`facts.md`, "The
  Play port") happen in VICE and on a C64? It was seen on the kit's C64
  model only.
- What is the disk's file `5IM-CASS`, 41,361 bytes at `$0800`? Its first
  block is `main0800`'s, and it unpacks to the game's own program
  (`orientation.md`). Whether the fast loader reads the program from it or
  it is a second copy was not traced, so no page mentions it.

Article ideas:

- For Discoveries: dying as a search begins can hang the game. It turned up
  in the Play port's lockstep, but 90 tries in room `$1C`, with up pressed
  on each tick around the touch, did not repeat it (26 December 2026).
- A room picker on the Play tab, so a reader can practise one room.
- `media.json` has not been made for this game.

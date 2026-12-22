# A View to a Kill — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

**Gold** (8 November 2026). Next: a Play tab, for Platinum. Steward
unorig went through every tab, page by page, with the agent; `copy` is
`human-edited`. Silver since 30 September 2026 (the original disk from
8 October 2026, Domark's cassette from 15 December 2026): all five programs at 100 % coverage
(`python3 kit/scripts/parts.py games/c64/a-view-to-a-kill`).

## For Platinum

- A Play tab: for example a Paris chase with the police following the
  player's route, or a City Hall floor to walk. Each section is a
  separate program, so a level select is the menu the game already has.

## Open

- Whether a lap of 256 mine digits survives writing over `clock_tick`
  (`$1C20`, mine); the 14th digit stopping the clock was tried in VICE.
- The mine walkthrough traces the steward's 2021 recording; in the bottom
  corridor and near the right edge the match to the map is unsure and the
  model fills the walk. Whether a plank is ever needed is not known: the
  recorded play never lays one.
- Which release the cracked copy came from: it shares City Hall, the music
  pace, the locator and the restart with the cassette, but its Paris
  rules and mine pace match neither the cassette nor the disk.
- Whether the cassette shows a loading picture: the tape recording is
  needed to look (its turbo blocks were read for the listings, but what
  the screen shows while they load was not recorded).
- The review texts of Zzap!64, Commodore User and Your Commodore, which
  could not be read from the session.

## Done in the kit-update pass

- The chain of codes drawn on the Mechanics tab (`#code-chain`).
- The police following the player's turns, as a map widget on the Levels
  tab (`#police-trail`), checked by `test_police.js` against `police_ai`.
- Bond's figure after a drink (energy 128), run on the kit's 6502.

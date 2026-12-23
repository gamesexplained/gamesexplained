# Uridium — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Gold. chunkypixel curated the Silver section by section
(`kit/style.md`): the Overview standfirst and lede were rewritten and two
Discoveries entries that How it works already covers were cut; How it
works, Controls, Discoveries, Levels, Graphics and Music were read and
left as they stood. `copy` is `human-edited`, `steward` is `chunkypixel`.

## For Diamond

A Play tab taken to Platinum (`kit/skills/core/70-minisite/play.md`): the
game ported to JavaScript and run in lockstep with its own code. The map
builder, the Manta's movement tables and the wave records are already
ported or decoded (see Ideas).

## Open

- Measure the listing again: the first sample found 13 % of comments
  wrong, and the audit that followed rewrote 21; a second sample with a
  new seed would say what is left (`kit/skills/core/60-verify`).
- Which drawn obstacles the manual calls meteor shields and
  communications aerials (`features.md`, open questions).
- Entering initials in the hall of fame, played live rather than read.
- The difficulty poke `POKE 13470,n` (`cheats.md`), not tried live.
- Where the C64 side of the loader applies the key byte (`orientation.md`).

## Ideas

- A Play tab: the map builder, the Manta's movement tables and the wave
  records are already ported or decoded.
- A stepper for a fighter's path (`fighter_paths`, `$C648`), drawn over
  the map.
- The giant message as a scroller at the game's speed.

## Loading picture and tune

- A new section awaits the steward's pass: the cassette's loading screen, its colours
  cycling and its bar filling at the tape's pace, on the Graphics tab (section 05).

## The hall of fame's bug

- A new section awaits the steward's pass: Discoveries, section 07, the
  hall of fame that can put a lower score above a higher one, with a
  table to enter scores in.
- Other releases (the cassette, the compilations) were not checked for
  the same byte at `$181B`.

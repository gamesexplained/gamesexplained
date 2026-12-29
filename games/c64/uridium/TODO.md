# Uridium — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Diamond: Gold, and a Play tab that is the whole game, held in step with
the game's own code (`test_play.js`). chunkypixel curated the Silver section by section
(`kit/style.md`): the Overview standfirst and lede were rewritten and two
Discoveries entries that How it works already covers were cut; How it
works, Controls, Discoveries, Levels, Graphics and Music were read and
left as they stood, and were rewritten on 26 December 2026 (below). `copy` is `human-edited`, `steward` is `chunkypixel`.

## Open

- Measure the listing again: the first sample found 13 % of comments
  wrong, and the audit that followed rewrote 21; a second sample with a
  new seed would say what is left (`kit/skills/core/60-verify`).
- Which drawn obstacles the manual calls meteor shields and
  communications aerials (`features.md`, open questions).
- The Play tab's sound, by someone who knows the C64's: its writes to the
  chip were compared with the game's, and nobody has listened.
- The game has no `media.json`, which the kit asks of a Silver since the
  October run.
- The difficulty poke `POKE 13470,n` (`cheats.md`), not tried live.
- Where the C64 side of the loader applies the key byte (`orientation.md`).

## Ideas

- A Dreadnought picker on the Play tab, to start at any of the fifteen.
  Asked to wait by chunkypixel on 23 December 2026. A jump has to leave the
  game as playing there would: `level`, `next_level`, `wave_index` and,
  for a round past the fifteenth, `difficulty`, set in the player's saved
  state before `next_turn` loads it.

## The Play tab

Its copy awaits the steward's pass.

## The pages of 26 December 2026

How it works, Discoveries (but for the hall of fame), Controls, Levels and
Music were written again around scenes that run the game, and Graphics was
edited. All of that copy awaits the steward's pass, which Gold (and so
Diamond) rests on.

- Overview says the runway is at the Dreadnought's right-hand end. On level
  15 the ship ends half-way along the map, so "right-hand end" is true of
  the ship and misleading in play. Overview was left as it is.
- The listing's comment on `irq_bottom` says there is a status line below
  the playfield. There are two rows of stars; the switch is for the status
  lines at the top of the next frame.
- Whether paths 36 and 37, which no wave uses, deserve a line on
  Discoveries.

## Loading picture and tune

- A new section awaits the steward's pass: the cassette's loading screen, its colours
  cycling and its bar filling at the tape's pace, on the Graphics tab (section 05).

## The hall of fame's bug

- A new section awaits the steward's pass: Discoveries, section 07, the
  hall of fame that can put a lower score above a higher one, with a
  table to enter scores in.
- Other releases (the cassette, the compilations) were not checked for
  the same byte at `$181B`.

# Bomb Jack — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Bomb Jack", https://www.c64-wiki.com/wiki/Bomb_Jack, read 16 December 2026
- ZZAP!64 14 review, GameBase64 transcription, https://gb64.com/oldsite/gameofweek/14/gotw_bombjack.htm, read 16 December 2026
- The title scroller (title_scroll_text, `$3CB6`)

## Features

| Feature | Status | Where |
|---|---|---|
| Collect the bombs; the lit bomb scores double, and taking it lights the next | live | collect_bomb `$1D05`, light_orders `$3DAE` |
| Jump, higher with up held; walk in the air | confirmed | jack_controls `$17B7`, start_jump `$1993`, jack_rise `$19C5` |
| Tapping fire in the air holds Jack: five frames still, then the fall from rest | traced: read in the code, not timed live | jack_controls `$17E8` |
| B raises the multiplier | confirmed | take_bonus_b `$11FF` |
| P freezes the enemies; frozen enemies score | confirmed | `$1009`, end_power `$1149` |
| E gives an extra life | traced: round indexes 3, 7, 11 and 15, a roll below 10 of 256 each pass; not waited for live | maybe_offer_extra_life `$1107` |
| Fire-bomb bonus for 20 or more lit bombs | live (21 set by poke) | fire_bomb_bonus `$21D9` |
| Robots turn into other enemies at the bottom | confirmed | walk_robot `$246C`, morph_types `$338B` |
| 18 rounds on five backgrounds, then from round 4 again | live (every round's first screen) | next_round `$11C7` |
| High-score table with three-letter names | live | end_of_game `$0C00` |
| Six tunes and seven sound effects | confirmed (each run on the kit's 6502, test_music.js) | `$8400-$96FA`, play_sound_effect `$7E3E` |

## Beyond the documentation

- The fire-bomb bonus adds only its first BCD byte: 21 and 22 lit bombs
  add 20,000 (live).
- A frozen enemy scores by its slot, not by the figure it shows.
- Rounds 15, 17 and 18 reuse earlier rounds' tables, and after a P take
  their enemies from rounds 5, 2 and 1 (traced).
- Unused: "SIDE 2" panel text, the tune at `$8F25`, eight sprite frames,
  sound effects 1, 2, 4 and 5.
- The robots' speed test compares the BCD round with `$0B`.
- Sound effect 5 loads `$D40C` where a store was meant.
- Pushing into a wall, Jack cannot jump or stop a fall: walk_left and
  walk_right return before fire is read (traced; found by the reader
  review).

## Open questions

- Whether the wrong-round tables of rounds 15, 17 and 18 show in play
  (not played through to those rounds with a P).
- What "SIDE 2" was for.

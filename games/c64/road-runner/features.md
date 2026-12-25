# Road Runner — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Road Runner", https://www.c64-wiki.com/wiki/Road_Runner, read 24 December 2026
- Instructions of the compilation Arcade Force Four, https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0011483/ArcadeForceFour(MULTI-LANG).pdf, read 24 December 2026
- Arcade History, "Road Runner", https://www.arcade-history.com/game/2237/, on the arcade game, read 24 December 2026
- StrategyWiki, "Road Runner (1985)", https://strategywiki.org/wiki/Road_Runner_(1985)/Gameplay, on the arcade game, read 24 December 2026

No scan of the instructions that came with this disk was found.

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick in port 2, fire jumps | live | `read_stick`, `start_jump` |
| The Road Runner must eat; missing five heaps makes him faint | live | `dishes_left`, `runner_starves` |
| Seed scores more the longer you miss none | live | `score_seed` |
| Lemonade: a pause to drink, points | live | `drink_lemonade` |
| Mines, which you can hop for points | live | `touch_objects`, `end_of_level` |
| Invisible paint | live | `touch_objects` |
| Iron pellets and a magnet | live | `touch_objects` |
| Vehicles run over either of the two | live | `hit_by_vehicle`, `flatten_wile` |
| Boulders cost a life | differs | they daze him until Wile E. comes (`move_boulders`) |
| Cannons | live | `machine_starters` |
| Wile E. on a skateboard, rocket, pogo stick, and helicopter | live | `machine_starters` |
| A bonus when Wile E. falls into a crevasse | differs | he never falls (`wile_falls_unused`) |
| A question mark over Wile E. when you are painted (arcade) | differs | he looks around; the question mark is unused (`wile_has_idea`) |
| A short cut to the last level reached | live | `check_shortcut` |
| Clean-plate bonus rising by 5,000 each round (arcade) | differs | 10,000 on every level (`end_of_level`) |
| Extra lives | live | `add_score` |

## Beyond the documentation

- 16 levels, then THAT'S ALL FOLKS with a broken apostrophe.
- Sticking out his tongue at Wile E. for 60 passes scores 2,000.
- Two scenes of Wile E., a demo mode, a cannon that fires left, 14 sound
  effects, and 15 sprites that the game never shows.
- A burnt Road Runner hit by a vehicle turns orange.
- Level 10's list of objects has one mine more than its road.

## Open questions

- What are the tunes called? The title, the four landscapes, and the two for being caught sound like known pieces. The arcade game used the Sabre Dance, the William Tell overture, the Flight of the Bumblebee, and Trepak.
- What do the sprites at `$46` and `$FA` show? They look like a pot on a string and a burning match.
- Does US Gold's European release of 1987 have the same unused scenes and the same bugs?

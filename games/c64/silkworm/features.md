# Silkworm — features

What the game is documented to do, with verification status against the
binary. Statuses: **open** (documented, not found yet), **traced** (in the
code, could not be exercised), **confirmed** (in the code, consistent with
the emulator), **live** (observed directly), **differs** (the code does
something else).

Sources:

- Title screen and status lines of the game itself
- Zzap!64 49 (May 1989), pages 70-71, <https://archive.org/details/zzapp_64_issue_049_600dpi/page/n69/mode/2up>, read 24 December 2026
- Zzap!64 69 (January 1991), page 57, <https://archive.org/details/zzap64-magazine-069/page/n56/mode/2up>, read 24 December 2026
- Instructions of the ZX Spectrum version at games.speccy.cz, read 24 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Helicopter, jeep or both; a second player joins with fire | live | `title_screen`, `check_join` |
| PORT 1 HELI, PORT 2 JEEP for two players | differs | `ports_swapped`: the other way round on a fresh load |
| Jeep's gun turns, jeep jumps | live | `turn_gun`, `jump_steps` |
| Eleven waves, a boss after each | live | `level_end_at`, `start_boss` |
| Goose helicopter built from parts in the air | live | `task_goose` |
| Pods released, one per player | differs | one from the whole goose, two when broken early |
| Double fire and speed upgrades, points after that | live | `token_effect` |
| Mines leave a cloud that shields, or a smart bomb when shot | live | `run_shield`, `shoot_cloud` |
| Extra lives | differs | `extra_lives` is there and switched off by `extra_lives_off` |
| Ben Daglish soundtrack (Zzap!64 49) | differs | no music in the program or in any file on the disk |
| RUN/STOP pauses | live | `check_pause` |
| Best scores of the session | live | `jeep_top_score`, `heli_top_score` |

## Beyond the documentation

- A third boss, a green gun, a big helicopter and a sign for 10,000 points
  that never appear.
- Ten tokens make double fire permanent and fifteen the speed.
- The jeep's joystick decides the gunship's height.
- Players' gunfire starts a sound effect whose gate is closed.
- A bullet drawn half made can overwrite the program and stop the game.

## Open questions

- Did the cassette version have the Ben Daglish soundtrack that Zzap!64
  praised in May 1989? The disk examined here has no music on it.
- What does SILKWIND, at `$0806`, refer to?

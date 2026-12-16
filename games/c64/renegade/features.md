# Renegade — features

What the game is documented to do, with verification status against the
binary. Statuses: **open**, **traced**, **confirmed**, **live**,
**differs**.

Sources:

- Zzap!64 issue 31, November 1987, page 11 (review), read 16 December 2026
  at the Internet Archive.
- MobyGames, Renegade (Commodore 64 credits), read 16 December 2026.

## Features

| Feature | Status | Where |
|---|---|---|
| Wayne fights through the subway, the pier, the red-light district and a warehouse to rescue Lucy (Zzap) | live | levels 1-7, `$20`; `reference/stage*.png` |
| Bikers on the pier (Zzap) | live | level 2, `bike_spawn` `$B76A` |
| Women with whips led by Big Bertha (Zzap) | live | level 4, `bertha_grab` `$B527`, `bertha_charge` `$B5B8` |
| Blades on the warehouse forecourt kill at a touch (Zzap) | traced | `enemy_knife` `$B457`, damage `$FF` |
| The warehouse boss has a gun (Zzap) | live | `boss_shoot` `$B66C`; `reference/stage6-warehouse-boss.png` |
| "Six levels" (Zzap) | differs | seven values of `$20`: the pier is two (bikers, gang), and the rescue is one of its own |
| Joystick with keys (Zzap) | confirmed | `read_input` `$90EB`: joystick moves, `←`, `1`, `2` attack and jump |
| Flying kick | traced | `jump_handler` `$AD33` |
| Sitting on a floored enemy, punching | traced | `check_sit_on_enemy` `$AA52`, `sit_punch` |
| Collar grab and knee strikes | traced | `grab_collar` `$AB66`, `knee_strike` `$AE23` |
| Two-minute-fifteen clock, TIME OVER | live | `timer_reset` `$A07E`, `time_over` `$A4AB` |
| Bonus of 10,000 and an extra life at the rescue | live | `rescue_end` `$A2B2`; `reference/stage7-lucy-bonus.png` |
| The game loops with tougher enemies (L=) | live | `$1E`; `reference/loop-level2.png` |
| Hi-score table with initials | live | `game_over_hiscore` `$9576`; `reference/hiscores.png` |
| Music on and off with SPACE | traced | `read_input` `$9132`, `$39` |

## Beyond the documentation

- A charset copy one byte off: `$F500` is never written and `$F588` is
  overwritten on every level (`memcpy` `$923B`).
- Falling off the tracks or the pier kills whatever the energy.
- Level 6 keeps level 5's clock.
- The bullet has no height test; jumping does not dodge it.
- Level 7's walking bounds are read from the wave-script pointers.
- The music is stored as keyboard characters (a QWERTY piano).

## Open questions

- Whether a joystick in port 1 works as the attack pad: `←`, `1`, `2` and
  SPACE share row 7 with port 1's lines, but this was not tried.
- Who wrote and drew the game: the file names nobody, and no source
  found names the programmer or musician.

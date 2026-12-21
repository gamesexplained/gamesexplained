# The Last V8 — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Zzap!64 issue 9 (Christmas Special 1985), review on page 21, read 21 December 2026 on archive.org
- Games Base 64, entry 4293, read 21 December 2026
- Wikipedia, "The Last V8", read 21 December 2026
- The Atari 8-bit version's manual (archive.org item agm_Last_V8), read 21 December 2026
- mastertronic.co.uk, "The Last V8" (post 1578), read 21 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Drive the V8 back to the underground base before the time runs out | live | `reached_base` `$1F74`, `time_bar` `$1C02` |
| Two stages: the countryside, then the city with the base | live | `start_level2` `$1A66`, maps `$6000` and `$9000` |
| Joystick in port 2; the car keeps its momentum and the stick only speeds it up or brakes it (Zzap!64 likens it to Paradroid's control) | live | `read_controls` `$11F8`, `push_right` `$1287` and the three like it |
| A fuel gauge that empties as you drive | live | `fuel_bar` `$1CF0` |
| A shield worn down by radiation in the city | confirmed | `radiation` `$1EFF`, `shield_down` `$1F33`, characters `$13`-`$15` in `ground_level2` |
| A turbo gauge | differs | `turbo_bar` `$1C79` only shows the car's speed rising or falling; nothing gives a boost |
| Speech: "V8, return to base, immediately" | live | `say_word` `$8CDE`, `speech_play` `$C000` |
| Rob Hubbard's music | live | driver `$8022`, `tune_table` `$8797` |
| Crash into anything off the road | live | `crash` `$183E`, `explode_car` `$1B1F` |
| The distance to the base shown on the dashboard | live | `draw_units` `$1D97`, `draw_tenths` `$1DE3`, `city_distance` `$1E80` |
| A demonstration plays when nobody presses fire | live | `demo_input` `$7E5B`, `demo_moves` `$7F00` (read from `$7F01`) |
| The music drifts out of time (the 2024 review on mastertronic.co.uk: seven bytes of the music data overwritten) | confirmed | `pattern_11` `$88B0`, bytes `$88C4`-`$88CA` |

## Beyond the documentation

- A cartridge header at `$8000` ("CBM80") sends a reset straight back to
  the game (*live*).
- `demo_recorder` (`$7E00`), never called, wrote the demonstration's moves.
- The composer's own test player for the music (`test_irq_on` `$8C94`).
- A fragment of a machine-code monitor at `$C109`, left in memory.
- The tag "CARS2000-30Z9" at `$1FF3`.
- An action that hangs the game (`flash_forever` `$1841`), given to a
  city character no map cell holds.

## Open questions

- What speech word 1, said at the city's gate, says: no source quotes it,
  and the samples were not played back for this write-up.

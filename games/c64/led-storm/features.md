# LED Storm — features

What the game is documented to do, with verification status against the
binary. Statuses: **open**, **traced**, **confirmed**, **live**,
**differs**.

Sources:

- Instructions in the inlay of the compilation "Platinum" (U.S. Gold), for the C64, Amstrad and Spectrum versions, https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0011326/Platinum(MULTI-LANG)_2.pdf, read 31 December 2026
- Instructions of the Spanish release (Erbe), a typed copy, https://worldofspectrum.net/pub/sinclair/games-info/l/LEDStorm(ErbeSoftwareS.A.).pdf, read 31 December 2026
- Zzap!64 issue 47 (March 1989), pages 13-14, https://archive.org/details/ZZap64Issue0471989Mar, read 31 December 2026
- Zzap!64 issue 75 (July 1991), the budget release, https://archive.org/details/ZZap64Issue0751991Jul, read 31 December 2026
- "LED Storm Rally 2011" on the System 11 blog, about the two arcade versions, https://blog.system11.org/?p=1306, read 31 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Forward accelerates, back brakes | live | `choose_speed`, `brake`: the car moves up and down the screen and its height sets the speed |
| Fire jumps | live | `read_fire`, `start_jump` |
| Fire with back changes to the motorbike (C64 and Amstrad only) | live | `player_change_vehicle`; it changes nothing but the picture and the number on the speedometer |
| Jerry cans light the letters of ENERGY, the last gives much fuel | live | `take_fuel_can`, `fill_tank`: 18 units of the tank's 32 |
| Space ships drop E, B and P | live | `run_saucer`, `drop_capsule` |
| E is energy | confirmed | `take_e_capsule`: 3 units of fuel |
| B is a barrier | differs | `take_b_capsule`, `check_contact`: it protects against traffic, but a stone, a stingray craft or the mine dropper destroys the protected car and only spins the bare one |
| P is points | confirmed | `take_p_capsule`: 1000 |
| Energy pods under parachutes are caught by jumping | confirmed | `run_balloon_pod`, `player_jump`: 2 units of fuel and 2000 points |
| Manic frogs hold on, slow the car and stop it jumping; waggling shakes them off | confirmed | `catch_frog`, `player_normal`, `read_fire`: six changes of direction |
| The computer car attacks and can be destroyed by landing on it | confirmed | `run_rival`, `land_car`, `crash_rival` |
| TNT lorries survive any collision | confirmed | actor type `$4F`, `contact_while_jumping` and `contact_while_driving` both `$86` |
| Mine droppers can be destroyed by jumping on them | differs | `run_mine_dropper`: landing on it destroys the player's car. It comes once in the game, on stage 6 |
| Crates and oil slicks spin the car | confirmed | `run_rubble`, `run_debris`: state `$12`, knocked back |
| Nine stages with a side bar of energy to reach the end (Zzap!64) | confirmed | `stage_name_1` to `stage_name_9`, `burn_fuel` |
| A map with a talking computer between stages (as in the first arcade version) | live | `show_map`, `let_max_speak` |

## Beyond the documentation

- Two endings: "AND YOU ARE A WINNER" and "BUT YOU HAVE LOST" (`pick_ending_message`).
- A version message behind the keys S, O, F, T, E and K (`show_version`).
- The + and - keys tune the sound chip's filter on the title (`adjust_filter`).
- Q gives the game up and clears the score; the Commodore key pauses (`read_play_keys`).
- A bag worth 10,000 points appears in place of one floating number in 128 (`show_points`).

## Open questions

- Which game or tool SOFTEK, the word of the hidden keys, stands for. The label Softek was a London software house, later The Edge; no source found links it to this game's makers.

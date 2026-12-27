# IO — features

Statuses: **open**, **traced**, **confirmed**, **live**, **differs**.

Sources:

- Zzap!64 35 (March 1988), pages 80-81, the review; Internet Archive scan
  `zzapp_64_issue_035_600dpi`, read 2026-12-21
- C64-Wiki, "IO – Into Oblivion", read 2026-12-21

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick left/right on the title picks one or two players, fire starts | confirmed | irq_panel `$650C`, title_choice_* |
| RUN/STOP pauses, Q aborts | confirmed | irq_panel `$650C`, pause_check `$65BE`, kill_ship `$69A9` |
| Ship dropped from a transporter at the first level | live | ship_launch `$6249`, carrier_* |
| Four horizontally scrolling levels | live | maps `$5300`-`$5F7F`, levels.py |
| Hazards in floor and ceiling; scenery kills | confirmed | run_level `$68FF` (`$6954`) |
| Smart bombs collected by flying over them | confirmed | pod `$7CE5`, `$6962` |
| Shooting a smart bomb turns it into extra firepower | confirmed | pod `$7CE5`: every 4 hits switch bomb/power-up |
| Giant caterpillars | live | wave_caterpillar `$70FA`, caterpillar_segment `$7BD1` |
| "Bomb-spitting jacks" (Zzap!64) | open | which enemy the review meant is not settled; the mortar `$8865` and flare launcher `$8EF2` both drop bombs |
| Three back-up ships | confirmed | play_game `$615B` (`$0451` = 2 spare) |
| Death sends you back a couple of screens and removes added weapons | confirmed | restart_points `$6245`, `$61F3` |
| End-of-level guardian on each level | live | guardian_1-4 |
| After four levels the mission starts again, faster | differs | game_won `$99CE` → ending_wait `$9B41` sets lives 0: the game ends (live) |
| One or two players | confirmed | play_game |

## Beyond the documentation

- Satellites: up to two, each absorbs a hit (`$698E`), fire with the ship.
- Weapon levels limit shots on screen: bullet_limits `$6822`.
- Every shot is its own character `$F7`-`$FF`: hit_by_bullet `$A4BE`.
- Smart bomb = 20 frames of hit_by_bullet answering yes (`$A4BF`).
- Music fades over the last 16 columns (music_fade `$A4AD`).
- Unused wave routine `$73D8`; events `$03 $13 $14 $19 $32 $33` on no map.
- Effects 1, 17 and 22 never asked for.
- Extra ships at 20,000 then every 50,000, ten at most (add_score `$6F33`).

## Open questions

- Who "Bob" is in Zzap!64's "Bob 'n' Doug".
- Whether tracks 12-16 are exactly the loading picture (not traced byte
  for byte; the bytes are packed).

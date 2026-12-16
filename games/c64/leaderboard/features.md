# Leaderboard — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- ZZAP!64 issue 15, July 1986, pages 19-22, https://archive.org/download/zzapp_64_issue_015_600dpi/Zzap640015Hi_djvu.txt, read 16 December 2026
- COMPUTE! issue 74, July 1986, page 59, https://www.atarimagazines.com/compute/issue74/leader_board_for_64.php, read 16 December 2026
- Wikipedia, Leader Board, https://en.wikipedia.org/wiki/Leader_Board, read 16 December 2026
- C64-Wiki, Leaderboard, https://www.c64-wiki.com/wiki/Leaderboard, read 16 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| One to four players, names typed in | live | `choose_players` `$A0C5`, `enter_names` `$A453`; `reference/title.png`, `reference/menu-name.png` |
| Three levels: professional, amateur, novice | live | `choose_skill` `$A548`, `skill` `$A544`; `reference/menu-level.png` |
| Rounds of 18, 36, 54 or 72 holes (F1-F7) | live | `choose_holes` `$A59D`; `reference/menu-holes.png` |
| Four 18-hole courses, chosen for each 18 holes | live | `choose_courses` `$A5DD`; `hole_table_c1-c4` `$B117`; `reference/menu-course.png` |
| 14 clubs: woods 1, 3, 5, irons 1-9, pitching wedge, putter | confirmed | `club_names` `$137F` (clubs 0-12); the putter is chosen on the green (`take_putt`) |
| Power by holding fire, set on release; snap by pressing again | live | `take_shot`, `watch_snap`; `reference/play-swing.png` |
| Snap early hooks left, late slices right; no effect for a novice | traced | `snap_spin` `$3574`, `spin_per_club` `$35B2`; novice check in `watch_snap` |
| Wind for a professional only | traced | `draw_wind` `$A817` (length 0 below professional), `set_wind` `$133A` |
| Green slope shown by an arrow while putting | traced | `draw_green_slope` `$A6B7`, `apply_slope` `$A7DC`, `green_slope_dir/strength` |
| Putting meter of eight bars, distance in feet | confirmed | `putting_panel_text` `$E2A8`, `to_shown_units` `$3AE4` |
| Water hazards: stroke retaken with a penalty | live | `start_splash`, `animate_splash`, `sfx_splash`; `reference/demo-water-hazard.png` |
| Leaderboard between holes | confirmed | `show_leaderboard` `$9802`, `board_text` `$E3E8` |
| Driving range | traced | `range_mode` `$C19F`, R at the title (`choose_players`) |
| Tournament disks with other courses | traced | Shift+RETURN at the title loads file B (`$A174`); this disk has no file B |
| No music | confirmed | the sound routines play only effects (`sound_instruments` `$A879`) |
| Security key in the cassette port | differs | this copy is cracked: the checks are calls to `rts_stub` `$0820`; `irq_entry` `$FF48` still samples the cassette sense line in the loaded image |
| "Robinson Crusoe bug": in professional mode a new island near the shore | open | C64-Wiki; not found in the code yet |

## Beyond the documentation

- A demo plays by itself after a minute at the title, or at once on D
  (`demo_driver` `$2AFD`); live, `reference/demo-approach.png`.
- P at the title plays again with the same players and settings.
- `/` abandons the game from the menus or during play (`poll_quit_key`).
- An unused picture of a large grey mound (`stream3_text` `$E000`,
  `print_mound_unused` `$19B0`) and an outline no hole uses
  (`outline_unused` `$BEF6`).
- A load sequence for six files, K, L, H, B, S and P, is left in memory
  at `$CB00`; nothing runs it.

## Open questions

- The "Robinson Crusoe bug" (C64-Wiki).
- What the bytes at `$6780-$67FF` were for.

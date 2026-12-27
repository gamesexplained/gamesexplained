# Bionic Commando — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

This is the European conversion published by Go! in 1988 (Software
Creations: programmer Stephen Ruddy, artist Andrew Threlfall, music Tim
Follin), not the separate American conversion released by Capcom USA.

Sources:

- C64-Wiki (German), "Bionic Commando", https://www.c64-wiki.de/wiki/Bionic_Commando, read 21 December 2026: credits, controls, the three cheat POKEs, ASM 9/1988 and Zzap!64 7/1988 ratings.
- Zzap!64 issue 39 (July 1988), pages 12-13, review "Bionic Commandos", text from the Internet Archive scan https://archive.org/stream/zzapp_64_issue_039_600dpi/Zzap640039Hi_djvu.txt, read 21 December 2026: the story, the five stages, the paired multiload, the parachute pick-ups, 90 % overall.
- The game's own screens and text (title pages, stage names, high-score entry, ending text).

## Features

| Feature | Status | Where |
|---|---|---|
| Five stages, each with its own scenery, enemies and tune (forest, fortress, pipes, control tower, missile base) | live | stage number `$58`; all five reached by setting it and running the game's own stage change at `$17C7` (`stage_end_walk_done`) |
| Stages loaded from disk in pairs (Zzap!: "the levels are loaded in pairs") | live | `$81`; `load_stage_files` reads files `0`+`1` (stages 1-2), `2`+`3` (stage 3), `4`+`5` (stages 4-5) into `$7800` and `$EC00` |
| No jump: the bionic arm grapples platforms, pulls the commando up, or swings him | traced | `player_fire_test`, `arm_extend_up`, `arm_hooked`, `start_swing`, `swing_release` |
| Arm in six directions: up, up-left, up-right, and crouching left/right (fire with stick up or diagonals) | traced | `player_fire_test` (fire with up or a diagonal throws the arm), `arm_extend_side` for the sideways throws |
| While hanging: swing left/right, let go (down), climb (up) | traced | `arm_hooked` (the swing through seven angles), `swing_release`, `swing_end` |
| Rifle fires in the facing direction; fire while crouching | traced | `player_shoot`, `move_bullets` |
| Arm can collect pick-ups and stun enemies (C64-Wiki) | traced | `arm_and_body_contacts`; a swinging commando knocks enemies away (`$1298`) |
| Weapons and equipment dropped by parachute, shot down and collected (Zzap!), including "a device to speed up arm movement" | traced | crates of types `$0C`-`$20` (`enemy_crate`) become pick-ups of four weapons (`pickup_weapon_0`, `weapon_tables`), the fast arm (`pickup_item`: `$57B4` switches on a second `arm_step_if_out` at `$57B3`) and 5,000 points |
| A timer per stage (TIME on the panel); lives shown as heads on the panel | traced | `clock` (`$22`, 200 seconds, `tick_clock`), `time_up`; `lives` (`$59`), `draw_lives` |
| Wasps' nests: hitting one sets a swarm on the player (C64-Wiki) | traced | type `$22` (`enemy_swarmer`), started by `stage1_frame` when the claw touches a nest, map blocks `$0B`, `$12` and `$33` of stage 1 |
| Stage 3: creatures eat the pipework; stray pipes kill (Zzap!) | open | stage 3's code has crawlers (types `$2E`, `$38`) that walk ledges and work hatches which drop blocks (`enemy_crawler_2e`, `enemy_hatch`); which of them the review calls pipe-eaters is not settled |
| Stage 4: barriers to open, bomb-dropping helicopters, hopping robots (Zzap!) | traced | stage 4 ends when its three guns (types `$42`, `$44`) are destroyed (`stage4_frame`); the four-part enemy `$34` launches hoppers `$36` |
| Stage 5: stop the missile before launch (Zzap!, stage name "STOP THE MISSILE") | traced | `stage5_frame` ends the stage when the missile's map block at `$995E` reaches `$D0` |
| Pause with the Commodore key, quit with Q (C64-Wiki) | traced | `draw_pause_text` reads keyboard row 7 |
| High-score table, "BEST 5 COMMANDOS", name entry from a letter grid | traced | `hiscore_table`, `check_high_score`, `name_entry_step` (30-second clock) |
| Ending: "SUCCESSFULLY COMPLETED YOUR MISSION ... CONGRATULATIONS ... SUPER COMMANDO" | traced | `ending` at `$64FB`: 1,000,000 points in 100 steps, then the text at `$6562` and tune 6 |
| Title tune and a tune per stage by Tim Follin | traced | `play_tune`, `music_frame`; tunes 0-3 in the engine, 4-6 in each stage file |
| Cheat POKEs (C64-Wiki): 7518,165; 7505,230; 36621,181 | traced | 7518 = `$1D5E` (`DEC $59` in `lose_life` becomes `LDA`); 7505 = `$1D51` (`DEC $54` in `player_knockback` becomes `INC`); 36621 = `$8F0D` is stage graphics in this release |

## Beyond the documentation

Found in the code, not in the manual.

- Stage 3 swaps its whole charset when the scroll reaches `$971F`, a
  page every fourth frame, and then animates a machine by rewriting map
  blocks (`stage3_frame`, `animate_machine`).
- The arm is drawn in characters, not sprites: background characters
  copied and masked into `$F2`-`$FF` (`draw_arm_chars`).
- An NMI from CIA 2 sets an invalid VIC mode for a few lines to hide the
  scroll's seam (`nmi_split`).
- The stage files start with two bytes of the engine's last music
  pattern (`$7800`).

## Open questions

- Whether the drive reads the sector of `$01` bytes on track 1 during the
  boot was not traced (`media.json`).
- Which of stage 3's creatures *Zzap!64* meant by those that "eat away
  the pipe work", and whether its fatal "stray pipes" are the blocks the
  hatches drop (`enemy_hatch`), is not settled.

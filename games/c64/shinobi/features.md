# Shinobi — features

Statuses: **open**, **traced**, **confirmed**, **live**, **differs**.

Sources:

- Zzap!64 54 (October 1989), pages 16-17, the review; Internet Archive
  text of `zzapp_64_issue_054_600dpi`, read 2026-12-22
- MobyGames, "Shinobi" release information (C64), read 2026-12-22
- The game's own ending text (mission 5, `end_story` `$F8F6`,
  `end_credits` `$C800`), seen live 2026-12-22

## Features

| Feature | Status | Where |
|---|---|---|
| The hero walks a horizontally scrolling street, throwing shurikens at the bad guys (Zzap!64) | live | throw_shot `$2413`, move_shots `$2279`; the view also scrolls up and down (steer_scroll `$2DA8`) |
| New weapons when available (Zzap!64) | confirmed | one: the gun power-up from hostages of types 13 and 14 (hostage_check `$A16A`, gun_power `$0AD3`); faster stars that hit enemies a plain star cannot |
| Hostages on each level that need rescuing (Zzap!64) | confirmed | move_hostage_group `$9DE4`, hostage_check `$A16A`; the exit works only once hostages_left `$AA14` is 0 (main_loop `$13E3`) |
| Most hostages guarded by a fat baddie with a sword that comes back (Zzap!64) | confirmed | types 5 and 13 throw a blade that flies out and is hidden after 32 frames (move_hostage_group); types 1 and 14 strike up close |
| An enormous end-of-stage monster after every second level, hit in a vulnerable spot you find for yourself (Zzap!64) | live | each mission's last stage is its boss (`$FCF5`); mission 1 has two stages before it, missions 2 to 5 three. Bosses in the missions' boss routines (`$FCF6`) |
| Bonus stage: your arm at the bottom of a first-person 3D screen, ninjas leap across three wooden bridges at you (Zzap!64) | live | bonus_stage `$AEEB`; 20, 30, 40, 50 ninjas after missions 1 to 4 (bonus_counts `$AEE2`) |
| Two levels per multi-load (Zzap!64) | differs | each mission file holds three or four stages, the last the boss (stage tables `$FCC0`-`$FCFF`) |
| Ninja magic, once a round | live | cast_magic `$2A35` on SPACE; kills every enemy on screen, takes 2 from a boss (mission 1) |
| Five lives; a timer of 3:00 per round | confirmed | lives_p1 `$0818` = `$1F`; play_round `$1AB6`, tick_timer `$261A` |
| One or two players, taking turns | confirmed | title_menu `$98CA`, next_turn `$1A25` |
| Big jump between the low and high floors | confirmed | big_jump `$8DFC`, find_upper_floor `$3997` |
| Pause and quit | confirmed | P pauses (read_input `$3B76`), Q quits to the title (main_loop) |
| An ending that tells the rest of the story and credits the makers | live | the_end `$F61B` in mission 5, end_scroll `$FA76`; then the lives are taken away and the game returns to the title |
| Produced by Random Access; ported by The Sales Curve (MobyGames) | confirmed | the ending's credits name Random Access; The Sales Curve is not named in the game |

## Beyond the documentation

- A keyboard cheat: holding W, S, C, I, K, P and colon together refills
  player one's lives and wins the round (check_cheat `$1CCF`, *live*).
- Keys stand in for the stick: Z left, X down, C right, right SHIFT fire,
  cursor-down up, cursor-right the big jump, SPACE magic (extra_key_row
  `$3B61`).
- A recorded demo plays from the title (demo_inputs `$3C6E`); a mode that
  records a new demo is in the code but never set (demo_mode `$9011` = 2).
- The title plays the bonus stage by itself (bonus_autoplay `$9274`).
- Eleven panel captions, of which only GO TO NEXT STAGE and PAUSE are
  shown; the rest (TIME OVER and GAME OVER among them, which come as
  messages instead) name controls for a practice mode that is not in
  the game (caption_text `$BA12`).
- Unused messages: KEEP MISSION 1 Y OR N, LOADING MISSION 1 and FEEL
  THE SUSS (message_text `$9722`); PRACTICE OR DEMO is asked for when the
  bonus stage's closing wipe ends (`$B70C`).
- Destroying every ninja of a bonus stage shows PERFECT and adds a life
  (bonus_play `$B0BF`).
- Mission 5's second stage has six flickering lights drawn in colour RAM
  (mission_5_lights `$B792`); mission 2's third stage draws moving water
  (mission_2_water `$8FAF`).
- Two test routines nothing calls (unused_split_test `$92F6`,
  unused_screen_test `$93F3`).

## Open questions

- None open: type 7 (a lone hostage that hostages_left does not count) is in no spawn list, so it never appears.

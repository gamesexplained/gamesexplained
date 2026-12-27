# Delta — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- On 1 October 2026 this session's network policy refused every page
  fetch, so the first run worked from what a web search engine's result
  summaries quoted from these pages, kept to plain claims:
  - C64-Wiki, "Delta", https://www.c64-wiki.com/wiki/Delta
  - Wikipedia, "Delta (video game)", https://en.wikipedia.org/wiki/Delta_(video_game)
  - Lemon64, "Delta", https://www.lemon64.com/game/delta
  - CSDb, "Delta Mix-E-Load", https://csdb.dk/sid/?id=14300
- Read on 22 December 2026, off the scanned pages (archive.org):
  - Commodore User 42 (March 1987), pp. 26-27, Chris Cain: Screen Star,
    9 overall; prices of the seven weapons; "163 different attack waves";
    weapons "could run out at any moment"; flying past the icons loses the
    credits. https://archive.org/details/commodore-user-magazine-42/page/n25/mode/2up
  - Zzap!64 24 (April 1987), pp. 102-103: the story (Terran merchant fleet,
    Hsiffan Khanate), 74 %; the equipment has "a limited useful life".
    https://archive.org/details/zzap64-magazine-024/page/n101/mode/2up
  - Zzap!64 24, p. 47, Gary Liddon's Compunet page: the mix-it-yourself
    loading tune. https://archive.org/details/zzap64-magazine-024/page/n46/mode/2up
  - Computer and Video Games 66 (April 1987), p. 24: C+VG Hit, 9/10/8/10;
    too much speed overloads the engines.
    https://archive.org/details/ComputerAndVideoGamesIssue066Apr87/page/n23/mode/2up
  - Computer Gaming World 45 (March 1988), p. 10, David M. Wilson: Delta
    Patrol, Electronic Arts' Amazing Software line; the icons met "randomly".
    https://archive.org/details/Computer_Gaming_World_Issue_45/page/n9/mode/2up
  - Microhobby 141 (1987), p. 4: interview with Stavros Fasoulas (Delta took
    about four months; Sanxion two and a half).
    https://archive.org/details/microhobby-magazine-141.pdf/page/n3/mode/2up
- Read on 22 December 2026, the web pages themselves:
  - Rob Hubbard, e-mail interview, September 1998 (signed RK):
    https://www.karsmakers.nl/metal-e-zine/robb.htm
  - Juho Kuorikoski, "Suomi-ilmiö, Stavros Fasoulas", Pelit, 11 December
    2013: https://www.pelit.fi/artikkelit/suomi-ilmio-stavros-fasoulas/
- The game's own screens, captured in the emulator on 1 October 2026
  (`reference/`). No manual was read.

## Features

| Feature | Status | Where |
|---|---|---|
| Horizontally scrolling shoot 'em up: the ship flies right through space, starfield behind | live | `reference/wave1-start.png`; the stars are three parallax layers of single-pixel characters (`stars_update` `$1DB9`) |
| Enemies come in waves (formations) | confirmed | `wave_spawn_step` `$8010`, `wave_records` `$AB00`; `reference/wave1-formation.png` |
| Shooting a whole formation usually earns a credit | confirmed | a group that carried a credit adds one when none of its enemies escaped (`$80B5`); most records carry one. Seen indirectly: the shop's icons turned light blue only with credits poked; no formation was cleared by hand |
| A group of icons appears ("a corner shop in space"); blue icons are bought by flying over them, spending credits | live | the shop is a group whose sprites are the icons (`$1288`, record `$45`, the second group of stage 1); price = icon number; `shop_try_buy` `$2261`. Bought icon 4 with the ship placed on it: `facts.md`, The shop |
| Grey icons kill the ship on contact | live | an icon costing more than the credits counts as a hit (`shop_try_buy`); touching icon 5 with 2 credits set the hit flag. Grey = unaffordable (`icons_update` `$0808`); `reference/grey-blocks.png` is the shop with no credits |
| Weapons have a limited life (Zzap!64, Commodore User) | confirmed | each weapon level is counted down by `anim_frames_update` `$0901` from the reloads at `$0F3E`: 82 s (slow-down) to 8 min 12 s a level (speed); traced in the kit's 6502 simulator (`facts.md`, Weapons) |
| Flying past the shop loses the credits (Commodore User) | confirmed | after every shop the credits left are paid out as 100 points each (`$368D`, `shop_spend_step`); traced in the kit's 6502 simulator |
| Only one extra can be chosen per shop | confirmed | a second touch in the same shop counts as a hit (`$12F7` stays set while the shop is up) |
| Power-ups: higher speed, faster rate of fire, among others | confirmed | seven: speed, fire rate, extra weapon (three-way), double laser, orbiter, slow-down, shield (`facts.md`, Weapons); all seven poked on and seen firing (`reference/weapons-poked.png`) |
| The icon of the skill being improved animates for a while in the bottom row | live | 14 blinks of 8 frames between its two frames (`icons_update`), seen on icon 4 |
| Named sections of the region, with hazards at the top and bottom matching the name | live | 32 stages named by three words each (ENTERING ROCKS OF DEATH ...), `stage_banner_table` `$F880`; the ENTERING stages bring rows of rocks, bubbles or machinery along the top and bottom (`stage_hazard_table` `$F900`); `reference/stage2-banner.png`, `stage2-rock-rows.png` |
| 32 levels | confirmed | `stage_advance` `$91EF`: after stage 32 the game shows DELTA MISSION COMPLETE and starts again, harder (`difficulty_set` `$9D35`) |
| One or two players | live | F1 on the title; turns pass at each death (`swap_players` `$1650`) |
| Three lives; "Fasten your seatbelt Player 1" before each life | live | `game_start_scores` `$1600`; `reference/fasten-seatbelt.png` |
| Game over, then high-score entry by name | live | eight letters with the joystick (`hiscore_entry_step` `$1E52`); `reference/game-over.png`, `high-score-entry.png` |
| Title, top-scores table and a demo in turn | live | three title pages (`$0FA9`); the demo replays recorded joystick input (`demo_input` `$9F40`) |
| Music by Rob Hubbard | confirmed | a Hubbard-style driver with 13 tunes (`music_play` `$BDE4`); the title music plays at start-up; in play the music replaces the effects when F5 is pressed on the title |
| Mix-E-Load: remixing the loading music while the game loads | traced | not in this site's image, which a crack's own depacker loaded; it is on the original tape (`facts.md`, "Mix-E-Load"). The Music tab runs its code, held to VICE by `test_mix_e_load.js` |
| Published in the US as "Delta Patrol" by Electronic Arts (Computer Gaming World 45) | open | not a feature of this image; nothing in it says Delta Patrol (string sweep in the game's alphabet and PETSCII) |
| Pause | live | RUN/STOP; fire resumes; T quits to game over (`pause_check` `$9A30`) |

## Beyond the documentation

Found in the code, not in the sources read.

- **Keyboard control** (F3 on the title): W, X, A, D and RETURN instead
  of the joystick (`read_keys` `$0C40`). *Live* toggle.
- **Sound choice** (F5 on the title): effects in play by default, the
  in-game tune instead. *Live* toggle.
- **Either joystick port works**: both are read and ORed
  (`read_joysticks` `$3375`).
- **The shop keeps the change as points**: buying spends every credit;
  those beyond the price are worth 100 points each (`shop_spend_step`
  `$2298`). *Live*.
- **Speed wraps**: buying speed at its top level puts the ship back to
  the slowest.
- **Extra life every 10,000 points** (`extra_life_check` `$9CD6`). *Live*.
- **Shooting the leader destroys the escort**: in waves where slot 1 is
  indestructible, destroying slot 7 makes the whole wave explode
  (`enemies_wave_timers` `$9024`).
- **Enemies have hit points and forms**: some take several hits, some
  cannot be destroyed, some turn into something else when their hits run
  out (`enemy_move_1` `$82CC`).
- **Three kinds of enemy fire** within a budget: aimed shots, homing
  bombs and eight-way bullets; owning the orbiter brings the bombs,
  and the shield too makes them steer
  (`enemy_fire_decide` `$9208`, `enemy_fire_setup` `$9100`).
- **All hits are found by reading the screen**: every shot is drawn with
  characters, and a sprite is hit when one of the cells under it holds a
  shot (`enemies_hit_by_weapons` `$2B0A`, `ship_hit_by_fire` `$2BBC`).
- **RESTORE does nothing**: the NMI vector points at an RTI. *Live*.
- **A trainer in the code** that nothing calls (`unreached_cheat` `$BA00`).
- **The random numbers are the game's own code**, read as a table from
  `$3000` (`enemy_ai_step` `$99AC`).

## Open questions

- None. (Waves that take a credit away when no enemy escapes come in
  stages 4, 9, 10, 13, 16, 18, 21, 23, 24, 26 and 28: `facts.md`, The
  shop.)

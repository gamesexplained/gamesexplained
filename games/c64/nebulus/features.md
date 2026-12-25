# Nebulus — features

What the game is documented to do, with verification status against the
binary.

Sources:

- Instructions, Hewson Consultants 1987 (Commodore and Spectrum), https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0003377/Nebulus(MULTI-LANG).pdf, read 2026-12-24
- C64-Wiki, https://www.c64-wiki.com/wiki/Nebulus, read 2026-12-24
- Zzap!64 issue 32, December 1987, pages 156 and 157, https://archive.org/details/zzap64-magazine-032/page/n155/mode/2up, read 2026-12-24

## Features

| Feature | Status | Where |
|---|---|---|
| Either joystick port | confirmed | `read_stick` ANDs both |
| Walk left and right | live | `walk_step` |
| Fire jumps while walking, throws while standing | live | `jump_begin`, `throw_begin` |
| Up enters a door or takes a lift, down takes a lift | confirmed; live for the door | `door_begin`, `lift_begin` |
| P pauses, fire resumes | live | `special_keys` |
| RUN/STOP aborts | live | `special_keys` |
| F1 and F3: one and two players | confirmed | `title_screen` |
| F5 music and effects on | confirmed | `title_screen` |
| F6 music and effects off | differs | F7 (`title_screen`); the C64-Wiki has F7 |
| Eight towers, each with a time limit | confirmed | `tower_times` |
| Ledges that dissolve | live | `ledge_crumble` |
| Slippery ledges that push left or right | differs | `slippery_test` knows both; every one on the towers pushes right |
| A creature's touch sends Pogo tumbling some levels down | live, 8 rows, or 3 for the cross | `tumble_step` |
| Falling in the sea costs a life | confirmed | `drown_step` |
| The top door makes the tower crumble | live | `collapse_step` |
| Flashing blocks and bouncing balls can be shot | confirmed; live for the block | `snowball_hit_map`, `snowball_step_all` |
| Silver rolling balls stop for a few seconds | confirmed | 75 passes, `stun_step` |
| All other creatures are indestructible | differs | the flying cross bursts like a ball |
| 100 points a ball, 50 a block | confirmed | `snowball_step_all`; live for the block |
| Bonus for height, time left and technique | confirmed | `pay_height`, `count_bonus` |
| A life each 5,000 points | differs | right for player one, a bug for player two (`score_add`) |
| Fish caught in bubbles, 50 to 75 points | differs | 25, 50, 75 or 100 (`fish_catch`) |
| 25 frames a second, 50 underwater | confirmed; live on the towers | two frames a pass of `tower_step`, one of `run_step` |
| The cheat: left arrow, J, up arrow | live | `special_keys` |
| Extras points kept after a game (C64-Wiki) | live | `scores_reset` |

## Beyond the documentation

- The clock stops for good after a pause with the cheat on.
- A lift goes back down by itself after five seconds.
- With nothing left to appear, the flying cross comes every five seconds.
- Source text at `$CF00`; a machine switch at `$8001`; run stage 3.

Left alone on a tower, Pogo stands still until the flying cross comes for him, 142 passes in
on the first tower. Left alone on the title, the credits and the high scores alternate.

## Open questions

- What did `run_stage` 3 look like, and do the eight unused bubble shapes (`$E780`) belong to it?
- Zzap!64's pictures show bubbles marked S in the underwater run, and its text gives five lives. Does an earlier version of the game with either survive?
- Did John M. Phillips test the game on a Commodore 128? The switch at `$8001` suggests it.

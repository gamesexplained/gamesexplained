# B.C.'s Quest for Tires — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, all read 24 December 2026:

- C64-Wiki, <https://www.c64-wiki.com/wiki/B.C.'s_Quest_for_Tires>
- Wikipedia, <https://en.wikipedia.org/wiki/B.C.%27s_Quest_for_Tires>
- James V. Trunzo, COMPUTE! issue 47, April 1984, page 99, <https://www.atarimagazines.com/compute/issue47/113_1_REVIEWS_B.C._s_Quest_for_Tires.php>
- Harvey Bernstein, Antic volume 2 number 12, March 1984, <http://www.atarimagazines.com/v2n12/productreviews.html> (Atari version)
- ZZAP!64 issue 1, May 1985, as quoted by Gamebase64, <https://gb64.com/oldsite/gotw_bcsquestfortires.htm>
- Chuck Benton, interviewed by Spillhistorie.no, 5 December 2025, <https://spillhistorie.no/2025/12/05/chuck-benton-and-softporn-adventure/>
- Michael Bate, interviewed by Ottawa Rewind, 2 December 2018, <https://ottawarewind.com/2018/12/02/joystick-the-untold-story-of-ottawas-coke-fueled-1980s-video-game-industry>
- FRGCB, 11 November 2014, <https://frgcb.blogspot.com/2014/11/bcs-quest-for-tires-sierra-on-line-1983.html>

No scan of the Commodore 64 manual was found.

## Features

| Feature | Status | Where |
|---|---|---|
| Stick right and left move Thor, up jumps, down ducks (C64-Wiki) | live | `move_sideways`, `start_jump_or_duck` |
| Fire with right speeds up, with left slows down | live | `read_throttle` |
| F1 starts, F3 level, F5 players, F7 pause | live | `read_menu_keys`, `read_pause` |
| Meadow with rocks and holes | live | `meadow_column` |
| Forest with fallen logs and low branches | live | `forest_column`, `roll_forest_obstacle` |
| River crossed on turtles, with the Fat Broad and her club | live | `broad_waits`, `stand_on_turtle` |
| Hill with rolling boulders | live | `release_boulder`, `roll_boulder` |
| Lava pit crossed by hanging from the Dooky Bird | live | `check_lava`, `update_bird` |
| Leap over a gorge that needs speed | live | `leap_gorge` |
| Falling rocks from the volcano | live | `drop_boulder`, `move_boulder` |
| Second river with the dinosaur | live | `dinosaur_waits` |
| Cave with stalactites and stalagmites | live | `roll_cave_obstacle` |
| Cute Chick's heart, and an extra wheel | live | `show_ending`, `step_game` |
| 10 points an obstacle, 15 a rolling or falling stone (C64-Wiki) | confirmed | `score_obstacle`; in the valley everything is worth 15 |
| Times 2, 3 and 4 at speeds 30, 50 and 70 (C64-Wiki) | confirmed | `score_obstacle` |
| 200 points for a river or the lava (C64-Wiki) | live | `hop_turtle`, `check_lava` |
| 100 points for the cliff jump (C64-Wiki) | differs | `leap_gorge` scores 25 on each of 8 passes, 200 in all; seen in play |
| Four attempts (ZZAP!64) | differs | `begin_game` gives five wheels and `switch_player` takes the first at once: the panel says 04 with one in use, so there are five tries |
| Later rounds change only the speed (Antic, ZZAP!64, Electronic Fun) | differs | speed, turtles, obstacle rate and the bird's range all go by level |
| Two players in turn | confirmed | `switch_player`, `save_game`, `load_game` |
| A top ten kept on the disk (COMPUTE!) | live | `hero_disk` |
| Four levels to start from | live | `choose_level` |

## Beyond the documentation

- Every obstacle until the first jump or duck is a rock at a fixed
  distance: `$D41B` reads 0 (`facts.md`, "Mechanics").
- The rivers have nothing random in them.
- A write-protected disk stops the game after the third initial.
- RESTORE, or a reset button, starts the game again.
- Left alone, the attract screen never moves; only fire and the function
  keys do anything.

## Open questions

- Was Sierra's disk sold with its write-protect notch open, so that the
  hero list could be saved?
- Which program do the fifty stray bytes at `$5FCE` come from?

# Powerball — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Mastertronic's inlay, 1986, scanned on Plus/4 World,
  https://plus4world.powweb.com/software/Power_Ball, read 13 December 2026
- Patrick Strassen's own notes on the game, two typed pages sent with it,
  scanned on Plus/4 World (`/dl/covers/p/powerball-notes1.jpg`, `-notes2.jpg`),
  read 13 December 2026
- Plus/4 World's entry (release, cheats, "broken ending") and its game
  ending page, https://plus4world.powweb.com/gameendings/Power_Ball, read
  13 December 2026
- Warren Pilkington's review on the Mastertronic Collectors Archive, 4 June
  2024, and Patrick Strassen's comment under it, 3 September 2024,
  https://www.mastertronic.co.uk/game-review-powerball-commodore-16-and-plus-4-mastertronic/,
  read 13 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick in port 2 only; left and right steer | live | `read_controls`; the direction is taken at a bounce (`bounce_off_floor`) |
| Fire increases the bounce | live | `bounce_off_floor`: -3 lines a frame, then -5 on each bounce after while held, against -2 |
| SPACE pauses | live | `check_pause`; fire goes on |
| ESC quits | confirmed | `main_loop` starts a new game on `key_esc` |
| Collect the golden chalices by bouncing over them | live | `classify_char` (`$61`-`$69`), `take_chalice`; one chalice in each of the nine levels |
| "Each chalice earns you more points than the last" (inlay; the notes say "more valuable") | differs | every chalice is 1,000 points (`take_chalice`, four times 250) |
| Rankings by chalices collected: Novice, Amateur, Apprentice, Professional, Expert (the notes) | differs | the game counts no chalices and shows no ranking: only `chalice_taken`, one per level, and no such words in the image (string sweep). The table reads as a scale for the player |
| Plants, yellow meanies, missiles and other opponents; pictures, doors, radios as harmless distractions | confirmed | deadly scenery `$6A`-`$73`; the meanie (`start_meanie`, `move_meanie`); the missile (`start_missile`); scenery `$84`-`$FF` the ball passes through |
| After a game, fire starts again from the beginning; the joystick down continues from where you left off | live | `game_over`: fire, or up or down alone (the inlay says to hold down and press fire; holding down is enough) |
| "When the game ends ... the screen is moved left a bit at the end of a game (1 char)" so any obstacle can be passed in the end (the notes; Strassen's comment, 2024) | live | `shift_map_one_char`, from `game_over`; four game overs took the ball past the end of level 9 |
| The broken ending: a narrow passage the ball is too big for, beyond which the screen is garbage (Plus/4 World) | live | level 9's last step leaves a gap two characters high and the ball's box is three (`bounce_ball`); after it the map reader runs into `level_events` (`check_map_end` never wraps) |
| Cheat: at GAME OVER hold A and E, then press 3 and W: red border, invulnerability (Plus/4 World) | live | `check_cheat_keys`, `turn_cheat_on`, `cheat_and_score_tick` |
| Unlimited lives with `>21AD 60` (Plus/4 World) | live | `lose_life` |
| Save from the monitor with `S"POWER BALL",8,1001,4000` (the notes) | confirmed | the program runs `$1001`-`$3FFE`; the BASIC line `0 SYS5751` at `$1001` starts it when loaded and run |
| Timer and score in the panel; four spare balls | live | `tick_timer`, `add_one_point`, `reset_score_and_lives` |

## Beyond the documentation

- The timer: 100 units of 48 frames for each level and each ball, and
  the ball is lost when it runs out; ten points for each unit left at the
  end of a level (`tick_timer`, `level_bonus`). *(live)*
- Points for staying alive, about ten a second (`score_tick`).
- 1, CLR/HOME, CTRL, 2 and RUN/STOP steer the ball like the joystick,
  because the keyboard row read for SPACE is still selected when the
  joystick is read (`read_controls`). *(live)*
- The cheat takes any key from the same columns of four keyboard rows:
  5, R, D and T work as well as 3, W, A and E. *(live)*
- After a lost ball the next one lands on the first bricks with three
  free cells over them, from column 6 of row 17, or, with none, in a
  column taken from TED's timer (`find_landing_place`,
  `landing_place_fallback`).
- Blocks 6 to 9 are floors of blank but solid characters, which the map
  never uses (`tiles_6_to_9`).
- Code no path reaches, among it a routine that added 750 to the timer
  and an older way of drawing GAME OVER (`facts.md`, "Leftovers").
- `check_map_end` was meant to start the map again at level 1, and reads
  the wrong bytes (`facts.md`, "The end of the map").

## Open questions

- Whether a version with growing chalice values or a ranking screen ever
  existed: this image has neither.

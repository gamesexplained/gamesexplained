# Paperboy — features

What the game is documented to do, with its status against the binary.
Statuses: **traced** (in the code, could not be exercised), **confirmed**
(in the code, consistent with the emulator), **live** (observed directly),
**differs** (the code does something else).

Sources, all read 31 December 2026:

- Commodore User 39 (December 1986), pages 18 and 19, review by Mike
  Pattenden, <https://archive.org/details/commodore-user-magazine-39/page/n17/mode/2up>
- Zzap!64 issue 22 (February 1987), page 59 (tip) and pages 106 and 107
  (review), <https://archive.org/details/zzapp_64_issue_022_600dpi/page/n105/mode/2up>
- Computer and Video Games 64 (February 1987), the map,
  <https://archive.org/details/Computer_Video_Games_Issue_064_1987-02_EMAP_Publishing_GB/page/n97/mode/2up>
- C64-Wiki, <https://www.c64-wiki.com/wiki/Paperboy>
- Gaming History on the arcade game, <https://www.arcade-history.com/?n=paperboy&page=detail&id=1935>
- Thumbsticks on John Salwitz's talk, <https://www.thumbsticks.com/john-salwitz-making-of-atari-paperboy/>

## Features

| Feature | Status | Where |
|---|---|---|
| Ten customers and ten other houses on Monday | live | `first_street` |
| Seven days, Monday to Sunday | live | `current_day`, `week_complete` |
| Stick up speeds up, down brakes, left and right steer, fire throws | live | `read_joystick` |
| Paper on the doorstep 100, in the mailbox 250 | live | `paper_on_target`, `paper_on_mailbox` |
| Eight papers, refilled by riding over a bundle | live | `throw_paper`, `pick_up_bundle` |
| A customer who gets no paper cancels | live | `cancel_missed` |
| Breaking a customer's window makes them cancel (Zzap!64) | confirmed | a broken window shuts the mailbox and the doorstep, so no paper counts afterwards; a delivery made before the window broke still counts |
| Breakage at the other houses adds to a bonus, 100 points each at the day's end | live | `paper_on_breakable`, `end_of_course` |
| Delivering to every customer wins one more | differs | works for five rewards, then never again: `add_subscriber` |
| Losing every customer: "YOUR FIRED" | live | `fired_ending` |
| The training course: 80 seconds, targets 250 and 50, no life lost in a fall | live, but the targets confirmed only | `end_course_early`, `run_course_timer` |
| Three lives | live | `lose_life` |
| An extra life on the fourth day (C+VG's map) | differs | only `start_day` for a new game, `lose_life` and `rub_out_life` touch `rider_lives` |
| Papers awarded for crossing the rivers on the course (C+VG's map) | differs | the course has no rivers; a ramp refills the bag (`take_off`) |
| "Hitting the kerb or a grating" costs a life (Zzap!64) | differs | the kerb (character `$5D`) only stops the sideways movement; the drains (`$70`) cost a life |
| Death runs out of the end house on Saturday (Commodore User) | live | piece 80 to 83, `saturday_pieces` |
| More obstacles every day | live | `add_day_obstacles` |
| Best score of the day with a five-letter name | live | `check_best_score`, `enter_name` |

## Beyond the documentation

- A bonus of 3 or 7 and the right window make 99 (Zzap!64 printed the trick,
  the cause is in `paper_on_window`).
- The re-subscriber reward stops working after five.
- Doorstep then mailbox at one house scores both.
- The main tune plays three times as fast on the title screens.
- Papers in flight answer the bike's brake and pedals.
- Pictures that never appear: a running dog, a car, a man in a leather
  jacket, a man sitting with his legs in the air, and others (facts.md).
- With the game left alone: the title screens go round; in play the bike
  rolls on at its slowest speed by itself, and rolls into whatever comes.

## Open questions

- Who drew the graphics? The title page names two authors and no artist.
- Is the unused man on the seat of his trousers (`$DA`–`$E1`) the arcade
  game's break-dancer? He looks it; no source says so.
- Which of the three sound effects that never play were meant for what?

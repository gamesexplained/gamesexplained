# Flagman — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, read on 21 December 2026:

- Wikipedia, "List of Game & Watch games", the section "Flagman",
  <https://en.wikipedia.org/wiki/List_of_Game_%26_Watch_games>: released
  in the Silver series on 5 June 1980, model FL-02, fewer than 250,000
  made; Flag Man in North America. "The object is to repeat the pattern
  of numbers on the flags held up by the on-screen character". "A life
  is lost each time the player pushes the wrong button or hits the
  correct number too late", and three lost end the game. Game B: "push
  the right number as quickly as possible, before time runs out". Later
  versions: Game Boy Gallery, Game & Watch Gallery 3, Wario Land II, a
  microgame in WarioWare: Touched!, DSiWare (15 July 2009 in Japan, 19
  April 2010 in the USA, 23 April 2010 in Europe), 3DS (7 July 2011 in
  Europe). Mr. Game & Watch's flag attack in Super Smash Bros.
- Iwata Asks, "Game & Watch", page 2,
  <https://iwataasks.nintendo.com/interviews/clubn/game-and-watch-ball-reward/0/1>:
  Makoto Kano: "Starting with the second title, Game & Watch: Flagman ...
  the thousands place was just a 1"; showing AM and PM and a lone 1
  saves segments, "We wanted to use those four segments for gameplay. So
  the highest the counter could go was 1999." Footnote 12: "A flagman
  showed random numbers on flags and his feet and players had to press
  corresponding numbers in the same order. Released in June 1980."
- Nintendo Life, Corbie Dillard, "Game & Watch Flagman Review (DSiWare)",
  26 April 2010, 7 out of 10,
  <https://www.nintendolife.com/reviews/2010/04/game_and_watch_flagman_dsiware>:
  Game A is like Simon, the sequence one flag longer each time, a point a
  sequence; Game B "is more of a test of reflexes than memory", a point a
  right press, "three misses and it's game over".
- Phil Salvador, "Is this the first Nintendo commercial?", Video Game
  History Foundation, 13 June 2024,
  <https://gamehistory.org/mego-time-out-commercial/>: Mego sold four of
  the first Game & Watch units in the USA as its Time-Out line, Flag Man
  among them, made by Nintendo and the same as the Japanese units.
- MAME 0.289, `src/mame/handheld/hh_sm510.cpp`, the block for FL-02:
  Sharp SM5A "FL-02 2005 (no decap)"; R3 K1-K4 the buttons 1-4, R4 K1
  Time, K2 Game B, K3 Game A; "Infinite Lives (Cheat)" on B (beta),
  "factory test, unpopulated on PCB -- only works after power-on"; ACL.

## Features

| Feature | Status | Where |
|---|---|---|
| A clock between games, 12-hour | live | add_second, add_hour (no AM or PM: 12:59 goes to 1:00) |
| The time set after power on, button 1 the hours, 2 the minutes | live | setting_loop, set_key, set_step |
| Game A: repeat the flags the flagman shows, one more each round | live | add_flag, show_next, a_check |
| A point a sequence in Game A | live | count_to_score: the score is the length of the last complete round |
| Game B: press the number shown, quickly | live | b_new_number, b_key |
| A point a right press in Game B | live | b_key, a_next: score_up, count_to_score |
| Game B gets faster | live | b_bar_start, b_speed: a bar is 0.32 s at 0-9 points and 0.040 s from 60 |
| Three misses end the game; a miss for a wrong button or a press too late | live | miss |
| The time limit shown as bars | live | draw_bars: five bars, Game A 1.04 s each |
| A best score for each game, shown while Game A or Game B is held | live | show_best, hold_wait, compare_best |
| The counter's thousands place is only a 1, up to 1999 | differs | the score has two digits and goes back to 00 at 100 (score_100); the lone 1 is the tens of the hours, for 10-12 o'clock |
| AM and PM shown | differs | the screen has no AM or PM segment; the clock never says which |
| Infinite Lives test pad | live | miss: TB; held, a miss takes none |
| The pad only works after power on | live | held at power on it lights the whole screen instead (lcd_test) |

## Beyond the documentation

Found in the code, not in the manual.

- **Each flag has its own note**, falling from flag 1 to flag 4: about
  2,640, 2,270, 1,940 and 1,740 Hz (play_tone; *live* from the buzzer's
  edges).
- **Game B's press is one note off.** After a right press the flagman's
  tone is chosen from the button's bit instead of its number, so box 1
  sounds flag 2's note, box 2 flag 3's, and boxes 3 and 4 flag 4's
  (play_tone).
- **Past 60 flags, nothing new.** The sequence has room for 60 flags.
  From the 61st flag on, add_flag writes nothing, and each "new" flag is
  one of the first 40 again, in a fixed shuffled order (get_flag,
  over_60; *live*).
- **100 points.** At 100 the best becomes 99, the score 00, the flagman
  raises both feet to a fanfare of four tones, played over and over for
  two to three seconds, and the game goes on with the misses kept (score_100; *live* in both
  games). Game A starts a new sequence over the old one.
- **Game A never speeds up.** Each press gets 5.2 s of bars, at every
  length (a_bar_start).
- **Presses during a tone are lost.** The program does not read the
  buttons while a flag's tone plays (play_tone runs before a_wait or
  b_wait).
- **Two buttons at once are a miss** (a_key, key_index_34: the bits make
  no index; b_key: no box matches).
- **Holding a button stops the bars.** After a press is taken, both games
  wait for the button to go up with no time limit, and the bars do not
  run (a_wait, b_wait; *live*: Game A held 12 s, no miss).
- **Buttons after a game.** In the minutes after a game, buttons 1-4 make
  the flagman raise that flag (woke_no_key, over_button).
- **The clock's flagman** waves flags 1, 2, 4 and 3 in turn, one a
  second (clock_second).
- **The last screen of a game stays 5 to 6 minutes**, then the clock
  comes back by itself (over_sleep, minute_went).
- **The screen blinks off** for 0.28 s when a game is started from the
  clock (wake_for_game).
- **The minute button carries into the hour.** In the time's setting,
  button 2 past :59 moves the hour on too (set_step uses add_minute).
- **The clock starts from :00 seconds** when the setting is left
  (leave_setting: IDIV, TG).

## Open questions

None.

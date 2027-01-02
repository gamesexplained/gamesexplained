# Vermin — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, read on 1 January 2027:

- Wikipedia, "List of Game & Watch games",
  <https://en.wikipedia.org/wiki/List_of_Game_%26_Watch_games>: Vermin,
  "The Exterminator" in North America, 10 July 1980, Silver series, model
  MT-03. Its table gives more than 1,000,000 sold and its text 500,000,
  so the figure is not settled. Moles try to get into the player's
  garden, and the player hits them with a hammer. DSiWare: 15 July 2009 in
  Japan, 5 April 2010 in the USA, 9 April 2010 in Europe.
- Super Mario Wiki, "Vermin", <https://www.mariowiki.com/Vermin>: 10 July
  1980, Silver series. Game A has four places for moles and Game B five;
  a point a mole; the moles move faster as the game goes on; a mole left
  for a few seconds is a miss; three misses end the game, and "Misses
  cannot be cleared at all in this Game & Watch title". Remade in Game &
  Watch Gallery (Gallery Corner) and Game & Watch Gallery 2.
- Nintendo Life, Corbie Dillard, "Game & Watch Vermin Review (DSiWare)",
  8 April 2010, 8 out of 10,
  <https://www.nintendolife.com/reviews/2010/04/game_and_watch_vermin_dsiware>:
  the hammers strike by themselves when the man is in place. Game A has
  four moles and starts slowly; Game B has all five, much faster and more
  often. Three misses in both.
- Phil Salvador, "Is this the first Nintendo commercial?", Video Game
  History Foundation, 13 June 2024,
  <https://gamehistory.org/mego-time-out-commercial/>: Mego sold four of
  the first Game & Watch units in the USA as its Time-Out line, Vermin
  among them as Exterminator, made by Nintendo and the same as the
  Japanese units.
- MAME 0.289, `src/mame/handheld/hh_sm510.cpp`, the block for MT-03:
  Sharp SM5A "MT-03 5012 (no decap)"; K1 Time, K2 Game B, K3 Game A, K4
  "Infinite Lives (Cheat)", "factory test, unpopulated on PCB -- disable
  after boot"; Right on BA, Left on B, both active low; ACL.

- Nintendo, "Iwata Asks: Game & Watch", five pages from
  <https://iwataasks.nintendo.com/interviews/clubn/game-and-watch-ball-reward/0/0>:
  Kano designed the cases and the plates round the screens, Izushi and
  Yamamoto took turns writing the programs, and the counter from Flagman
  on could go to 1999. It never mentions Vermin.

## Features

| Feature | Status | Where |
|---|---|---|
| A clock between games, 12-hour | live | clock_second, add_second, add_hour (no AM or PM) |
| The time set after power on, Left the hours, Right the minutes | live | time_keys, hour_button, minute_button |
| The man walks left and right between three places | live | read_moves, move_left, move_right |
| The hammers strike by themselves | live | check_reach: no button for it |
| Game A: four moles | live | choose_mole, try_mole_1: mole 3, in the middle, is passed over |
| Game B: five moles | live | try_mole_3 |
| A point a mole | live | mole_is_hit, count_strike |
| The moles get faster as the score goes up | live | set_step_length, step_by_hundreds, step_by_tens |
| Game B is much faster than Game A | differs | only under 10 points (60 ticks a step against 96); from 10 points on the two have the same step at every score |
| Game B's moles come more often | live | next_mole: its waves have more moles close together |
| A mole left alone is a miss | live | mole_got_away, mole_walks_home |
| Three misses end the game | live | take_a_miss, last_miss_made |
| Misses cannot be cleared | confirmed | the program writes misses_left only to set 3 or take 1, and set_time's start leaves it 0 |
| A best score for each game, shown while Game A or Game B is held | live | game_chosen, end_tune_over |
| Infinite Lives test pad | live | one_step_deeper: held, a miss takes none |
| The pad must be off at power on | live | start_up: held, it lights the whole screen (screen_test) |

## Beyond the documentation

Found in the code, not in the manual.

- **Going past 999.** One more mole at 999 makes the score 000 and the
  best score 999, whatever it was, and the moles go back to their slowest
  speed (score_past_999; *live* in both games, played from power on by button
  presses alone: 9.5 minutes of Game B, 13 of Game A).
- **The moles come in waves.** A wave has a gap, 3, 2, 1 or 0, and a
  size. Game A: 9 moles at gap 3, 8 at gap 2, 2 at gap 1, 4 at gap 0,
  then 4, 8, 2, 4 for ever. Game B: 3, 4, 4, 8, then 1, 4, 4, 8. A mole
  starts every third step at gap 3, every second at 2, and every step at
  1 and 0 (next_mole; *live*).
- **The middle mole is never drawn by lot.** The random number picks hole
  1, 2, 4 or 5. Mole 3 starts only when the pick's hole is busy and the
  search passes on through hole 1. Of 20,000 moles in Game B it was 2,804,
  the fewest of the five (try_mole_1; *live*).
- **Two moles never come out together.** At most one starts in a step and
  each needs three steps, so one at most comes out in any step
  (next_mole, move_moles_up).
- **The man can hit as he arrives.** A mole can be hit during the whole
  step it is out, at the moment the man gets there (moved_in_play).
- **A missed mole stops the game.** It walks home one mound at a time at
  the slowest speed, and until play goes on no other mole moves. The miss
  is marked 3.5 s after it escapes, and play goes on after 4.6 s
  (mole_got_away, mole_walks_home; *live*).
- **A move at the last moment stretches the step.** The ticks are
  compared digit by digit, and a move adds 3, so 37 becomes 40, which does
  not count as past 39. The step then lasts to 49: 0.52 s in place of
  0.42 s at 150 points. It happens from 150 to 249 and from 700 to 899
  points, where the step's length ends in 8 or 9 (step_is_over; *live*,
  by button presses in play: `test_films.js`, the film `save`).
- **Two buttons at once.** With both held the man stands still. When one
  is let go he moves one place towards the one still held, so a tap of
  Right with Left held moves him left (read_moves; *live*).
- **A bounce adds a minute.** In the setting, a contact that opens for
  less than about 10 ms adds a minute (Right) or an hour (Left) at once
  and lights a stray shape, 3.0.0 or 3.1.0 (right_is_up; *live*).
- **The man walks on after the game.** On the last screen Left and Right
  still move him (walk_after_game; *live*).
- **The last screen stays 5 to 6 minutes**, then the clock comes back.
- **The clock plays a show of ten seconds**: the man walks over and hits
  mole 5, then mole 1 (clock_second; *live*).
- **A third sound is never played** (unused_click).
- **At power on** the unit shows 12:00 with all five moles out and the
  three misses lit, and waits for the time to be set. Time, Game A or
  Game B starts the clock, from second 0 (*live*).
- **A game cannot be left.** Time, Game A and Game B do nothing during
  one; only the third miss ends it (*live*).
- **The test pad alone, in the clock, starts a Game A** (clock_to_game;
  *live*).
- **Mole 4 is the second rarest in Game B.** Its hole is tried after hole
  3, which is seldom busy, so few moles are passed on to it: 850 of
  20,000, against 1,401 to 2,804 for the others (*live*).
- **The minute button carries into the hour** when the time is set past
  :59 (minute_button).

## Open questions

- How many units of Vermin did Nintendo sell? Wikipedia's page gives two
  different figures.

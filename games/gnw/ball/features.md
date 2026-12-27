# Ball — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, read on 16 December 2026:

- The Super Mario Wiki's page on the game, <https://www.mariowiki.com/Ball>:
  released on 28 April 1980 in the Silver series, the first Game & Watch;
  Toss-Up in the USA. Juggle the balls as long as possible; one ball
  broken is the game over, "one chance to play", unlike the later units.
  Game A two balls, a point a catch; Game B three balls, ten points a
  catch. No music. Remade as Mario the Juggler (1991); in Game & Watch
  Gallery 2; Mr. Game & Watch's throws in Super Smash Bros. refer to it.
- Wikipedia, "Ball (video game)", <https://en.wikipedia.org/wiki/Ball_(video_game)>:
  Nintendo R&D1; director Gunpei Yokoi, programmer Satoru Okada, artist
  Makoto Kano; about 250,000 made (DS Fanboy); in North America Time-Out:
  Toss-Up, sold by Mego. The DSiWare release (July 2009 in Japan, April
  2010 in the USA and Europe) and the Club Nintendo reproduction (Japan,
  April 2010; North America, February 2011; Europe, November 2011), which
  adds a mute on Time. Reviews of the DSiWare release in Nintendo Life,
  IGN and MTV. Ball, reskinned, is in the Game & Watch: Super Mario Bros.
  unit of 13 November 2020.
- Iwata Asks, "Game & Watch" (the Club Nintendo reproduction), five pages,
  <https://iwataasks.nintendo.com/interviews/clubn/game-and-watch-ball-reward/0/0>
  to `/0/4`, with Makoto Kano and the programmers Izushi and Yamamoto. Page 2:
  the chip drives 72 segments; Ball's four-digit counter for the points
  and the time takes 28 (seven by four) and leaves 44 for the juggler and
  the balls; there is no colon, so the clock was probably added late;
  from Flagman on the thousands place was only a 1, so those counters
  stop at 1999. Page 3: "in situations where the players were likely to
  think they had caught it, the game would also recognize it as such.
  They hadn't caught it according to the signal, but we made the game's
  judgment a little loose." Page 5: the original could not turn the
  sound off; "none of the relevant documents were around anymore".
- MobyGames, summarised by a web search on 16 December 2026 (not opened):
  Ball was to be called "Acrobat", hence AC-01.
- MAME 0.289's driver block for AC-01 (`src/mame/handheld/hh_sm510.cpp`):
  the Sharp SM5A labelled AC-01 5009, not decapped; one row of buttons
  wired to ground, K1 Time, K2 Game B, K3 Game A, K4 an "Invincibility
  (Cheat)" test pad, unpopulated on the board, "disable after boot";
  right on alpha and left on beta, both active low.
- reference/photo-unit.jpg: Joshua Murphy, public domain,
  <https://commons.wikimedia.org/wiki/File:Game_%26_Watch_Ball.jpg>,
  re-encoded without its metadata. The face reads LEFT, RIGHT, GAME A,
  GAME B, TIME and ACL: no alarm.

## Features

| Feature | Status | Where |
|---|---|---|
| A clock, shown at rest | live | clock_wake $0060, clock_second $0002, show_clock $0007; the time 1:00 to 12:59, no AM or PM, no colon (add_hour $0566) |
| Game A with two balls, a point a catch | live | place_balls $0380 (the middle and outer balls), score_catch $030C adds 1 to the units |
| Game B with three balls, ten points a catch | live | place_balls $0380 (all three), score_catch $030C adds 1 to the tens |
| The juggler's hands move left and right | live | read_pad $0200: three poses in juggler_pose ($3B), each with both hands; left adds one, right takes one |
| One dropped ball breaks and ends the game | live | move_outer $02C7, move_middle $02DE, step_b $0280 reach a CRUSH place; ball_fell $02D1, best_update $0240 |
| A catch judged a little loose, so a near miss counts | live | catch_check $00C0 runs after every step and every lean, so a ball waiting at its hand's place can still be caught until its next move; a lean in the last pass before that move is too late |
| The Invincibility test pad | live | read once at power_on $03D8 (pad_cheat); main_loop $0306 then runs pad_catch $06C0 and pad_outer $0700, copies of the catch tests without the pose test |
| A four-digit counter for the points and the time | live | digit_0-digit_3 ($04-$07), draw_digits $0440; the score runs to 9999 and goes on from 0000 (add_point $00AA) |
| The game speeds up | live | set_period $0500 and slow_start $0680: the period falls with the score, and from 400 points (4,000 in Game B) each hundred starts again at 8 |

## Beyond the documentation

- With the period at 15, a lean that catches a ball at a pass count of
  13 makes the next step wait until 31 passes (step_due $045F,
  score_catch $030C).
- Below a period of 7 the ball that moved is drawn in its old place as
  well as its new one (old_places $0355, draw_trail $035A).
- Each pass of the main loop takes the same time wherever the balls
  are (even_out $0340).
- Five to six minutes after a game the unit goes back to the clock
  (over_minute $0603).
- A held button in the time's setting repeats every quarter second on
  the divider (set_loop $0590).
- turn_ball ($0451), dir_to_carry ($04DA) and period_carry ($0534) never
  run.
- Counted in catches, Game A and Game B have the same periods after
  Game A's first ten catches (set_period uses the digit a catch adds
  to); a Game B ball still moves two thirds as often, waiting for two
  others.
- Past 9999 the score reads 0000 and Game A goes back to its slow start,
  period 30 (slow_start $0680).

## Open questions

- Whether the real unit runs at the speeds and pitches these pages give:
  they come from MAME's model of the SM5A, a cycle for each byte run at
  16,384 cycles a second, which was not checked on Ball's own chip (MAME's
  notes say it was not decapped).

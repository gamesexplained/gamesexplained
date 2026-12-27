# Ball — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. *Live*
facts were observed on the kit's machine, `kit/gnw/sm5a.js`, on 16
December 2026, with the scripts in `work/tools/` (not committed).

## Build

- MAME's ROM set `gnw_ball`: `ac-01`, 1,856 bytes, CRC32 ac94e6e4,
  SHA-1 8270cb61f9fbff252eafec411b4c67f0171f8687, the Sharp SM5A's mask
  ROM of Ball (AC-01), as MAME 0.289 lists it. MAME's notes say this chip
  was not decapped.
- The program and the data cells are listed in the kit's logical order
  (`kit/cpu/sm5a.py`): the ROM at $0000-$073F, 29 pages of 64 bytes in
  the order the program counter steps; the cells at $1000-$104C.
- The program uses pages $00-$1C. Pages $1B and $1C hold the
  Invincibility pad's copies of catch_check and catch_outer (pad_catch,
  pad_outer), reached only through pad_cheat. A run of SKIP fills the end
  of most pages, and every page's step $3F is a TR $00 that the program
  counter never reaches.

## The pins

- One row of buttons is wired to ground, so every KTA reads it: K1 Time,
  K2 Game B, K3 Game A, K4 the Invincibility pad. Right is alpha and left
  is beta, both low when pressed (read_pad, set_loop). Nothing selects a
  row with R: ATR only toggles R1, the buzzer.
- power_on reads the pad once: held then, pad_cheat ($35) bit 0 is set.
  read_keys masks K4 off, so the pad starts nothing; key_let_go reads it
  unmasked, so a game waits to start while the pad is held. *Live*: held
  only after a game had started, the pad changed nothing and the game
  ended.

## Memory layout

| Thing | Where |
|---|---|
| The four digits | digit_0-digit_3 ($04-$07), latches 0-3, drawn with DTW |
| The screen's segment cells | lcd_08-lcd_0C ($08-$0C) on H1 and lcd_18-lcd_1C ($18-$1C) on H2, latches 4-8 (write_row) |
| The balls' places | inner_ball, middle_ball, outer_ball ($10-$12); as shown, $00-$02; as last saved, $20-$22 |
| The period and the pass count | period_lo, period_hi ($26, $27); pass_lo, pass_hi ($36, $37) |
| The juggler | juggler_pose ($3B): 0 leaning right, 1 upright, 2 leaning left |
| The balls' ways | ball_dirs ($3A): bit 0 inner, bit 1 middle, bit 2 outer; set is going left |
| Whose turn | turn_flags ($39) |
| The game | game_key ($2A): bit 2 Game A |
| The buttons and the crash | pad_flags ($2B) |
| The best scores | best_a ($40-$43), best_b ($44-$47) |
| The time | hour_tens to minute_units ($48-$4B), second_tens ($4C), second_units ($3C) |
| The pad | pad_cheat ($35) bit 0 |

## The balls and the juggler

- Three arcs of places, each counted from the juggler's left hand over
  the top to his right: the inner ball 1-8, the middle ball 1-10, the
  outer ball 1-12. One past either end is a CRUSH: 0 on the left, and 9,
  11 or 13 on the right (move_outer, move_middle, step_b). Game A plays
  the middle and outer balls, Game B all three (place_balls).
- The juggler has three poses, each one segment for both arms: leaning
  right puts his left hand under the inner arc and his right under the
  outer; upright puts both under the middle arc; leaning left puts his
  left under the outer and his right under the inner (draw_pose, segment
  map in `ctl_cells.txt`). Left leans him one pose left, right one pose
  right, on a new press only, and not while the other is held (read_pad).
- A ball at its end place going toward it is caught when the pose has a
  hand there: it turns, and the score goes up (catch_check, catch_middle,
  catch_outer, score_catch). The test runs after every step and after
  every lean, so the catch is judged for the whole time the ball waits at
  the hand, but for the last pass before its move: a lean then counts a
  pass, and main_loop tests for a step first. *Live*: Game A, the middle ball reached 1 with the juggler
  leaning right; a press of left up to 0.75 s later caught it, the ball
  left for the CRUSH at 0.78 s, and a press at 0.8 s was too late.
- One ball in a CRUSH ends the game: there are no misses to count
  (ball_fell, after_draw). *Live*.

## Steps and the pace

- The main loop reads left and right eight times for each pass it
  counts (poll_loop). A step comes when the pass count reaches the period
  (step_due), and the period is taken off the count (step_now). *Live*:
  at the start of Game A, period 30, steps came 6,458 cycles apart
  (0.39 s); at period 3, about 1,460 (0.09 s).
- In Game A the middle and outer balls take turns, one step each; in
  Game B the inner, middle and outer balls move in turn (step_a,
  step_b). So a ball moves once every two steps in Game A and once every
  three in Game B.
- The period (set_period, slow_start), with h the hundreds and t the
  tens in Game A, or the thousands and hundreds in Game B: 18 - 2h - t
  for h up to 3; from h = 4 (in Game A also from 1,000) 8 - t, never
  below 3. Game A below ten points uses 30 (0-4 points) and 25 (5-9).
  *Live*: every score from 0 to 9999 in both games, with set_period run
  alone; the periods seen in play at 0, 10, 99, 100, 390, 400 and 9999 points match it.
- A catch adds two to the pass count (score_catch), so the next step
  comes a little sooner. step_due compares the count with the period a
  digit at a time, so with the period at 15 ($0F) a count that jumps
  from 14 to 16 ($10) is not taken for a step until 31 ($1F). A lean
  that catches a ball when the count is 13 does that: the lean counts
  one pass and the catch two. *Live*: Game A, period 15, the outer ball
  waiting at the left hand with the juggler upright; left pressed at a
  count of 8 or 12, the next step came 2,583 cycles after the moment
  set up; pressed at 13, 5,578.
- even_out waits for each ball's place so that a pass takes about the
  same time wherever the balls are. *Live*: from after_step to main_loop,
  634 to 640 cycles for six different sets of places.
- With the period under 7 (old_places, draw_trail) the balls' saved
  places are drawn as well as their new ones, so the ball that moved shows
  in its old place and its new one. The saved places are copied at the
  game's start and, at each step, the place of a ball that is not moving
  (save_place); that ball is the next to move, so its saved place is
  where it was before its own move. *Live*: at 390 points, period 3,
  three ball segments lit for Game A's two balls; at 50 and 90 points,
  two.

## Points and the best score

- A catch scores one point in Game A and ten in Game B (score_catch,
  add_point). The four digits run to 9999 and then go on from 0000.
  *Live*: 9998 and three catches made 0001.
- After a CRUSH a higher score becomes that game's best (best_update,
  compare_best). Holding Game A or Game B shows that game's best until
  the key is let go; the game starts on the release (over_key,
  show_best, key_let_go). *Live*.

## The clock

- The time runs 1:00 to 12:59 with no AM or PM and no colon; the seconds
  are counted and not shown (add_second, add_minute, add_hour). The clock
  keeps time during a game too (after_step, second_tick).
- Power on sets 12:00 and starts the time's setting: right adds a
  minute, left an hour, at once and every quarter second while held;
  Time goes to the clock and Game A or Game B starts that game
  (set_loop, leave_set). *Live*: right held 2 s added nine minutes, at
  0.25 s intervals.
- In the clock, each second the demo's ball moves one place on the outer
  arc and the juggler leans to meet it, then the chip sleeps (clock_second,
  demo_step_right, demo_left). *Live*.
- After a game over the unit goes back to the clock after five to six
  minutes (over_minute). *Live*: 339 s after the CRUSH.

## Sound

- One pin, R1, moved by ATR. *Live*, each routine run alone: the outer
  ball's move, 2,521 Hz for 10.5 ms (outer_beep); the middle ball's,
  2,048 Hz for 10.5 ms (middle_beep); the inner ball's, 1,638 Hz for
  10.1 ms (inner_beep); a catch, 1,024 Hz for 16 ms (catch_sound); a
  CRUSH, about 817 Hz for 313 ms (crash_sound: 20 cycles a round, 21 on
  the rounds that carry).

## The Invincibility pad

- With the pad held at power on, main_loop runs pad_catch and pad_outer,
  copies of catch_check and catch_outer in which each jump on the pose
  test is a SKIP: every ball that reaches its hand's place is caught.
  *Live*: Game B left alone for 120 s scored 580 and never ended.

## The listing's error rate

A sample of 60 of the listing's 167 comments, drawn with seed 20261216
and checked by claude-fable-5-2 on 16 December 2026, found 8 with a
wrong detail and none wrong outright (13.3 %, 95 % interval 6.9 % to
24.2 %): a label that does not exist (to_right_four in show_clock); two
pitches measured from the first edge to the last (catch_sound 1,020 Hz
for 1,024, outer_beep 2,532 for 2,521); a catch window said to last to
the ball's move, when a lean in its last pass is too late (catch_middle);
a first step said to come at once (new_game); the period-15 miss above,
which step_due's comment said could not happen; the flag a CRUSH sets
credited to move_ball (pad_flags); and 12:00 credited to power_on
(hour_tens). All 8 are corrected, with the comments that held the same
beliefs: inner_before's "nothing reads them" and crash_sound's "the same
time each way". 8 of 60 is over the mark, so an audit of every comment
is recommended.

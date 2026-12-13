# Chef — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. *Live*
facts were observed on the kit's machine, `kit/gnw/sm5a.js`, on 3
December 2026, with the scripts in `work/tools/` (not committed).

## Build

- MAME's ROM set `gnw_chef`: `fp-24`, 1,856 bytes, CRC32 2806ab39,
  SHA-1 18261a80eec5bf768bb88b803c598f80e078c71f, the Sharp SM5A's mask
  ROM of Chef (FP-24), as MAME 0.289 lists it.
- The program and the data cells are listed in the kit's logical order
  (`kit/cpu/sm5a.py`): the ROM at $0000-$073F, 29 pages of 64 bytes in
  the order the program counter steps; the cells at $1000-$104C.
- Chef shares no code with Fire, Parachute, Octopus or Popeye: a search
  for every run of 8 bytes found at most 12 bytes in common, all on page
  $1C. *Live*.

## The pins

- Left and right are R3's K4 and K3 (read_pad, $00C0); Time, Game B,
  Game A and Alarm are R4's K1-K4 (read_r4, $0456). R2 is never selected:
  every value written by ATR outside the tones has bit 1 set.
- power_on ($03C0) waits while alpha reads low ($03CA) and while beta
  reads low ($03D0). Alpha is MAME's "Infinite Lives" pad, active low;
  beta is not wired, and MAME's core reads it as 1. *Live*: with beta
  low the unit stays on the power-on screen.
- The Infinite Lives pad is read again only when a miss is counted
  (TA at $0223, miss_run): held, the miss is not counted. Held at power
  on, it holds the unit at $03CA until it is let go.

## Memory layout

| Thing | Where |
|---|---|
| The screen's segment cells | H2: lcd_04 ($04), lcd_08-lcd_0C ($08-$0C); H1: lcd_14 ($14), lcd_18-lcd_1C ($18-$1C); the digits digit_4-digit_6 ($05-$07), with extra segments in flags_3A bit 2 (the colon), xseg_5 ($15) and xseg_6 ($16) bit 0 |
| The period and the wait | period_lo, period_hi ($00, $01); wait_lo, wait_hi ($10, $11) |
| The time and the alarm | time_of_day ($24-$29, hours' tens with PM in bit 1, to seconds' units); alarm_time ($34-$37) |
| The best scores | best_a ($20-$22), best_b ($30-$32) |
| The score and the misses | game_score ($40-$42); miss_count ($3C) |
| The food | next_column ($2A), the next column to move; going_up ($2B), one bit a column |
| Random | rand_state ($2C) |
| The bonus | bonus_count ($33) |
| Flags | flags_38-flags_3B ($38-$3B), flags_4A ($4A); idle_mins ($49) |

## The food

- Each column's food has five places, from the top down to the pan, and
  moves one place at its column's turn (col1_step to col4_step,
  $0580-$0697), up or down by its bit of going_up. The turns go column
  1, 3, 2, 4 (col_step, $0580: column 0, 1, 2, 3). Game A has three
  foods and passes column 4's turn over at once ($058A). *Live*: the
  step log shows each column moving at its value of next_column.
- Going up, a food at the top turns down; lower down, coin_flip's C turns
  it down. coin_flip's C follows rand_state alone, from 0 set at 3 calls in 8 in
  the order 0, 0, 1, 0, 0, 1, 0, 1. *Live*.
- Going down, a food on the pan goes to its column's mouse: a miss
  ($05BA and the like, to miss_begins $001C).
- The chef catches a food on his pan (catch_check, $028C) after every
  move and every column step. A food that has come down onto his pan in
  this very step is left there until the next step (catch_ok, $03EF).
  *Live*: column 2's food reached the pan at 3.90 s with the chef under
  it and was flipped at the next step, 4.23 s. In the clock's demo
  catch_ok answers a catch before it compares, so the demo's chef
  never waits the extra step.
- The cat ($0698): in a game when next_column is 2, and in the demo at each
  step, coin_flip's C holds the fork out (clear) or draws the head alone
  (set). While the fork is out, column 1's food at place 3 stays there
  (col1_step), is turned to fall, and its turn is passed over when it is
  next (cat_step, $06B4).

## The pace

- A step comes after the period plus one counted passes (step_due
  $009C, count_wait $0404). *Live*: 23 passes, 0.25 s apart, at the
  start; moving adds no step, and steps came 0.26 s apart while the
  chef moved every 0.2 s.
- The period starts at 1, 6, that is 22 (game_start, $02D2). Each new
  ten takes 1 off, never below 6; each new hundred adds 7, but 900 adds
  0, the skipped LAX 7 letting the LAX 0 after it load (after_point,
  $0500). Past 999 the score is 000 and 7 is added as at a hundred.
  *Live*: 0, 9 before 100, 200 and 500 became 1, 0; 0, 9 before 900
  stayed 0, 9; 999 went to 000 with the period 1, 0.

## Points, misses and the bonus

- A point for each catch (catch_point, $0240), in decimal; the best of
  the game is copied from the score when the score passes it
  (best_check, $052D).
- A miss: after a wait of half a second (half_second_wait $012D, *live* 8,817
  cycles) the mice run right one place a round, beeping, about 0.18 s
  a round, and the miss is counted when the far-right mouse is reached
  (miss_run, $0200); the third ends the game. The
  marks are lit from the right (show_misses, $00A7). *Live*.
- At 200 and 500 with a miss shown, the bonus: eleven steps in which
  the food stands still and the marks blink, then the misses are
  cleared (after_point $0522, catch_sound $054A, bonus_step $055F).
  Without a miss nothing happens.
- After a game over the chip does not sleep; left and right still move
  the chef, and five minutes on the unit goes back to the clock
  (idle_mins, $49). *Live*.

## The clock and the alarm

- Power on and ACL clear rows 2 and 3, set the time to 12:00 AM and the
  alarm to 12:00 PM, light every segment and start the time's setting:
  left adds an hour, right a minute, held repeating every quarter second
  after half a second (power_on $03C0, set_loop $0380, held_pad $03A6).
  *Live*: three presses of right gave 12:03; held 3 s, 12:14.
- The hours run 1 to 12: 11 goes to 12 with PM flipped, 12 to 1
  (hour_up, $04D3). *Live*: 11:59:59 AM to 12:00 PM, 11:59:59 PM to
  12:00 AM, 12:59:59 PM to 1:00 PM.
- Alarm flips the alarm on and off (the kettle) and starts the alarm's
  setting, which shows the alarm in the time's place (swap_alarm, $0473);
  Time goes back to the clock. Holding Time in the clock shows the
  alarm. Five minutes after the last press the alarm's setting goes
  back to the clock by itself. *Live*.
- At a new minute with the alarm on and equal to the time, it rings for
  that minute: each second a buzz of 2,048 Hz for its first quarter,
  and the kettle's steam in its first half (show_end $019D, show_clock
  $001F, buzz $049C).
- The clock's demo: four foods, a step a second, a chef who walks by
  himself (clock_second $01C0, demo_chef $01D9, demo_pick $0710). A
  fallen food stays with its mouse until all four have fallen; then the
  demo starts again (demo_mice, $0726).

## Sound

- One pin, R1, moved by ATR: the step's click (step_click, $0235, 48 edges in
  202 cycles), the catch's beep (tone_short, $0484: 1,024 Hz, 1,044
  cycles), the misses' and mice's beep (tone_long, $0480: about 819 Hz,
  2,598 cycles) and the alarm's buzz (alarm_buzz, $049C, 2,048 Hz). *Live*.

## The listing's error rate

A sample of 60 of the listing's 165 comments, drawn with seed 20261203
and checked by claude-fable-5-2 on 3 December 2026, found 6 wrong (10
%, 95 % interval 4.7 % to 20.1 %): a "never ran" written before the
last coverage run (lower_pans), a press while the other button is held
placed at the wrong exit (read_pad), the miss's half-second wait put in
every round of the mice's run when it comes once (miss_run), eleven
rounds of the debounce for twelve and the R pins' sense (read_r4),
digit 10 called blank and two names that do not exist (digit_4), and
columns 2 and 3 swapped in column's values (column). All 6 are
corrected, with three more "never ran" of the same kind ($03FE, $05CA,
$0389) and the alarm's setting read the wrong way round in show_end.
6 of 60 is over the mark, so an audit of every comment is recommended.

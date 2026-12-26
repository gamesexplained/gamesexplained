# Flagman — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. *Live*
facts were observed on the kit's machine, `kit/gnw/sm5a.js`, on 21
December 2026, with the scripts in `work/tools/` (not committed).

## Build

- MAME's ROM set `gnw_flagman`: `fl-02`, 1,856 bytes, CRC32 cc7a99e4,
  SHA-1 d03d9a6b278bc11df7839708831241b5fa805f69, the Sharp SM5A's mask
  ROM of Flagman (FL-02), as MAME 0.289 lists it. MAME's notes say this
  chip was not decapped.
- The program and the data cells are listed in the kit's logical order
  (`kit/cpu/sm5a.py`): the ROM at $0000-$073F, 29 pages of 64 bytes in
  the order the program counter steps; the cells at $1000-$104C.
- The program uses pages $00-$17. Pages $18-$1C are SKIP with a TR $00
  at each end, never reached; a run of SKIP fills the end of most pages,
  and every page's step $3F is a TR $00 the program counter never
  reaches.

## The pins

- R3 K1-K4 are the buttons 1-4 (bits 1, 2, 4, 8), R4 K1 Time, K2 Game B,
  K3 Game A. ATR 11 selects R3 (read_buttons), ATR 7 R4
  (read_game_keys), ATR 3 both, for sleeping (sleep_keys, over_sleep).
  R1, the buzzer, is bit 0 of the same ATR: every tone writes 0 and 15.
- The Infinite Lives pad is beta, low when held. TB reads it at power on
  (power_on: held, lcd_test) and at every miss (miss: held, no miss is
  counted). Alpha is not wired and not read.

## Memory layout

| Thing | Where |
|---|---|
| Game A's best, tens and units | $00, $01 (best_a_tens, best_a_units) |
| the flagman's left side: arm up, arm down, leg up, leg down | $02 bits 0-3 (lcd_left) |
| the four number boxes | $03 bits 0-3 (lcd_boxes) |
| the four digits | $04-$07 |
| misses left (in a game) / hour units (clock) | $05 |
| score tens, units (game) / minutes (clock) | $06, $07 |
| top bar, colon | $08 bits 0, 1 |
| the other four bars, bottom one bit 0 | $09 |
| the flagman's right side: leg down, leg up, arm down, arm up | $0A bits 0-3 (lcd_right) |
| Game B's best | $0B, $0C |
| Game A's sequence, two flags a cell | $10-$19, $20-$29, $30-$39 |
| last button / random index | $1A (key) |
| mode: Game B, button held, a press's tone or a pause to come, the game ending | $1B bits 0-3 |
| a miss to replay; set at 100, never read; Time taken | $1C bits 0, 1, 2 |
| the count: Game A's position, Game B's score | $2A, $2B |
| flags up | $3A |
| time bars; minutes to the clock after a game | $3B |
| the time, hour tens to second units | $44-$49 |
| delay and tone counter; a bar's steps | $4B, $4C |

## Timing

- There is no interrupt. The clock is the 1 Hz flag: tick (TG) calls
  add_second in every loop of a game, so the time keeps running.
- delay A waits (16 - A) steps of 28 ms (*live*: delay 0 450 ms, 8 225
  ms, 13 85 ms). debounce is 10 ms.
- Game A: each bar is 12 steps of about 86 ms, 1.04 s (*live*), five
  bars, 5.2 s for each press; every press starts them again. A flag is
  shown for delay 12 and its tone, with delay 8 before it and delay 9
  after: about 0.66 s a flag. Between rounds, and after a miss, a pause
  of delay 0 twice, 0.9 s.
- Game B: a bar is 0.32 s at 0-9 points, 0.16 s at 10-19, then 0.083,
  0.073, 0.062 and 0.051 s for 20-59, and 0.040 s from 60 (*live*,
  b_bar_start, b_speed). The bars start after the number's tone.
- A miss's pause lasts until the 1 Hz flag has come twice: between one
  and two seconds (miss_tone).
- After a game the screen stays for 5 to 6 minutes, time_bars counting
  minutes from 6 (over_sleep, minute_went), then the clock.

## Controls

- In the clock, Time does nothing; Game A or Game B starts a game. Held,
  the game's best score shows; the game starts when Time, Game A and
  Game B are all up (show_best, hold_wait).
- Power on (and ACL) starts the time's setting at 12:00: button 1 adds
  an hour, 2 a minute, each repeating every quarter second while held
  (set_key: DTA reaches 4 after IDIV). The clock does not run while
  setting. Time, Game A or Game B ends it; the seconds start from 0.
- Button 2 past :59 carries into the hour (add_minute).
- A button read is taken once: mode bit 1 stays set until it goes up
  (test_held), and the buttons are not read during a tone. While a button
  stays down after a press, the bars do not run (a_wait, b_wait; *live*).
- After a game, buttons 1-4 raise that flag (over_button); Time brings
  the clock back at once (time_to_clock).

## Graphics

- 41 shapes in MAME's SVG: the flagman's body (7.0.0, always lit), his
  two arms and two legs each up (with a flag) or down (eight shapes),
  the four number boxes, five bars, the colon and 22 digit segments: one
  for the leftmost digit, which can only show a 1, and seven for each of
  the other three. The chip's other 31 segments have no shape.
- draw_screen shifts lcd_left in by WS, and again by WR when its bit 3
  is clear, so latch 2 holds the cell as it is; lcd_right, shifted
  last, goes into latch 8 by WS or WR as its bit 3 says. Latches 0 and 1 have no shapes (MAME's SVG).

## Mechanics

- Game A's sequence: position p is in row 1 + p / 20, column p mod 10,
  bits 2-3 for an even tens digit and bits 0-1 for an odd one (get_flag).
  A new flag is chosen at each round's start from DTA's two low bits
  (new_round, pick_random) and written at the position the score names
  (add_flag), so each round adds one flag at the end. A round shows
  positions 0 to the score, then takes the presses in order.
- Positions 60-99 read the cells of 0-39 through column_table: units 0-9
  give columns 4, 1, 7, 9, 2, 6, 3, 8, 0, 5 (over_60), and add_flag
  writes nothing at 60 or more (no_new_flag). *Live*: position 60 is
  position 4's flag.
- Game A's score is the length of the last round done (count_to_score);
  a miss replays the same round (after_miss, state_1c bit 0).
- Game B's number is DTA's two low bits at the moment its round starts
  (new_round); a right press scores, and the next number comes when the
  button is let go.
- The score is two decimal digits. At 100 (score_up skips) score_100
  sets the best to 99, the score to 00, and the game goes on (*live* in
  both games).
- The best is replaced when the score is at least the best
  (compare_best).

## Data tables

- bars_table ($0068): LAX 15, 7, 3, the bars for 5 or 4, 3 and 2.
- column_table ($009F): LAX 0, 5, 4, 1, 7, 9, 2, 6, 3, 8, entered from
  the end by the units (over_60).
- bit_table ($00E5): LAX 1, 2, 4, 8.
- index_table ($01CA), odd_table ($031F): runs of LAX for indexes.

## Sound

- One tone a flag: flag 1 about 2,640 Hz for 0.10 s (tone_flag_1), flag
  2 2,270 Hz for 0.12 s (tone_flag_2), flag 3 1,940 Hz for 0.11 s
  (tone_flag_3), flag 4 1,740 Hz for 0.11 s (tone_flag_4). *Live*, from
  the buzzer's edges on `kit/gnw/sm5a.js`.
- After a right press in Game B the tone is chosen by the button's bit, not its index (play_tone): box 1 sounds flag 2's note, box 2 flag 3's, boxes 3 and 4 flag 4's (*live*, the sample's checker).
- A miss: tone_flag_3 from 12 and tone_up from 13 in turn until two
  seconds' flags have come (miss_tone).
- 100 points: tone_flag_4 from 12, tone_flag_3 from 12, tone_6 from 11
  and tone_up from 13, over and over until time_bars, set to 3 after the drawing, has run out
  on the 1 Hz flag: two to three seconds, with the bars on the screen left
  as they were (fanfare_tones, fanfare_bar).

## The listing's error rate

- A sample of 60 of the 219 comments (seed 20261221), checked on
  claude-fable-5-2, found 7 wrong in a detail and none wrong outright:
  11.7 % (95 % interval 5.8 % to 22.2 %). All 7 are corrected, with the
  comments that said the same. An audit is recommended.

## Live tests

- `test_play.js` holds the Play tab's port to the chip in lockstep: all
  65 cells, the cycles since power on and the lit segments at every
  checkpoint, through eight sessions, and 52 named states reached.
  `test_sound.js` holds the six sounds the pages play to the chip, edge
  for edge; `test_speed.js` the bar times How it works shows.
- Every instruction runs in `work/tools/phases.js` but $0339 (add_flag's
  fall-through for an index above 3, which DTA's two bits cannot give)
  and each page's step $3F.

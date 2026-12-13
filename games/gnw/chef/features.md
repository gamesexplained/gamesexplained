# Chef — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, read on 3 December 2026:

- The Super Mario Wiki's page on the game, <https://www.mariowiki.com/Chef>:
  released in the Wide Screen series on 8 September 1981. A chef walks
  about a kitchen and keeps food in the air with a frying pan; one point
  for each food hit on the pan. A piece that reaches the floor is taken
  by a "rat thief", a miss. The cat on the left sometimes catches the
  leftmost food with a fork to keep it from falling. The food speeds up
  as the game goes on. The misses are cleared at 200 and 500 points;
  three misses end the game. Game A has three pieces of food, Game B
  four. In Game & Watch Gallery, Gallery 2 and Gallery 4; its B button
  move is the origin of Mr. Game & Watch's neutral special in Super
  Smash Bros.; its German name was "Die verrückte Küche".
- The Game & Watcher blog,
  <https://gameandwatcher.blogspot.com/2013/08/game-and-watch-chef-widescreen.html>
  (August 2013): about 1,000,000 made; says "FP" stands for Frying Pan.
  The cat holds the food with its fork and then drops it instead of
  tossing it, leaving little time to reach it. A mouse in the corner
  runs along the floor, picks the dropped food up and carries it away.
  Three lives; 999 the highest score; all lives restored at 200 and at
  500. The alarm's sign is a kettle, which whistles and steams when the
  alarm rings.
- A web search on 3 December 2026 summarised MobyGames (not opened, the
  page refused the fetch): Chef was to be called "Food Panic", hence
  FP-24. Arcade History's page (<https://www.arcade-history.com/game/100946/>)
  refused the fetch too.
- MAME 0.289's driver block for FP-24 (`src/mame/handheld/hh_sm510.cpp`):
  the Sharp SM5A labelled FP-24 51YB, die label CMS646, ROM ID 74 (the
  one SM5A of the 15 units that MAME's notes say was decapped); R3 K3
  right, K4 left; R4 K1 Time, K2 Game B, K3 Game A, K4 Alarm; BA
  (alpha) "Infinite Lives (Cheat)", a factory test pad, unpopulated on
  the board, that "only works after power-on"; no B port. The
  Elektronika Vesyolyy povar (Merry Cook, 1989) runs the same ROM with
  slightly different graphics.
- reference/photo-unit.jpg: Xabi Vazquez, 2008, CC BY 2.0,
  <https://commons.wikimedia.org/wiki/File:Chef_-_Game%26Watch_-_Nintendo.jpg>,
  re-encoded at 1000 pixels wide without its metadata.

## Features

| Feature | Status | Where |
|---|---|---|
| A clock with AM and PM, shown at rest | live | show_time $0115, add_second $04C3, hour_up $04D3; with a demo of four foods (clock_second $01C0) |
| An alarm, its sign a kettle that whistles and steams | live | alarm_key $06CA flips it; show_end $019D rings it for a minute: a buzz (buzz $049C) and the steam (lcd_04 bit 3) each second |
| Game A with three pieces of food, Game B with four | live | game_key $06C0, new_screen $030D; col_step $0580 passes column 4 over in Game A |
| The chef moves left and right under four columns | live | read_pad $00C0, move_left $00E2, move_right $00EB |
| A food hit on the pan flies up and comes down again | live | catch_check $028C, flip_food1-flip_food4, col1_step-col4_step; at the top it turns down, lower down at coin_flip's word |
| One point for each hit | live | catch_point $0240 |
| A food on the floor is taken by a mouse, a miss | live | the column steps put it to the column's mouse; miss_run $0200 runs the mice to the right and counts the miss |
| Three misses end the game | live | miss_run $022B |
| The cat sometimes holds the leftmost food with its fork, then drops it | live | cat_step $0698: while the fork is out the food at place 3 stays, turned to fall |
| The food speeds up as the game goes on | differs | after_point $0500: faster by one pass each ten points (period never below 6), but slower by seven passes at each new hundred except 900 |
| Misses cleared at 200 and 500 points | live | after_point $0522, catch_sound $054A, bonus_step $055F: only with a miss shown, after eleven steps of the food standing still |
| The highest score 999 | differs | catch_point $024F: past 999 the score goes on from 000 |
| The Infinite Lives test pad on alpha, read only after power on | live | miss_run $0223 (TA): held when a miss would be counted, it is not; held at power on, power_on waits at $03CA. MAME's "only works after power-on" fits the wait |

## Beyond the documentation

- The columns take turns in the order 1, 3, 2, 4, one column a step, so
  a food in Game B moves once in four steps and in Game A once in three:
  at the same period it moves three quarters as often (col_step, $0580).
- coin_flip's C, which turns a rising food down and sets the cat, follows
  a counter alone: three calls in eight, in a fixed order (coin_flip,
  $0440).
- A food that lands on the pan in the same step the chef is under it
  waits a step before it is flipped (catch_ok, $03EF).
- After a game over left and right still move the chef, and the unit
  goes back to the clock after five minutes (idle_mins).
- Holding Time in the clock shows the alarm's time (time_key, $06DF).
- The start's picture has three chefs (four in Game B), folded into one
  at the first step (step_body, $0265).
- Power on waits while beta reads low, a pin Chef does not wire
  (power_on, $03D0).

## Open questions

- Whether the real unit's beta pin floats high as MAME assumes; the
  game would not start otherwise.

# Vermin — facts

What is true of this build, each with how it was checked. "Live" is the
kit's machine (`kit/gnw/sm5a.js`), held to MAME's.

## Timing

- A tick in play is about 9.5 ms (155 cycles; 161 to 168 with the clock's
  second or a strike). A step is step_tens and step_units of them. *Live.*
- Step lengths, the same in both games from 10 points:

  | Score | Ticks | Seconds |
  |---|---|---|
  | 0-9, Game A | 96 | 0.96-0.98 |
  | 0-9, Game B | 60 | 0.61-0.64 |
  | 10-49 | 60 | 0.61-0.64 |
  | 50-99 | 50 | 0.52-0.54 |
  | 100-149 | 40 | 0.43-0.45 |
  | 150-199 | 39 | 0.42-0.45 |
  | 200 / 250 | 38 / 37 | 0.41-0.44 / 0.40-0.43 |
  | 300 / 350 | 36 / 35 | 0.39-0.42 / 0.38-0.41 |
  | 400 / 450 | 34 / 33 | 0.37-0.40 / 0.36-0.39 |
  | 500 / 600 / 700 / 800 | 31 / 30 / 29 / 28 | 0.34-0.37 / 0.33-0.36 / 0.32-0.35 / 0.31-0.34 |
  | 900-999 | 27 | 0.30-0.33 |

- The hammer stays down 0.34 s after a hit, the pause included. *Live.*
- A mole that gets away: the miss after 3.54 s, play again after 4.61 s.
  *Live.*
- After a game: a tune of 1 to 2 s, then the last screen for 335 and 338 s
  in two runs, then the clock. *Live.*

## Sounds

| Sound | Pitch | Length | When |
|---|---|---|---|
| step_click | 2,048 Hz | 10.0 ms | each step; the end of a game |
| strike_click | 2,340 and 2,730 Hz in turn | 10.6 ms | a hit; the end of a game |
| escape_tune | 819 Hz | 313.7 ms | a mole gets away |
| unused_click | 2,340 to 2,730 Hz | 8.9 ms | never |

*Live*, from the buzzer's edges, each routine run alone.

## The moles

- Random number: the divider's bits 11 and 12. Over 20,000 moles in each
  game, perfect hands: Game A 1: 4,978, 2: 5,049, 4: 4,922, 5: 5,051;
  Game B 1: 4,539, 2: 4,453, 3: 2,744, 4: 3,876, 5: 4,388. *Live.*
- At most three moles were out of their homes when a new one started, so
  the searches always find a hole. *Live*, and by count: a mole needs
  three steps to come out and is hit or walks home in the fourth.

## The stretched step

One move begun at each tick of a step, at ten scores (`test_stretch.js`):
at 150 points (39 ticks) a move at tick 37 or 38 stretches the step, at
200 (38) at 37, at 700 (29) at 27 or 28, at 800 (28) at 27. At 50, 100,
250, 300, 500 and 900 points a move at any tick leaves it as it is.
*Live.*

## How the pages' demonstrations were checked

- `test_rules.js`: the step's ticks at every score in both games, 184
  choices of a hole, the steps in which 400 moles start in each game,
  1,341 gardens and 28 scores drawn, and the hammers for each place and
  hole, all against the game's own code.
- `test_films.js`: every film is recorded again from power on by button
  presses and compared picture for picture.
- `test_sound.js`: the buzzer's edges of the four sound routines.

## Shortcuts the code allows

- **The ending.** A game ends only at misses_left 0 (last_miss_made).
  Past 999 it goes on from 000. There is no other way out of a game:
  Time, Game A and Game B do nothing during one (*live*).
- **Left and Right together.** The button held first wins and the second
  is ignored until both are let go. No move, no gain. *Live.*

## Code that never ran

- $026-$03C, unused_click: no instruction goes to step $1B of page $00.
- $026C-$026D, in moles_moved, and $039B-$039C, in any_mole_home:
  states that cannot come about, for the reasons in their comments.
- $0488, $0544, $055D, $05A2: a button that changes between two readings
  a few instructions or 10 ms apart. The tests changed the buttons more
  slowly.
- $041E, in add_decimal: a carry out of a digit under 9 to the left.

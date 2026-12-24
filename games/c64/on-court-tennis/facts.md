# On-Court Tennis — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. *Model*
marks a fact measured on the kit's model of the machine
(`kit/c64/machine.js`, NTSC) running the game's own code.

## Build

- Gamestar's NTSC disk of 1984, disk name `ONCOURT VER3`. The opening text
  is GAMESTAR PRESENTS ON-COURT TENNIS (C) 1984.
- `music_credit` at `$B023` reads MICROPEARL MUSIC PLAYER COPYRIGHT 1984
  JOHN A. FITZPATRICK in PETSCII. No instruction refers to it.
- No other release was compared.

## Memory layout

| Thing | Where |
|---|---|
| Variables | `$0800`-`$08B9`, and `$0C`, `$30`-`$33`, `$43`-`$57`, `$FB`-`$FF` |
| Court map, 70 by 28 characters, and scoreboard colours | `$1000`, `$17A8` |
| Rise, speed and ball-size tables | `$1992`-`$1E89` |
| Start-up, interrupt, players, ball, menus | `$2010`-`$3F66`, `$4350`-`$47FB` |
| Characters (106), screen | `$4000`, `$4800` |
| Near player, rackets, ball: sprites | `$4C00`-`$7ABF` |
| In-or-out test, row copier, scoring | `$7B00`, `$7C00`, `$7D00` |
| Far player's 39 pictures of 192 bytes | `$8000`-`$9D3F` |
| Strokes, computer's choices, running | `$A000`-`$AF63` |
| Music player, effects, two tunes | `$B000`-`$BAF6` |
| Leftovers of the tools the game was made with | `$1E8B`, `$3F68`, `$9FB8`, `$AF64` |

The leftovers: `assembler_symbols` holds fourteen label names with their
addresses (RT1 `$33F3`, RT2 `$3430`, RD1 `$3444`, RD2 `$3450`, RD3 `$341C`,
RD4 `$345C`, RD5 `$3470`, RD6 `$3426`, SAVE5 `$343A`, SAVE4 `$3466`, SAVE6
`$347C`, JCHECKB `$3495`, JEND `$34A1`, ATLIM `$34B8`). Thirteen of the
fourteen addresses start an instruction in this build; RD6 falls one byte
before one. `monitor_leftovers` holds typed ranges and `N1:TENNIS,64`.

## Timing

- Four or five raster interrupts a frame, passed on by `raster_phase`; the
  one at line 250, `run_frame`, does the game's work.
- `move_ball` runs on every frame, about 60 a second. Both players' steps
  run on every second frame (`near_step_wait`, `far_step_wait`).

## Controls

| Input | In a rally | In a serve |
|---|---|---|
| up | flat | down the middle |
| down | lob | down the middle |
| left | slice | to the left corner |
| right | topspin | to the right corner |
| fire alone | drop shot | down the middle |
| fire with a direction | the direction's shot | the fast serve |

- `read_player2_shot` tests up, down, left, right, then fire, so a
  direction wins over fire.
- A smash (`aim_smash`) goes straight, or left or right at a moderate
  angle, and wider with fire held.
- One player: port 1 (`joystick_port1`), who is player 2. Two players:
  player 1 has port 2.
- F1 with F7 pauses, F3 with F5 restarts. F3 with F7 has a code of its own
  (4) that the game does not act on.

## Graphics

- `start_game`: sprites 1 to 6 are multicolour; 9 (brown) and 10 (light red)
  are shared, sprite colour 7 or 6 is the shirt.
- Sprites 2 to 5 are used twice a frame, for the far and the near player.
  The far player's picture is copied into `far_player_sprites` each frame.
- `draw_ball_size` draws the ball at nine sizes by its height.

## Mechanics

- **A stroke** (`near_ground_stroke`, `far_stroke`): `reset_limits` starts
  at 191, 63 and 127. `apply_stroke_skill` moves the outer two apart by
  `stroke_accuracy` and together by `shot_penalty`; `lower_accuracy` moves
  them together by the fatigue. `draw_result` then gives 0 (net) in
  64 - accuracy + penalty + fatigue cases of 256, 3 (long) in one fewer
  or the same, and otherwise one of two good results. The result picks one of
  four starting climbs from the table for the distance and the speed.
- **The angle** of a person's ground stroke is set by when he swings:
  `aim_ground_stroke` indexes `forehand_angles` or `backhand_angles` by
  half the lines the ball has passed inside his reach.
- **Flight** (`move_ball`): speed falls by 15/256 a frame, the climb by
  8/256. Sideways and lengthways steps come from `sideways_speeds` and
  `lengthways_speeds`.
- **Bounce** (`change_speed_on_bounce`): speed + 2 - shot type + 1 (grass),
  + 0 (hard), - 1 (clay). Shot type is 0 topspin or lob, 2 flat, 6 slice. On
  clay the first bounce adds 88/256 to the rise before it is halved. On
  grass and clay the ball turns one angle step in 50 of 256 bounces.
- **Fatigue**: `stroke_fatigue` a stroke and running, up to 30, halved after
  a set (`win_set`).
- **The computer's skill**, 0 to 4: 1 to 4 at the start, moved by
  `adjust_skill` after each game. *Model*: 200 restarts gave 44, 55, 50 and
  51 starts at 1, 2, 3 and 4. *Live*: 25 restarts gave 5, 7, 7 and 6.
- **`adjust_skill` in a one-player match**: player 2 ahead by two games or
  more sets the computer's fatigue to 0; ahead by one raises the skill
  only; level takes an eighth off its fatigue.
- **Serving**: `strike_serve` sets the ball's climb by the height at contact.
  The computer's height comes from `serve_risk`. *Model*: about 130 points
  at each fixed skill gave these faults:

| Skill | First serves out | `serve_risk`, first | Second serves out | `serve_risk`, second |
|---|---|---|---|---|
| 0 | 54 % | 52 % | 38 % | 34 % |
| 1 | 67 % | 69 % | 13 % | 3 % |
| 2 | 79 % | 77 % | 46 % | 35 % |
| 3 | 69 % | 56 % | 12 % | 2 % |
| 4 | 24 % | 5 % | 5 % | 5 % |

  A serve can also miss through `serve_corner_draw`, which `serve_risk`
  does not count.
- **Scoring** (`award_point`): games to 6 with a lead of two, a tie break at
  six all to 7 points with no lead needed. *Model*: from 6-6 in the tie
  break the next point ended the set.
- Both players change ends after every game, and in a tie break whenever
  the points add up to an odd number, so the server is always near.

## Data tables

| Character | Forehand accuracy | Backhand accuracy | Smash | Fine serve | Wide serve | Net after a stroke | Fatigue a stroke |
|---|---|---|---|---|---|---|---|
| John | 40 | 61 | 26 | 18 % | 31 % | 70 % | 24 |
| Bjorn | 50 | 55 | 52 | 26 % | 23 % | 25 % | 19 |
| Jimmy | 61 | 40 | 40 | 22 % | 27 % | 50 % | 29 |
| Ivan | 55 | 50 | 62 | 30 % | 20 % | 10 % | 14 |

From `stroke_accuracy`, `smash_accuracy`, `serve_corner_draw`,
`net_rush_odds` and `stroke_fatigue`. The manual's words for each player
fit the order of every column.

Text uses the game's own alphabet, codes 78 to 103 in `court_characters`:
S E T G A M P L Y R C D, a net tile, B U I N F H J V X ( ) - W. Codes 0 to 9
are the digits (0 is also the letter O), 18 is the space.

## Sound

- `play_music` plays two tunes of three voices, a tick every 3 frames. Tune
  0 is the title and victory tune, tune 1 the jingle after a game.
- `run_effects` plays five effects on voices 1 and 2. `strike_ball` picks a
  free voice; `play_effect` has a branch that is never taken (`$322E`), so
  its effects go to voice 2 whether or not that voice is busy (checked in
  the simulator with voice 2 idle and busy).

## Registers

| Register | Use |
|---|---|
| `$D000`-`$D010` | sprite places, rewritten in each band (`show_near_top`, `show_near_legs`, `run_frame`) |
| `$D011`, `$D016` | fine scroll, `run_frame` |
| `$D012`, `$D019`, `$D01A` | the raster chain |
| `$D01B` | near player in front of or behind the far one, by band |
| `$D021`, `$D023` | background and shared colour, scoreboard and court |
| `$D41B` | every random number |
| `$DC00`, `$DC01` | sticks and function keys |
| `$DC0A` | `check_loader_mark` |

## The listing's error rate

## Live tests

- The menus, the serve, both ground strokes, a lob and both smashes were
  seen in VICE v4.0.0, NTSC (`reference/`).
- 13,810 of the 14,653 bytes of code ran in twelve minutes of matches at
  high speed over all surfaces, modes and lengths (`codemap.json`).
- The starting skill, above.

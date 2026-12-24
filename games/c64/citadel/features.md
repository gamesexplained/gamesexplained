# Citadel — features

What the game is documented to do, with its status against the binary.
Statuses: **open**, **traced**, **confirmed**, **live**, **differs**.

Sources, all read 22 December 2026:

- The game's own title pages, which name every guard, gun, pod, and shaft.
- Zzap!64 issue 52, review, <https://codetapper.com/c64/diary-of-a-game/citadel/zzap-citadel-review>
- Martin Walker, "Walker's Way", his Zzap!64 diary of the game: issues 36
  and 37, <https://www.zzap64.co.uk/walkersway1.html>, and issues 46 and
  47, <https://www.zzap64.co.uk/walkersway6.html>. The parts between
  (issues 38 to 45) and the last ones (48 on) were not read.
- The Martin Walker interview, Commodore Format Archive, 13 March 2018,
  <https://commodoreformatarchive.com/the-martin-walker-interview/>
- Gamebase 64, credits, <https://www.gb64.com/game.php?id=1495>
- No manual was found.

## Features

| Feature | Status | Where |
|---|---|---|
| Eight cities, two levels each, joined by lifts | live | `change_level`, `enter_level`; all sixteen levels visited |
| The Monitor moves in four directions | live | `choose_direction`, `scroll_and_move` |
| Fire with a direction shoots eight ways | live | `run_weapon` |
| Traps open as the Monitor comes near | live | `check_traps`, `open_next_trap` |
| Eight types of mobile guard | live | types `$20`-`$27`; all named on the title pages |
| Four types of floor gun | live | types `$18`-`$1B` |
| Capture probe: two presses, hold | live | `run_weapon`, `start_probe`, `run_probe`, `use_probe` |
| A captured robot sits in one of eight places | live | `move_guard`, `fire_direction` |
| The captured robot can be fixed in place | confirmed | SPACE, `read_controls`, `robot_locked` |
| Switches turn off forcefields | live | `use_probe`, `animate_beams` |
| Four weapon pods; weapons run out | live | `weapon_ammunition`; shots counted for each |
| Energy pods recharge | confirmed | `use_probe`, `draw_panel` |
| One of six Monitors (Zzap!) | differs | four in all: one in play and three in reserve |
| A new Monitor every 10,000 points | live | `add_score`; seen at the end of the eighth city |
| A new Monitor starts at the last lift | confirmed | `restore_position` |
| Normal or random traps | confirmed | F1 and F3, `read_title_keys`, `load_traps` |
| High-score table with names | confirmed | `enter_name`, `store_high_score` |
| Title pages showing every drone | live | `show_drones` |
| "Mission complete" after the eighth city | live | `mission_complete`; the deeper level follows |
| Pause (RUN/STOP), quit (Q while paused) | confirmed | `read_controls` |

## Beyond the documentation

- Guards and guns hold their fire while the Monitor stands still or the
  probe is out, but not in the seventh city.
- Guards walk into lit forcefields and are destroyed, for no points.
- The fourth city has no switches; its forcefields rest and return on a
  timer.
- The eighth city's hatches wait for the Monitor to reach a pod or switch.
- An empty hatch can send a Destroyer, by the clock's seconds.
- The Monitor's dome is a display: a spiral, letters and energy costs.
- One pod type (4) has rules and blank pictures, and no city uses it.

- The homing shot turns once, along one axis, and slows to half speed.
- Random traps have ten deals a side, and swap guns and hatches.
- A captured guard comes through a lift only from one cell away.
- RETURN after a high score changes the score's last two digits to 76 or 77,
  and the name is lost if the tune ends first.

## Open questions

- What was the cut pod, type 4, meant to be? It works like a switch in
  `use_probe`, its seven pictures are blank, and no level holds one.
- What were bytes 6 and 7 of each level's header for? They hold small
  even numbers, and the game does not read them.
- Does the cassette release leave the computer's clock running when the
  game starts? If it does not, its Destroyers come only from their own
  hatches.

# Pitstop II — features

What the game is documented to do, with verification status against the
binary. Statuses: **open** (documented, not found), **traced** (in the
code, not exercised), **confirmed** (in the code, consistent with the
emulator), **live** (observed directly), **differs** (the code does
something else).

Sources, all read on 31 December 2026:

- *Pitstop II Instruction Manual*, Epyx, 1984, https://archive.org/details/agm_Pitstop_II_-_Manual (text layers of three scans compared)
- C64-Wiki, "Pitstop II", https://www.c64-wiki.com/wiki/Pitstop_II
- Wikipedia, "Pitstop II", https://en.wikipedia.org/wiki/Pitstop_II

## Features

| Feature | Status | Where |
|---|---|---|
| Menu: drivers, track, laps, difficulty, start; stick up and down moves, left and right changes | live | `show_menu` and the routines after `$9403` |
| One or two drivers; the computer takes the lower half when there is one | live | `$4E4A` |
| Laps: three, six or nine | live | `$03A0` |
| Rookie, Semi-Pro, Pro | live | `$03A1` |
| Names typed before the race | live | `$9B00` on |
| Split screen, each driver with a view of their own | live | raster handlers from `$36B0`, `step_drivers` |
| Push forward accelerates, pull back brakes, fire is the turbo | differs | fire alone also accelerates; the turbo needs fire and forward together (`step_read_ports`) |
| Course map with a dot for each driver | live | `$4760` on |
| Fuel gauge; higher speeds burn more fuel, so a slower pace means fewer stops | differs | more a second, but less a lap: `burn_fuel` |
| Tyres change colour as they wear, white last, then a blowout | live | `$5BE0` tables, `check_tyres` |
| Tyres worn by corners at high speed, by other cars and by the side of the road | differs | only by cars and the verge: the five places that add wear are `$3A58`, `$3ACF`, `$4AF5`, `$4DAE` and `$4DBE` |
| Pit entrance on the left; once inside, a cursor picks a crew member | live | `test_pit_entrance`, `$6F66` |
| Refuelling; an overfilled tank empties | live | `$7B80` on |
| Rear stack holds rear tyres, front stack front tyres | live | `$74E1`, `$752B` |
| Leave by pressing fire over the driver, with the crew away from the car | live | `leave_pits_check` |
| Standings after a race: order, laps completed, times, points | differs | the board has no laps completed |
| Grand Circuit: six races, points added | live | played to the final standings |
| "The championship will go to the driver with the highest point total" | differs | the last board says FINAL STANDINGS and is ordered by the last race's times |
| RESTORE restarts the game | confirmed | `show_menu`, through the vector set at `start_program` |
| Six tracks with their real places | live | menu, `reference/race-*.png` |

## Beyond the documentation

- A car left alone keeps its speed: the slowdown that grows with speed applies only while the engine pushes.
- From 204 mph the accelerator counts as pressed whatever the stick does.
- After a burst of turbo the car holds 221 mph by itself, 12 more than the accelerator alone reaches.
- The computer's driver takes a car just behind it for the nearest one and stops seeing the traffic ahead.
- The eight rivals on the standings board never race: their times are made up after the race.
- Rivals' times are 38 seconds shorter for each level below Pro.
- Traffic has one car for every two segments of the lap, and all of it moves at one speed.
- In a race with one driver, the computer drives the second car for real, pits included.
- The file on the disk is the program as it stood after a race at Sebring.
- Left idle on the track, a car is hit by the traffic until a tyre bursts.

## Open questions

- Who was at the joysticks for the nine laps of Sebring whose clocks (18:15 and 18:33) are stored on the disk?
- What did the game that preceded the released one look like? The remains of an earlier build from `$61E4` have no row for PRESS YOUR BUTTON and store the race's variables in other places.
- Was the plus-shaped dot at `$54C8` ever shown on a map in a released version, on this or another machine?
- Why does the European disk call the computer's driver MISTER NIKE where the North American one has EPYX ROBODRIVER?
